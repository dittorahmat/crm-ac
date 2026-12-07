import { Hono } from "hono";
import { and, eq } from "drizzle-orm";
import * as schema from "../db/schema";
import { requireAuth, requireRole } from "../middleware/auth";
import type { ServiceReportData } from "../../shared/serviceReport";
import { getSystemSettings } from "../services/config";

export const evidenceRouter = new Hono<{
  Bindings: { DB: D1Database; R2: R2Bucket };
  Variables: { db: any; user: any };
}>();

// Ensure all evidence operations require authenticated session (both admin & technician allowed)
evidenceRouter.use("*", requireAuth());

// Direct photo evidence upload to R2 conforming strictly to ADR-0003:
// evidence/{serviceOrderId}/{acUnitId}/{evidenceType}_{timestamp}.webp
evidenceRouter.post("/upload", async (c) => {
  const formData = await c.req.parseBody();
  const file = formData["file"] as File | string;
  const serviceItemId = formData["serviceItemId"] as string;
  const evidenceType = formData["evidenceType"] as string;

  if (!file || typeof file === "string") {
    return c.json({ error: "No file provided" }, 400);
  }

  const db = c.get("db");

  // Query linked service order and ac unit to construct canonical ADR-0003 path
  const [item] = await db
    .select()
    .from(schema.serviceItems)
    .where(eq(schema.serviceItems.id, serviceItemId))
    .all();

  const serviceOrderId = item ? item.serviceOrderId : "general";
  const acUnitId = item ? item.acUnitId : "unit";
  const key = `evidence/${serviceOrderId}/${acUnitId}/${evidenceType}_${Date.now()}.webp`;

  const r2 = c.env.R2;
  if (r2) {
    const arrayBuffer = await file.arrayBuffer();
    await r2.put(key, arrayBuffer, {
      httpMetadata: { contentType: "image/webp" },
    });
  }

  const photoUrl = `/api/storage/${key}`;

  // Save evidence to D1
  const evidenceId = `ev_${Date.now()}`;
  await db.insert(schema.serviceEvidences).values({
    id: evidenceId,
    serviceItemId,
    evidenceType: evidenceType as any,
    photoUrl,
    caption: `${evidenceType} evidence upload`,
    createdAt: new Date(),
  });

  return c.json({ id: evidenceId, photoUrl, key }, 201);
});

// Update technician measurements and complete service item
evidenceRouter.post("/service-items/:id/measurements", async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const body = await c.req.json();

  await db
    .update(schema.serviceItems)
    .set({
      beforePressurePsi: body.beforePressurePsi,
      afterPressurePsi: body.afterPressurePsi,
      beforeAmpere: body.beforeAmpere,
      afterAmpere: body.afterAmpere,
      beforeTempC: body.beforeTempC,
      afterTempC: body.afterTempC,
      laborCost: body.laborCost || 150000,
      partsCost: body.partsCost || 0,
      status: "DONE",
      notes: body.notes,
    })
    .where(eq(schema.serviceItems.id, id));

  return c.json({ success: true });
});

async function uploadSignatureToR2(
  r2: R2Bucket | undefined,
  orderId: string,
  role: string,
  dataUrl?: string
): Promise<string | undefined> {
  if (!dataUrl) return undefined;
  const r2Key = `signatures/${orderId}_${role}_${Date.now()}.png`;
  if (r2) {
    try {
      const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, "");
      const buffer = Uint8Array.from(atob(base64Data), (ch) => ch.charCodeAt(0));
      await r2.put(r2Key, buffer, {
        httpMetadata: { contentType: "image/png" },
      });
    } catch {
      return undefined;
    }
  }
  return `/api/storage/${r2Key}`;
}

// Save Customer PIC Digital Signature & complete order with Service Report
evidenceRouter.post("/orders/:id/complete", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = c.req.param("id");
  const body = (await c.req.json()) as {
    signatureDataUrl?: string;
    signerName?: string;
    rating?: number;
    feedback?: string;
    serviceReport?: ServiceReportData;
  };
  const { signatureDataUrl, signerName, rating, feedback, serviceReport } = body;

  const customerSigUrl = await uploadSignatureToR2(
    c.env.R2,
    id,
    "customer",
    serviceReport?.signatures?.customer?.signatureDataUrl || signatureDataUrl
  );
  const engineerSigUrl = await uploadSignatureToR2(
    c.env.R2,
    id,
    "engineer",
    serviceReport?.signatures?.serviceEngineer?.signatureDataUrl
  );
  const supervisorSigUrl = await uploadSignatureToR2(
    c.env.R2,
    id,
    "supervisor",
    serviceReport?.signatures?.supervisor?.signatureDataUrl
  );

  const now = new Date();
  const jobStatus = serviceReport?.jobStatus;
  const orderStatus =
    !jobStatus || jobStatus === "COMPLETED" || jobStatus === "FINISH"
      ? "COMPLETED"
      : "IN_PROGRESS";

  await db
    .update(schema.serviceOrders)
    .set({
      status: orderStatus,
      completedAt: orderStatus === "COMPLETED" ? now : null,
      customerPicSignatureUrl: customerSigUrl ?? null,
      customerPicSignerName:
        serviceReport?.signatures?.customer?.name || signerName || null,
      rating: serviceReport?.evaluationScore ?? rating ?? 5,
      feedback:
        serviceReport?.improvementFeedback ||
        feedback ||
        "Servis AC selesai dengan baik dan bersih.",
    })
    .where(eq(schema.serviceOrders.id, id));

  if (serviceReport) {
    const firstItem = await db
      .select({ acUnitId: schema.serviceItems.acUnitId })
      .from(schema.serviceItems)
      .where(eq(schema.serviceItems.serviceOrderId, id))
      .get();

    if (firstItem?.acUnitId) {
      const normalizedReport: ServiceReportData = {
        ...serviceReport,
        signatures: {
          customer: {
            name: serviceReport.signatures.customer.name || signerName || "",
            signatureUrl: customerSigUrl || serviceReport.signatures.customer.signatureUrl,
          },
          serviceEngineer: {
            name: serviceReport.signatures.serviceEngineer.name || "",
            signatureUrl:
              engineerSigUrl || serviceReport.signatures.serviceEngineer.signatureUrl,
          },
          supervisor: {
            name: serviceReport.signatures.supervisor.name || "",
            signatureUrl:
              supervisorSigUrl || serviceReport.signatures.supervisor.signatureUrl,
          },
        },
      };

      const existing = await db
        .select()
        .from(schema.serviceWorksheets)
        .where(
          and(
            eq(schema.serviceWorksheets.serviceOrderId, id),
            eq(schema.serviceWorksheets.worksheetType, "service_report")
          )
        )
        .get();

      const dataJson = JSON.stringify(normalizedReport);
      if (existing) {
        await db
          .update(schema.serviceWorksheets)
          .set({
            dataJson,
            completedCount: 1,
            totalCount: 1,
            updatedBy: user?.id ?? null,
            updatedAt: now,
          })
          .where(eq(schema.serviceWorksheets.id, existing.id));
      } else {
        await db.insert(schema.serviceWorksheets).values({
          id: `sw_${crypto.randomUUID().slice(0, 12)}`,
          serviceOrderId: id,
          acUnitId: firstItem.acUnitId,
          worksheetType: "service_report",
          dataJson,
          completedCount: 1,
          totalCount: 1,
          updatedBy: user?.id ?? null,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  }

  return c.json({ success: true, status: orderStatus });
});

// Fetch Service Report + Order + Generic Company Branding for Printable View
evidenceRouter.get("/orders/:id/service-report", async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");

  const order = await db
    .select()
    .from(schema.serviceOrders)
    .where(eq(schema.serviceOrders.id, id))
    .get();

  if (!order) {
    return c.json({ error: "ServiceOrder not found" }, 404);
  }

  const customer = await db
    .select()
    .from(schema.customers)
    .where(eq(schema.customers.id, order.customerId))
    .get();

  const location = await db
    .select()
    .from(schema.locations)
    .where(eq(schema.locations.id, order.locationId))
    .get();

  const worksheet = await db
    .select()
    .from(schema.serviceWorksheets)
    .where(
      and(
        eq(schema.serviceWorksheets.serviceOrderId, id),
        eq(schema.serviceWorksheets.worksheetType, "service_report")
      )
    )
    .get();

  const settings = await getSystemSettings(db, c.env as Record<string, any>);
  const companyName =
    (settings as unknown as Record<string, string | undefined>).companyName ||
    "HVAC Field Service";

  return c.json({
    order,
    customer,
    location,
    companyName,
    serviceReport: worksheet
      ? (JSON.parse(worksheet.dataJson) as ServiceReportData)
      : null,
  });
});

// Fetch Official Visit Summary Report (Laporan Pekerjaan Visit) for Admin
evidenceRouter.get("/orders/:id/visit-summary", requireRole(["admin"]), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");

  const order = await db
    .select()
    .from(schema.serviceOrders)
    .where(eq(schema.serviceOrders.id, id))
    .get();

  if (!order) {
    return c.json({ error: "ServiceOrder not found" }, 404);
  }

  const customer = await db
    .select()
    .from(schema.customers)
    .where(eq(schema.customers.id, order.customerId))
    .get();

  const location = await db
    .select()
    .from(schema.locations)
    .where(eq(schema.locations.id, order.locationId))
    .get();

  const unitRows = await db
    .select({
      unit: schema.acUnits,
      zone: schema.zones,
    })
    .from(schema.acUnits)
    .leftJoin(schema.zones, eq(schema.acUnits.zoneId, schema.zones.id))
    .where(eq(schema.acUnits.locationId, order.locationId))
    .all();

  const zoneMap = new Map<
    string,
    {
      zoneId: string;
      zoneName: string;
      floor: string | null;
      units: Array<{
        id: string;
        assetTag: string;
        brand: string;
        model: string;
        capacityBtu: number | null;
        acType: string;
        status: string;
      }>;
    }
  >();

  for (const row of unitRows) {
    const zoneId = row.zone?.id ?? "unassigned";
    const zoneName = row.zone?.name ?? "Zona Umum";
    const floor = row.zone?.floor ?? null;
    if (!zoneMap.has(zoneId)) {
      zoneMap.set(zoneId, { zoneId, zoneName, floor, units: [] });
    }
    zoneMap.get(zoneId)!.units.push({
      id: row.unit.id,
      assetTag: row.unit.assetTag,
      brand: row.unit.brand,
      model: row.unit.model,
      capacityBtu: row.unit.capacityBtu ?? null,
      acType: row.unit.acType,
      status: row.unit.status,
    });
  }

  const worksheets = await db
    .select()
    .from(schema.serviceWorksheets)
    .where(eq(schema.serviceWorksheets.serviceOrderId, id))
    .all();

  const serviceReportRow = worksheets.find(
    (w: any) => w.worksheetType === "service_report"
  );
  const scopeRows = worksheets.filter(
    (w: any) => w.worksheetType === "ac_split_scope"
  );

  const evidences = await db
    .select({
      id: schema.serviceEvidences.id,
      acUnitId: schema.serviceItems.acUnitId,
      evidenceType: schema.serviceEvidences.evidenceType,
      photoUrl: schema.serviceEvidences.photoUrl,
      createdAt: schema.serviceEvidences.createdAt,
    })
    .from(schema.serviceEvidences)
    .innerJoin(
      schema.serviceItems,
      eq(schema.serviceEvidences.serviceItemId, schema.serviceItems.id)
    )
    .where(eq(schema.serviceItems.serviceOrderId, id))
    .all();

  const settings = await getSystemSettings(db, c.env as Record<string, any>);
  const companyName =
    (settings as unknown as Record<string, string | undefined>).companyName ||
    "HVAC Field Service";

  return c.json({
    order,
    customer,
    location,
    companyName,
    unitsByZone: Array.from(zoneMap.values()),
    serviceReport: serviceReportRow
      ? (JSON.parse(serviceReportRow.dataJson) as ServiceReportData)
      : null,
    scopeChecklists: scopeRows.map((w: any) => ({
      id: w.id,
      acUnitId: w.acUnitId,
      data: JSON.parse(w.dataJson),
    })),
    evidences: evidences.map((ev: any) => ({
      id: ev.id,
      acUnitId: ev.acUnitId,
      evidenceType: ev.evidenceType,
      photoUrl: ev.photoUrl,
      createdAt: ev.createdAt,
    })),
  });
});
