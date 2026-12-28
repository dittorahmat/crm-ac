import React from "react";
import { Printer, X } from "lucide-react";
import type { ServiceReportData } from "../../shared/serviceReport";

interface PrintableServiceReportModalProps {
  open: boolean;
  onClose: () => void;
  companyName?: string;
  orderNumber: string;
  customerName: string;
  locationName: string;
  completedDate: string;
  report: ServiceReportData;
}

export function PrintableServiceReportModal({
  open,
  onClose,
  companyName = "HVAC Field Service",
  orderNumber,
  customerName,
  locationName,
  completedDate,
  report,
}: PrintableServiceReportModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0 print:static"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-6 print:max-h-none print:shadow-none print:border-none print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 print:hidden">
          <h3 className="text-sm font-bold text-slate-900">
            Preview Service Report
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              Cetak / Print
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

        {/* Generic Company Branding Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div>
            <h1 className="text-lg font-extrabold text-slate-900 tracking-tight">
              {companyName}
            </h1>
            <p className="text-xs text-slate-600">
              Official HVAC Maintenance &amp; Service Report
            </p>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-700 space-y-0.5">
            <p className="font-bold text-slate-900">Order: {orderNumber}</p>
            <p>Tanggal: {completedDate}</p>
            <p className="inline-block px-2 py-0.5 rounded bg-slate-100 font-bold text-slate-900">
              Status: {report.jobStatus}
            </p>
          </div>
        </div>

        {/* Customer & Location Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <span className="text-slate-500 font-semibold block">Customer</span>
            <span className="text-slate-900 font-bold">{customerName}</span>
          </div>
          <div>
            <span className="text-slate-500 font-semibold block">Location</span>
            <span className="text-slate-900 font-bold">{locationName}</span>
          </div>
        </div>

        {/* Fact Finding & Action Taken */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-xl border border-slate-200 space-y-1">
            <h4 className="font-bold text-slate-900">
              Fact Finding / Current Situation
            </h4>
            <p className="text-slate-700 whitespace-pre-wrap">
              {report.factFinding || "-"}
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 space-y-1">
            <h4 className="font-bold text-slate-900">Action Taken</h4>
            <p className="text-slate-700 whitespace-pre-wrap">
              {report.actionTaken || "-"}
            </p>
          </div>
        </div>

        {/* Time Logs */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-900">Time Logs</h4>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
              <span className="text-[11px] text-slate-500 block">Arrival</span>
              <span className="font-bold text-slate-900">
                {report.timeLogs.arrivalTime || "-"}
              </span>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
              <span className="text-[11px] text-slate-500 block">Leaving</span>
              <span className="font-bold text-slate-900">
                {report.timeLogs.leavingTime || "-"}
              </span>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
              <span className="text-[11px] text-slate-500 block">Meal Break</span>
              <span className="font-bold text-slate-900">
                {report.timeLogs.mealBreakMinutes} min
              </span>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
              <span className="text-[11px] text-slate-500 block">Total Travel</span>
              <span className="font-bold text-slate-900">
                {report.timeLogs.totalTravelMinutes} min
              </span>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
              <span className="text-[11px] text-slate-500 block">Actual Working</span>
              <span className="font-bold text-slate-900">
                {report.timeLogs.actualWorkingMinutes} min
              </span>
            </div>
          </div>
        </div>

        {/* Customer Evaluation */}
        <div className="p-3.5 rounded-xl border border-slate-200 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-900">
              Customer Performance Evaluation
            </h4>
            <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-bold">
              Score: {report.evaluationScore} / 10
            </span>
          </div>
          <p className="text-slate-700">
            {report.improvementFeedback || "Tidak ada catatan tambahan."}
          </p>
        </div>

        {/* 3 Signatures */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs text-center">
          {(
            [
              { label: "Customer", sig: report.signatures.customer },
              { label: "Service Engineer", sig: report.signatures.serviceEngineer },
              { label: "Supervisor", sig: report.signatures.supervisor },
            ] as const
          ).map(({ label, sig }) => (
            <div
              key={label}
              className="p-3 rounded-xl border border-slate-200 space-y-2"
            >
              <span className="font-bold text-slate-700 block">{label}</span>
              <div className="h-20 flex items-center justify-center bg-slate-50 rounded-lg border border-dashed border-slate-200 overflow-hidden">
                {sig.signatureDataUrl || sig.signatureUrl ? (
                  <img
                    src={sig.signatureDataUrl || sig.signatureUrl}
                    alt={`Tanda tangan ${label}`}
                    className="max-h-16 object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">Belum ditandatangani</span>
                )}
              </div>
              <span className="font-semibold text-slate-900 block">
                {sig.name || "-"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
