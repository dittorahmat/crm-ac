import React from "react";
import {
  ClipboardCheck,
  FileText,
  Gauge,
  History,
  Image as ImageIcon,
  Thermometer,
  User,
  Wrench,
  Zap,
  Clock,
} from "lucide-react";

export interface AuditWorksheetEntry {
  id: string;
  serviceOrderId: string;
  orderNumber?: string | null;
  acUnitId: string;
  worksheetType: string;
  completedCount: number;
  totalCount: number;
  data: Record<string, any>;
  technicianName: string;
  createdAt: string | number;
  updatedAt: string | number;
}

export interface AuditHistoryEntry {
  item: {
    id: string;
    serviceOrderId: string;
    serviceType: string;
    status: string;
    psiBefore?: number | null;
    afterPressurePsi?: number | null;
    tempBefore?: number | null;
    tempAfter?: number | null;
    ampereBefore?: number | null;
    ampereAfter?: number | null;
    notes?: string | null;
    completedAt?: string | number | null;
  };
  order?: {
    id: string;
    orderNumber?: string | null;
    scheduledDate?: string | number | null;
    completedAt?: string | number | null;
  } | null;
  tech?: {
    name?: string | null;
  } | null;
  evidences?: Array<{
    id: string;
    evidenceType: string;
    photoUrl: string;
    caption?: string | null;
  }>;
}

interface UnitAuditTrailTimelineProps {
  worksheets?: AuditWorksheetEntry[];
  history?: AuditHistoryEntry[];
  loading?: boolean;
}

function toTimestampMs(val: string | number | null | undefined): number {
  if (!val) return 0;
  if (typeof val === "number") {
    return val < 1_000_000_000_000 ? val * 1000 : val;
  }
  const parsed = Date.parse(val);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatDateTime(val: string | number | null | undefined): string {
  const ms = toTimestampMs(val);
  if (!ms) return "-";
  return new Date(ms).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getWorksheetMeta(type: string) {
  switch (type) {
    case "log_sheet_1phase":
      return {
        label: "Log Sheet Data Unit",
        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
        Icon: Gauge,
      };
    case "service_report":
      return {
        label: "Service Report",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Icon: FileText,
      };
    case "ac_split_scope":
      return {
        label: "13-Item Scope Checklist",
        badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
        Icon: ClipboardCheck,
      };
    default:
      return {
        label: type,
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        Icon: Wrench,
      };
  }
}

export function UnitAuditTrailTimeline({
  worksheets = [],
  history = [],
  loading = false,
}: UnitAuditTrailTimelineProps) {
  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-500">
        Memuat Riwayat & Audit Trail unit...
      </div>
    );
  }

  // Group evidences by serviceOrderId so worksheet entries can also display relevant photos
  const evidencesByOrder = new Map<
    string,
    Array<{ id: string; evidenceType: string; photoUrl: string; caption?: string | null }>
  >();
  for (const h of history) {
    const orderId = h.item?.serviceOrderId;
    if (!orderId || !h.evidences?.length) continue;
    const existing = evidencesByOrder.get(orderId) ?? [];
    evidencesByOrder.set(orderId, [...existing, ...h.evidences]);
  }

  type TimelineEntry =
    | {
        kind: "worksheet";
        id: string;
        timestampMs: number;
        timestampRaw: string | number;
        worksheet: AuditWorksheetEntry;
        evidences: Array<{ id: string; evidenceType: string; photoUrl: string; caption?: string | null }>;
      }
    | {
        kind: "service_item";
        id: string;
        timestampMs: number;
        timestampRaw: string | number | null | undefined;
        historyItem: AuditHistoryEntry;
      };

  const entries: TimelineEntry[] = [];

  for (const ws of worksheets) {
    const ts = ws.updatedAt || ws.createdAt;
    entries.push({
      kind: "worksheet",
      id: `ws-${ws.id}`,
      timestampMs: toTimestampMs(ts),
      timestampRaw: ts,
      worksheet: ws,
      evidences: evidencesByOrder.get(ws.serviceOrderId) ?? [],
    });
  }

  for (const h of history) {
    const ts = h.item.completedAt || h.order?.completedAt || h.order?.scheduledDate;
    entries.push({
      kind: "service_item",
      id: `item-${h.item.id}`,
      timestampMs: toTimestampMs(ts),
      timestampRaw: ts,
      historyItem: h,
    });
  }

  entries.sort((a, b) => b.timestampMs - a.timestampMs);

  if (entries.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
        <History className="w-8 h-8 text-slate-300 mx-auto" />
        <p className="text-sm font-semibold text-slate-700">Belum ada Riwayat & Audit Trail</p>
        <p className="text-xs text-slate-500">
          Worksheet, pengukuran teknis, dan foto bukti akan muncul di sini setelah teknisi menyimpan data.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) => {
        if (entry.kind === "worksheet") {
          const ws = entry.worksheet;
          const meta = getWorksheetMeta(ws.worksheetType);
          const Icon = meta.Icon;
          const data = ws.data || {};

          return (
            <article
              key={entry.id}
              className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${meta.badgeClass}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {meta.label}
                  </span>
                  {ws.orderNumber && (
                    <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0">
                      #{ws.orderNumber}
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                  <Clock className="w-3 h-3" />
                  {formatDateTime(entry.timestampRaw)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  {ws.technicianName || "Teknisi"}
                </span>
                {ws.totalCount > 0 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px] whitespace-nowrap shrink-0">
                    Checklist: {ws.completedCount}/{ws.totalCount}
                  </span>
                )}
              </div>

              {ws.worksheetType === "log_sheet_1phase" && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div className="bg-slate-50 rounded-lg p-2">
                    <span className="text-[10px] text-slate-500 block">Temp Ruang</span>
                    <span className="font-semibold text-slate-900">
                      {data.roomTemp ?? data.supplyTemp ?? "-"}°C
                    </span>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2">
                    <span className="text-[10px] text-slate-500 block">Ampere</span>
                    <span className="font-semibold text-slate-900">
                      {data.compressorAmpere ?? data.runningAmpere ?? data.ampere ?? "-"} A
                    </span>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2">
                    <span className="text-[10px] text-slate-500 block">Tekanan PSI</span>
                    <span className="font-semibold text-slate-900">
                      {data.pressure ?? data.suctionPsi ?? data.psi ?? "-"} PSI
                    </span>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2">
                    <span className="text-[10px] text-slate-500 block">Tegangan</span>
                    <span className="font-semibold text-slate-900">{data.voltage ?? "-"} V</span>
                  </div>
                </div>
              )}

              {ws.worksheetType === "service_report" && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-700">
                  {data.factFinding && (
                    <p className="break-words">
                      <span className="font-semibold text-slate-900">Temuan: </span>
                      {String(data.factFinding)}
                    </p>
                  )}
                  {data.actionTaken && (
                    <p className="break-words">
                      <span className="font-semibold text-slate-900">Tindakan: </span>
                      {String(data.actionTaken)}
                    </p>
                  )}
                  {data.recommendations && (
                    <p className="break-words text-slate-600">
                      <span className="font-semibold text-slate-800">Rekomendasi: </span>
                      {String(data.recommendations)}
                    </p>
                  )}
                </div>
              )}

              {entry.evidences.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-500 mb-2 inline-flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5" />
                    Foto Bukti ({entry.evidences.length})
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {entry.evidences.map((ev) => (
                      <a
                        key={ev.id}
                        href={ev.photoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
                      >
                        <img
                          src={ev.photoUrl}
                          alt={ev.caption || ev.evidenceType}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            const target = e.currentTarget;
                            target.style.display = "none";
                          }}
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        }

        const h = entry.historyItem;
        return (
          <article
            key={entry.id}
            className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border bg-slate-100 text-slate-700 border-slate-200 whitespace-nowrap shrink-0">
                  <Wrench className="w-3.5 h-3.5" />
                  {h.item.serviceType?.replace(/_/g, " ") || "Servis Unit"}
                </span>
                {h.order?.orderNumber && (
                  <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0">
                    #{h.order.orderNumber}
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                <Clock className="w-3 h-3" />
                {formatDateTime(entry.timestampRaw)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <User className="w-3.5 h-3.5 text-slate-400" />
                {h.tech?.name || "Teknisi"}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[11px] whitespace-nowrap shrink-0">
                {h.item.status}
              </span>
            </div>

            {(h.item.afterPressurePsi != null || h.item.tempAfter != null || h.item.ampereAfter != null) && (
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                <div className="bg-slate-50 rounded-lg p-2 flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span className="font-semibold text-slate-900 truncate">
                    {h.item.afterPressurePsi ?? "-"} PSI
                  </span>
                </div>
                <div className="bg-slate-50 rounded-lg p-2 flex items-center gap-1.5">
                  <Thermometer className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="font-semibold text-slate-900 truncate">
                    {h.item.tempAfter ?? "-"}°C
                  </span>
                </div>
                <div className="bg-slate-50 rounded-lg p-2 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="font-semibold text-slate-900 truncate">
                    {h.item.ampereAfter ?? "-"} A
                  </span>
                </div>
              </div>
            )}

            {h.item.notes && (
              <p className="text-xs text-slate-600 pt-1 break-words">{h.item.notes}</p>
            )}

            {h.evidences && h.evidences.length > 0 && (
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[11px] font-semibold text-slate-500 mb-2 inline-flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5" />
                  Foto Bukti ({h.evidences.length})
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {h.evidences.map((ev) => (
                    <a
                      key={ev.id}
                      href={ev.photoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
                    >
                      <img
                        src={ev.photoUrl}
                        alt={ev.caption || ev.evidenceType}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.style.display = "none";
                        }}
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
