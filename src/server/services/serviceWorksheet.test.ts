import { describe, expect, test } from "bun:test";
import { countServiceReportItems, validateWorksheetData } from "./serviceWorksheet";
import { createDefaultServiceReportData } from "../../shared/serviceReport";

describe("serviceWorksheet seam", () => {
  test("service_report counting is real, never a hardcoded 1/1", () => {
    const empty = countServiceReportItems(createDefaultServiceReportData());
    expect(empty.totalCount).toBe(8);
    expect(empty.completedCount).toBe(0);
    const full = countServiceReportItems({
      ...createDefaultServiceReportData(),
      factFinding: "Unit mati", actionTaken: "Ganti kapasitor",
      timeLogs: { arrivalTime: "08:00", leavingTime: "10:00" },
      improvementFeedback: "Baik",
      signatures: {
        customer: { name: "A", signatureUrl: "/a" },
        serviceEngineer: { name: "B", signatureUrl: "/b" },
        supervisor: { name: "C", signatureUrl: "/c" },
      },
    } as never);
    expect(full.completedCount).toBe(8);
  });
  test("validation rejects non-object payloads and bad signatures", () => {
    expect(() => validateWorksheetData("service_report", null)).toThrow();
    expect(() => validateWorksheetData("service_report", { signatures: "x" })).toThrow();
    expect(() => validateWorksheetData("ac_split_scope", {})).not.toThrow();
  });
});
