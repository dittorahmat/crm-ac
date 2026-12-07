export type WorksheetType = "ac_split_scope";

export interface WorksheetChecklistItem {
  key: string;
  label: string;
  category: "Persiapan" | "Filter" | "Unit Indoor" | "Unit Outdoor" | "Pengujian";
}

export const AC_SPLIT_SCOPE_ITEMS: readonly WorksheetChecklistItem[] = [
  { key: "power_off", label: "Matikan sumber listrik (MCB / Stop Kontak)", category: "Persiapan" },
  { key: "filter_visual_check", label: "Pemeriksaan visual kondisi filter udara", category: "Filter" },
  { key: "filter_pressure_wash", label: "Pencucian filter udara dengan pompa bertekanan", category: "Filter" },
  { key: "filter_dry", label: "Pengeringan filter udara", category: "Filter" },
  { key: "indoor_cover_clean", label: "Pembersihan cover / casing unit indoor", category: "Unit Indoor" },
  { key: "indoor_evaporator_clean", label: "Pencucian koil evaporator indoor", category: "Unit Indoor" },
  { key: "indoor_drain_pan_clean", label: "Pembersihan drain pan & saluran pembuangan", category: "Unit Indoor" },
  { key: "indoor_fan_blade_clean", label: "Pembersihan blower / fan blade indoor", category: "Unit Indoor" },
  { key: "outdoor_cover_clean", label: "Pembersihan cover / casing unit outdoor", category: "Unit Outdoor" },
  { key: "outdoor_condenser_clean", label: "Pencucian koil kondensor outdoor", category: "Unit Outdoor" },
  { key: "outdoor_fan_blade_clean", label: "Pembersihan fan blade outdoor", category: "Unit Outdoor" },
  { key: "power_on", label: "Nyalakan kembali sumber listrik (MCB / Stop Kontak)", category: "Pengujian" },
  { key: "test_running_check", label: "Test running & pengecekan tegangan / tekanan freon", category: "Pengujian" },
] as const;

export type AcSplitScopeState = Record<string, boolean>;

export function createDefaultAcSplitScopeState(): AcSplitScopeState {
  const state: AcSplitScopeState = {};
  for (const item of AC_SPLIT_SCOPE_ITEMS) {
    state[item.key] = false;
  }
  return state;
}

export function countCompletedWorksheetItems(
  worksheetType: WorksheetType,
  data: Record<string, boolean>
): { completedCount: number; totalCount: number } {
  if (worksheetType === "ac_split_scope") {
    const totalCount = AC_SPLIT_SCOPE_ITEMS.length;
    const completedCount = AC_SPLIT_SCOPE_ITEMS.reduce(
      (acc, item) => (data[item.key] ? acc + 1 : acc),
      0
    );
    return { completedCount, totalCount };
  }
  const keys = Object.keys(data);
  return {
    completedCount: keys.filter((k) => Boolean(data[k])).length,
    totalCount: keys.length,
  };
}
