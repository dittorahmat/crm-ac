import { useEffect, useState } from "react";
import { CheckCircle2, Circle, ClipboardCheck, Loader2 } from "lucide-react";
import {
  AC_SPLIT_SCOPE_ITEMS,
  createDefaultAcSplitScopeState,
  type AcSplitScopeState,
} from "../../shared/worksheets";

interface AcSplitScopeChecklistProps {
  serviceOrderId: string;
  acUnitId: string;
  acUnitTag: string;
}

export function AcSplitScopeChecklist({
  serviceOrderId,
  acUnitId,
  acUnitTag,
}: AcSplitScopeChecklistProps) {
  const [checklist, setChecklist] = useState<AcSplitScopeState>(() =>
    createDefaultAcSplitScopeState()
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!serviceOrderId || !acUnitId) return;

    let cancelled = false;
    async function loadWorksheet() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(serviceOrderId)}/ac-units/${encodeURIComponent(acUnitId)}/worksheets/ac_split_scope`
        );
        if (res.ok && !cancelled) {
          const json = (await res.json()) as {
            worksheet: { data?: AcSplitScopeState } | null;
          };
          if (json.worksheet?.data) {
            setChecklist({
              ...createDefaultAcSplitScopeState(),
              ...json.worksheet.data,
            });
          } else {
            setChecklist(createDefaultAcSplitScopeState());
          }
        }
      } catch (err) {
        console.error("Failed to load AC Split scope worksheet:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadWorksheet();
    return () => {
      cancelled = true;
    };
  }, [serviceOrderId, acUnitId]);

  const completedCount = AC_SPLIT_SCOPE_ITEMS.reduce(
    (acc, item) => (checklist[item.key] ? acc + 1 : acc),
    0
  );

  const handleToggle = async (key: string) => {
    const nextState: AcSplitScopeState = {
      ...checklist,
      [key]: !checklist[key],
    };
    setChecklist(nextState);

    if (!serviceOrderId || !acUnitId) return;

    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(serviceOrderId)}/ac-units/${encodeURIComponent(acUnitId)}/worksheets/ac_split_scope`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: nextState }),
        }
      );
      if (res.ok) {
        setSaveMessage("Tersimpan");
      } else {
        setSaveMessage("Gagal menyimpan");
      }
    } catch {
      setSaveMessage("Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              Lingkup Pekerjaan AC Split
            </h3>
            <p className="text-xs text-slate-500">
              Unit: <span className="font-mono font-medium text-slate-700">{acUnitTag}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {saving && (
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Menyimpan...
            </span>
          )}
          {!saving && saveMessage && (
            <span className="text-xs font-medium text-emerald-600 whitespace-nowrap">
              {saveMessage}
            </span>
          )}
          <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 whitespace-nowrap shrink-0">
            {completedCount} / {AC_SPLIT_SCOPE_ITEMS.length} Selesai
          </span>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-6 text-sm text-slate-500 gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          Memuat checklist pekerjaan...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2">
          {AC_SPLIT_SCOPE_ITEMS.map((item, idx) => {
            const checked = Boolean(checklist[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleToggle(item.key)}
                aria-pressed={checked}
                className={`w-full min-h-[48px] flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                  checked
                    ? "border-emerald-200 bg-emerald-50/70 text-slate-900"
                    : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {checked ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-slate-400" />
                  )}
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-slate-400 mr-1.5">
                      {idx + 1}.
                    </span>
                    <span
                      className={`text-sm font-medium ${
                        checked ? "text-slate-900" : "text-slate-700"
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 whitespace-nowrap">
                  {item.category}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
