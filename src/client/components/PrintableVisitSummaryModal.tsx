import React from "react";
import { Printer, X, FileText, MapPin, Calendar, CheckCircle2 } from "lucide-react";
import type { ServiceReportData } from "../../shared/serviceReport";
import { AC_SPLIT_SCOPE_ITEMS } from "../../shared/worksheets";

export interface VisitSummaryUnit {
  id: string;
  assetTag: string;
  brand: string;
  model: string;
  capacityBtu: number | null;
  acType: string;
  status: string;
}

export interface VisitSummaryZoneGroup {
  zoneId: string;
  zoneName: string;
  floor: string | null;
  units: VisitSummaryUnit[];
}

export interface VisitSummaryEvidence {
  id: string;
  acUnitId: string;
  evidenceType: string;
  photoUrl: string;
  createdAt: string;
}

export interface VisitSummaryData {
  order: {
    id: string;
    orderNumber: string;
    scheduledDate: string;
    status: string;
    notes?: string | null;
    completedAt?: string | null;
  };
  customer: {
    id: string;
    name: string;
    phone?: string | null;
  } | null;
  location: {
    id: string;
    name: string;
    address?: string | null;
  } | null;
  companyName: string;
  unitsByZone: VisitSummaryZoneGroup[];
  serviceReport: ServiceReportData | null;
  scopeChecklists: Array<{
    id: string;
    acUnitId: string | null;
    data: Record<string, boolean>;
  }>;
  evidences: VisitSummaryEvidence[];
}

interface PrintableVisitSummaryModalProps {
  open: boolean;
  onClose: () => void;
  data: VisitSummaryData | null;
}

export function PrintableVisitSummaryModal({
  open,
  onClose,
  data,
}: PrintableVisitSummaryModalProps) {
  if (!open || !data) return null;

  const totalUnits = data.unitsByZone.reduce((sum, z) => sum + z.units.length, 0);

  // Aggregate scope checklist completion counts across all unit worksheets
  const scopeSummary = AC_SPLIT_SCOPE_ITEMS.map((item) => {
    const doneCount = data.scopeChecklists.filter((sc) => Boolean(sc.data?.[item.key])).length;
    return {
      key: item.key,
      label: item.label,
      doneCount,
      totalCount: data.scopeChecklists.length,
    };
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0 print:static"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 print:max-h-none print:shadow-none print:border-none print:rounded-none print:p-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 print:hidden">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-sky-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Preview Laporan Pekerjaan Visit
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              Cetak / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cover / Configurable Company Letterhead */}
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-600">
              {data.companyName}
            </p>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              LAPORAN PEKERJAAN VISIT
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Official HVAC Preventive Maintenance &amp; Service Visit Summary
            </p>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-700 space-y-1">
            <p className="font-bold text-slate-900">No. Order: {data.order.orderNumber}</p>
            <p className="flex items-center sm:justify-end gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              Jadwal: {new Date(data.order.scheduledDate).toLocaleDateString("id-ID")}
            </p>
            <span className="inline-block px-2.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 font-bold text-emerald-700 whitespace-nowrap">
              Status: {data.order.status}
            </span>
          </div>
        </header>

        {/* Customer & Schedule Summary */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Informasi Customer
            </p>
            <p className="font-bold text-slate-900 text-sm">
              {data.customer?.name || "Customer"}
            </p>
            <p className="text-slate-600 flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span>
                {data.location?.name || "Lokasi"}
                {data.location?.address ? ` — ${data.location.address}` : ""}
              </span>
            </p>
          </div>
          <div className="space-y-1 sm:text-right">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Ringkasan Kunjungan
            </p>
            <p className="text-slate-700">
              Total Unit AC: <span className="font-bold text-slate-900">{totalUnits} Unit</span>
            </p>
            <p className="text-slate-700">
              Total Zona: <span className="font-bold text-slate-900">{data.unitsByZone.length} Zona</span>
            </p>
            <p className="text-slate-700">
              Foto Dokumentasi: <span className="font-bold text-slate-900">{data.evidences.length} Foto</span>
            </p>
          </div>
        </section>

        {/* ACUnit Table Grouped by Zone */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
            Daftar Unit AC Berdasarkan Zona
          </h2>
          {data.unitsByZone.length === 0 ? (
            <p className="text-xs text-slate-500 italic">
              Belum ada unit AC terdaftar pada lokasi ini.
            </p>
          ) : (
            data.unitsByZone.map((zone) => (
              <div key={zone.zoneId} className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900">
                    {zone.zoneName}
                    {zone.floor ? ` (Lantai ${zone.floor})` : ""}
                  </h3>
                  <span className="text-[11px] font-semibold text-slate-600">
                    {zone.units.length} Unit
                  </span>
                </div>
                <div className="sm:hidden divide-y divide-slate-100">
                  {zone.units.map((unit) => (
                    <div key={unit.id} className="p-3 bg-white space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-slate-900">
                          {unit.assetTag}
                        </span>
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px] whitespace-nowrap">
                          {unit.status}
                        </span>
                      </div>
                      <p className="text-slate-700 font-medium">
                        {unit.brand} {unit.model}
                      </p>
                      <p className="text-slate-500">
                        {unit.acType}
                        {unit.capacityBtu ? ` • ${unit.capacityBtu.toLocaleString("id-ID")} BTU` : ""}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 px-3 font-semibold">Asset Tag</th>
                        <th className="py-2 px-3 font-semibold">Brand / Model</th>
                        <th className="py-2 px-3 font-semibold">Tipe / Kapasitas</th>
                        <th className="py-2 px-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {zone.units.map((unit) => (
                        <tr key={unit.id} className="bg-white">
                          <td className="py-2 px-3 font-mono font-bold text-slate-900">
                            {unit.assetTag}
                          </td>
                          <td className="py-2 px-3 text-slate-700">
                            {unit.brand} {unit.model}
                          </td>
                          <td className="py-2 px-3 text-slate-600">
                            {unit.acType}
                            {unit.capacityBtu ? ` • ${unit.capacityBtu.toLocaleString("id-ID")} BTU` : ""}
                          </td>
                          <td className="py-2 px-3">
                            <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px] whitespace-nowrap">
                              {unit.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </section>

        {/* Scope of Work Checklist Summary */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
            Ringkasan Scope of Work Checklist
          </h2>
          {data.scopeChecklists.length === 0 ? (
            <p className="text-xs text-slate-500 italic">
              Belum ada checklist pengerjaan unit yang tercatat pada visit ini.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {scopeSummary.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60"
                >
                  <span className="flex items-center gap-2 text-slate-700">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    {item.label}
                  </span>
                  <span className="font-bold text-slate-900 whitespace-nowrap">
                    {item.doneCount}/{item.totalCount}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Timestamped Documentation Photo Grid */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
            Dokumentasi Foto Lapangan
          </h2>
          {data.evidences.length === 0 ? (
            <p className="text-xs text-slate-500 italic">
              Tidak ada foto dokumentasi yang diunggah pada visit ini.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {data.evidences.map((ev) => (
                <div
                  key={ev.id}
                  className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50"
                >
                  <img
                    src={ev.photoUrl}
                    alt={`Dokumentasi ${ev.evidenceType}`}
                    className="w-full h-36 object-cover bg-slate-100"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                  <div className="p-2 text-[11px] space-y-0.5">
                    <p className="font-bold text-slate-800 uppercase">{ev.evidenceType}</p>
                    <p className="text-slate-500">
                      {new Date(ev.createdAt).toLocaleString("id-ID")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Closing Recommendation & Signatures */}
        <section className="space-y-4 border-t border-slate-200 pt-4">
          <h2 className="text-sm font-bold text-slate-900">
            Rekomendasi &amp; Catatan Penutup
          </h2>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
            <p>
              {data.serviceReport?.actionTaken ||
                data.serviceReport?.factFinding ||
                data.order.notes ||
                "Seluruh unit AC telah diperiksa dan dilakukan perawatan sesuai standar operasional."}
            </p>
            {data.serviceReport?.improvementFeedback && (
              <p className="text-slate-600 pt-1">
                Rekomendasi: {data.serviceReport.improvementFeedback}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-6 pt-4 text-xs text-center">
            <div className="space-y-2">
              <p className="font-semibold text-slate-700">Teknisi Pelaksana</p>
              <div className="h-20 border border-dashed border-slate-300 rounded-xl flex items-center justify-center bg-slate-50/50">
                {data.serviceReport?.signatures?.serviceEngineer?.signatureUrl ||
                data.serviceReport?.signatures?.serviceEngineer?.signatureDataUrl ? (
                  <img
                    src={
                      data.serviceReport.signatures.serviceEngineer.signatureUrl ||
                      data.serviceReport.signatures.serviceEngineer.signatureDataUrl
                    }
                    alt="Tanda tangan teknisi"
                    className="max-h-16 object-contain"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">Tanda Tangan</span>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <p className="font-semibold text-slate-700">Perwakilan Customer</p>
              <div className="h-20 border border-dashed border-slate-300 rounded-xl flex items-center justify-center bg-slate-50/50">
                {data.serviceReport?.signatures?.customer?.signatureUrl ||
                data.serviceReport?.signatures?.customer?.signatureDataUrl ? (
                  <img
                    src={
                      data.serviceReport.signatures.customer.signatureUrl ||
                      data.serviceReport.signatures.customer.signatureDataUrl
                    }
                    alt="Tanda tangan customer"
                    className="max-h-16 object-contain"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">Tanda Tangan</span>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
