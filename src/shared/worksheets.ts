export type WorksheetType = "ac_split_scope" | "log_sheet_1phase";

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
  data: Record<string, boolean | string>
): { completedCount: number; totalCount: number } {
  if (worksheetType === "ac_split_scope") {
    const totalCount = AC_SPLIT_SCOPE_ITEMS.length;
    const completedCount = AC_SPLIT_SCOPE_ITEMS.reduce(
      (acc, item) => (data[item.key] ? acc + 1 : acc),
      0
    );
    return { completedCount, totalCount };
  }
  if (worksheetType === "log_sheet_1phase") {
    const totalCount = LOG_SHEET_1PHASE_FIELDS.length;
    const completedCount = LOG_SHEET_1PHASE_FIELDS.reduce((acc, key) => {
      const val = data[key];
      return typeof val === "string" && val.trim().length > 0 ? acc + 1 : acc;
    }, 0);
    return { completedCount, totalCount };
  }
  const keys = Object.keys(data);
  return {
    completedCount: keys.filter((k) => Boolean(data[k])).length,
    totalCount: keys.length,
  };
}

export interface LogSheet1PhaseData {
  projectName: string;
  dateCommissioned: string;
  zone: string;
  indoorModel: string;
  indoorSerialNumber: string;
  indoorUnitTag: string;
  outdoorModel: string;
  outdoorSerialNumber: string;
  outdoorUnitTag: string;
  roomTemp: string;
  tempSetting: string;
  voltage: string;
  compressorAmpere: string;
  rla: string;
  pressure: string;
  result: "Normal" | "Perlu Perhatian" | "Rusak" | "";
  recommendation: string;
}

export const LOG_SHEET_1PHASE_FIELDS: readonly (keyof LogSheet1PhaseData)[] = [
  "projectName",
  "dateCommissioned",
  "zone",
  "indoorModel",
  "indoorSerialNumber",
  "indoorUnitTag",
  "outdoorModel",
  "outdoorSerialNumber",
  "outdoorUnitTag",
  "roomTemp",
  "tempSetting",
  "voltage",
  "compressorAmpere",
  "rla",
  "pressure",
  "result",
  "recommendation",
] as const;

export function createDefaultLogSheet1PhaseData(
  defaults?: Partial<LogSheet1PhaseData>
): LogSheet1PhaseData {
  return {
    projectName: defaults?.projectName ?? "",
    dateCommissioned: defaults?.dateCommissioned ?? "",
    zone: defaults?.zone ?? "",
    indoorModel: defaults?.indoorModel ?? "",
    indoorSerialNumber: defaults?.indoorSerialNumber ?? "",
    indoorUnitTag: defaults?.indoorUnitTag ?? "",
    outdoorModel: defaults?.outdoorModel ?? "",
    outdoorSerialNumber: defaults?.outdoorSerialNumber ?? "",
    outdoorUnitTag: defaults?.outdoorUnitTag ?? "",
    roomTemp: defaults?.roomTemp ?? "",
    tempSetting: defaults?.tempSetting ?? "",
    voltage: defaults?.voltage ?? "",
    compressorAmpere: defaults?.compressorAmpere ?? "",
    rla: defaults?.rla ?? "",
    pressure: defaults?.pressure ?? "",
    result: defaults?.result ?? "",
    recommendation: defaults?.recommendation ?? "",
  };
}
