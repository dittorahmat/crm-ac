import { useEffect, useState } from "react";
import { ClipboardList, Loader2, Save } from "lucide-react";
import {
  createDefaultLogSheet1PhaseData,
  type LogSheet1PhaseData,
} from "../../shared/worksheets";

interface LogSheet1PhaseFormProps {
  serviceOrderId: string;
  acUnitId: string;
  acUnitTag: string;
  companyName?: string;
}

const RESULT_OPTIONS: readonly LogSheet1PhaseData["result"][] = [
  "Normal",
  "Perlu Perhatian",
  "Rusak",
];

export function LogSheet1PhaseForm({
  serviceOrderId,
  acUnitId,
  acUnitTag,
  companyName = "PT. Solusi Tata Udara",
}: LogSheet1PhaseFormProps) {
  const [form, setForm] = useState<LogSheet1PhaseData>(() =>
    createDefaultLogSheet1PhaseData({
      indoorUnitTag: acUnitTag,
      outdoorUnitTag: acUnitTag,
    })
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!serviceOrderId || !acUnitId) return;

    let cancelled = false;
    async function loadWorksheet() {
      setLoading(true);
      setSaveMessage(null);
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(serviceOrderId)}/ac-units/${encodeURIComponent(acUnitId)}/worksheets/log_sheet_1phase`
        );
        if (res.ok && !cancelled) {
          const json = (await res.json()) as {
            worksheet: { data?: Partial<LogSheet1PhaseData> } | null;
          };
          if (json.worksheet?.data) {
            setForm(
              createDefaultLogSheet1PhaseData({
                indoorUnitTag: acUnitTag,
                outdoorUnitTag: acUnitTag,
                ...json.worksheet.data,
              })
            );
          } else {
            setForm(
              createDefaultLogSheet1PhaseData({
                indoorUnitTag: acUnitTag,
                outdoorUnitTag: acUnitTag,
              })
            );
          }
        }
      } catch (err) {
        console.error("Failed to load 1-Phase Log Sheet worksheet:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadWorksheet();
    return () => {
      cancelled = true;
    };
  }, [serviceOrderId, acUnitId, acUnitTag]);

  const updateField = <K extends keyof LogSheet1PhaseData>(
    key: K,
    value: LogSheet1PhaseData[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaveMessage(null);
  };

  const handleSave = async () => {
    if (!serviceOrderId || !acUnitId) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(serviceOrderId)}/ac-units/${encodeURIComponent(acUnitId)}/worksheets/log_sheet_1phase`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: form }),
        }
      );
      if (res.ok) {
        setSaveMessage("Log Sheet tersimpan");
      } else {
        setSaveMessage("Gagal menyimpan Log Sheet");
      }
    } catch {
      setSaveMessage("Gagal menyimpan Log Sheet");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full min-h-[48px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600";

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
      {/* Generic Company Letterhead */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
            {companyName}
          </p>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mt-0.5">
            <ClipboardList className="w-4 h-4 text-blue-600" />
            Log Sheet Data Unit (1 Phase)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Unit aktif: <span className="font-mono font-semibold text-slate-700">{acUnitTag}</span>
          </p>
        </div>
        {loading && (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Memuat data...
          </span>
        )}
      </div>

      {/* Project & Zone Header */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Project Name
          </label>
          <input
            type="text"
            value={form.projectName}
            onChange={(e) => updateField("projectName", e.target.value)}
            placeholder="Nama Proyek / Gedung"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Date Commissioned
          </label>
          <input
            type="date"
            value={form.dateCommissioned}
            onChange={(e) => updateField("dateCommissioned", e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Zone (Ruang)
          </label>
          <input
            type="text"
            value={form.zone}
            onChange={(e) => updateField("zone", e.target.value)}
            placeholder="Contoh: Ruang Server Lt. 2"
            className={inputClass}
          />
        </div>
      </div>

      {/* Indoor / Outdoor Pairs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Unit Indoor
          </h4>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Model (Indoor)
            </label>
            <input
              type="text"
              value={form.indoorModel}
              onChange={(e) => updateField("indoorModel", e.target.value)}
              placeholder="Model Indoor"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Serial Number (Indoor)
            </label>
            <input
              type="text"
              value={form.indoorSerialNumber}
              onChange={(e) => updateField("indoorSerialNumber", e.target.value)}
              placeholder="S/N Indoor"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Unit Tag (Indoor)
            </label>
            <input
              type="text"
              value={form.indoorUnitTag}
              onChange={(e) => updateField("indoorUnitTag", e.target.value)}
              placeholder="Tag Indoor"
              className={inputClass}
            />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Unit Outdoor
          </h4>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Model (Outdoor)
            </label>
            <input
              type="text"
              value={form.outdoorModel}
              onChange={(e) => updateField("outdoorModel", e.target.value)}
              placeholder="Model Outdoor"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Serial Number (Outdoor)
            </label>
            <input
              type="text"
              value={form.outdoorSerialNumber}
              onChange={(e) => updateField("outdoorSerialNumber", e.target.value)}
              placeholder="S/N Outdoor"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Unit Tag (Outdoor)
            </label>
            <input
              type="text"
              value={form.outdoorUnitTag}
              onChange={(e) => updateField("outdoorUnitTag", e.target.value)}
              placeholder="Tag Outdoor"
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {/* 1-Phase Numerical Telemetry */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Room Temp (°C)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={form.roomTemp}
            onChange={(e) => updateField("roomTemp", e.target.value)}
            placeholder="24.5"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Temp Setting (°C)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={form.tempSetting}
            onChange={(e) => updateField("tempSetting", e.target.value)}
            placeholder="20.0"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Voltage (V)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={form.voltage}
            onChange={(e) => updateField("voltage", e.target.value)}
            placeholder="220"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Compressor Ampere (A)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={form.compressorAmpere}
            onChange={(e) => updateField("compressorAmpere", e.target.value)}
            placeholder="4.2"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            RLA (A)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={form.rla}
            onChange={(e) => updateField("rla", e.target.value)}
            placeholder="4.8"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Pressure (PSI)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={form.pressure}
            onChange={(e) => updateField("pressure", e.target.value)}
            placeholder="135"
            className={inputClass}
          />
        </div>
      </div>

      {/* Result & Recommendation */}
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            Result
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {RESULT_OPTIONS.map((opt) => {
              const active = form.result === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => updateField("result", opt)}
                  className={`min-h-[48px] px-4 py-2 rounded-xl border text-xs font-bold transition-all ${
                    active
                      ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Recommendation
          </label>
          <textarea
            rows={3}
            value={form.recommendation}
            onChange={(e) => updateField("recommendation", e.target.value)}
            placeholder="Catatan teknis atau rekomendasi tindak lanjut..."
            className="w-full min-h-[88px] px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
      </div>

      {/* Save Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200">
        <span className="text-xs text-slate-500">
          {saveMessage ?? "Data tersimpan per ACUnit dalam ServiceOrder."}
        </span>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs inline-flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          Simpan Log Sheet (1 Phase)
        </button>
      </div>
    </section>
  );
}
