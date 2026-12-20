import { and, eq } from "drizzle-orm";
import * as schema from "../db/schema";
import {
  countCompletedWorksheetItems,
  createDefaultAcSplitScopeState,
  createDefaultLogSheet1PhaseData,
  type AcSplitScopeState,
  type LogSheet1PhaseData,
  type WorksheetType,
} from "../../shared/worksheets";
import {
  createDefaultServiceReportData,
  type ServiceReportData,
} from "../../shared/serviceReport";

export type ServerWorksheetType = WorksheetType | "service_report";

export type ServiceWorksheetData =
  | { worksheetType: "ac_split_scope"; data: AcSplitScopeState }
  | { worksheetType: "log_sheet_1phase"; data: LogSheet1PhaseData }
  | { worksheetType: "service_report"; data: ServiceReportData };

export function createDefaultWorksheetData(
  worksheetType: ServerWorksheetType,
  partial?: Partial<LogSheet1PhaseData>
): ServiceWorksheetData["data"] {
  switch (worksheetType) {
    case "ac_split_scope":
      return createDefaultAcSplitScopeState();
    case "log_sheet_1phase":
      return createDefaultLogSheet1PhaseData(partial);
    case "service_report":
      return createDefaultServiceReportData();
  }
}

const nonEmpty = (v: unknown) => typeof v === "string" && v.trim().length > 0;

export function countServiceReportItems(data: ServiceReportData): {
  completedCount: number;
  totalCount: number;
} {
  const d = { ...createDefaultServiceReportData(), ...data };
  const checks: boolean[] = [
    nonEmpty(d.factFinding),
    nonEmpty(d.actionTaken),
    nonEmpty(d.timeLogs?.arrivalTime),
    nonEmpty(d.timeLogs?.leavingTime),
    Boolean(d.signatures?.customer?.signatureUrl),
    Boolean(d.signatures?.serviceEngineer?.signatureUrl),
    Boolean(d.signatures?.supervisor?.signatureUrl),
    nonEmpty(d.improvementFeedback),
  ];
  return { completedCount: checks.filter(Boolean).length, totalCount: checks.length };
}

export type WorksheetDataFor<T extends ServerWorksheetType> =
  Extract<ServiceWorksheetData, { worksheetType: T }>["data"];

export function countCompleted<T extends ServerWorksheetType>(
  worksheetType: T,
  data: WorksheetDataFor<T>
): { completedCount: number; totalCount: number } {
  if (worksheetType === "service_report") {
    return countServiceReportItems(data as ServiceReportData);
  }
  return countCompletedWorksheetItems(
    worksheetType,
    data as Record<string, boolean | string>
  );
}

// Validation entry: fails fast on unknown types / mismatched payloads.
export function validateWorksheetData(
  worksheetType: ServerWorksheetType,
  data: unknown
): asserts data is ServiceWorksheetData["data"] {
  if (!["ac_split_scope", "log_sheet_1phase", "service_report"].includes(worksheetType)) {
    throw new Error(`Unknown worksheetType: ${worksheetType}`);
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Worksheet data must be an object");
  }
  if (worksheetType === "service_report") {
    const r = data as Partial<ServiceReportData>;
    if (r.signatures !== undefined && (typeof r.signatures !== "object" || r.signatures === null)) {
      throw new Error("service_report.signatures must be an object");
    }
  }
}

export function normalizeServiceReportSignatureUrls(
  serviceReport: ServiceReportData,
  urls: { customer?: string; serviceEngineer?: string; supervisor?: string },
  signerName?: string
): ServiceReportData {
  const s = serviceReport.signatures ?? createDefaultServiceReportData().signatures;
  return {
    ...serviceReport,
    signatures: {
      customer: {
        name: s.customer?.name || signerName || "",
        signatureUrl: urls.customer || s.customer?.signatureUrl,
      },
      serviceEngineer: {
        name: s.serviceEngineer?.name || "",
        signatureUrl: urls.serviceEngineer || s.serviceEngineer?.signatureUrl,
      },
      supervisor: {
        name: s.supervisor?.name || "",
        signatureUrl: urls.supervisor || s.supervisor?.signatureUrl,
      },
    },
  };
}

export interface UpsertWorksheetParams<T extends ServerWorksheetType = ServerWorksheetType> {
  serviceOrderId: string;
  acUnitId: string;
  worksheetType: T;
  data: WorksheetDataFor<T>;
  updatedBy?: string | null;
  now?: Date;
  idPrefix?: string;
}

export async function upsertServiceWorksheet<T extends ServerWorksheetType>(
  db: any,
  params: UpsertWorksheetParams<T>
) {
  validateWorksheetData(params.worksheetType, params.data);
  const now = params.now ?? new Date();
  const { completedCount, totalCount } = countCompleted(
    params.worksheetType,
    params.data as WorksheetDataFor<typeof params.worksheetType>
  );
  const dataJson = JSON.stringify(params.data);

  const existing = await db
    .select()
    .from(schema.serviceWorksheets)
    .where(
      and(
        eq(schema.serviceWorksheets.serviceOrderId, params.serviceOrderId),
        eq(schema.serviceWorksheets.acUnitId, params.acUnitId),
        eq(schema.serviceWorksheets.worksheetType, params.worksheetType)
      )
    )
    .get();

  if (existing) {
    await db
      .update(schema.serviceWorksheets)
      .set({ dataJson, completedCount, totalCount, updatedBy: params.updatedBy ?? null, updatedAt: now })
      .where(eq(schema.serviceWorksheets.id, existing.id));
    return {
      existing: true,
      worksheet: {
        ...existing,
        dataJson,
        data: params.data,
        completedCount,
        totalCount,
        updatedBy: params.updatedBy ?? null,
        updatedAt: now,
      },
    };
  }

  const prefix = params.idPrefix ?? "ws";
  const id =
    prefix === "sw"
      ? `sw_${crypto.randomUUID().slice(0, 12)}`
      : `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const record = {
    id,
    serviceOrderId: params.serviceOrderId,
    acUnitId: params.acUnitId,
    worksheetType: params.worksheetType,
    dataJson,
    completedCount,
    totalCount,
    updatedBy: params.updatedBy ?? null,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(schema.serviceWorksheets).values(record);
  return { existing: false, worksheet: { ...record, data: params.data } };
}

export async function getServiceWorksheet(
  db: any,
  serviceOrderId: string,
  acUnitId: string,
  worksheetType: ServerWorksheetType
) {
  return db
    .select()
    .from(schema.serviceWorksheets)
    .where(
      and(
        eq(schema.serviceWorksheets.serviceOrderId, serviceOrderId),
        eq(schema.serviceWorksheets.acUnitId, acUnitId),
        eq(schema.serviceWorksheets.worksheetType, worksheetType)
      )
    )
    .get();
}
