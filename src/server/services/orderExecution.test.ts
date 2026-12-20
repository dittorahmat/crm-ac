import { describe, expect, test } from "bun:test";
import { canTransition, isServiceOrderStatus, orderStatusFromJobStatus, statusUpdateValues } from "./orderExecution";
import { countCompleted, createDefaultWorksheetData } from "./serviceWorksheet";

describe("orderExecution seam", () => {
  test("status vocabulary is closed", () => {
    expect(isServiceOrderStatus("COMPLETED")).toBe(true);
    expect(isServiceOrderStatus("DONE")).toBe(false);
    expect(isServiceOrderStatus(undefined)).toBe(false);
  });
  test("jobStatus mapping", () => {
    expect(orderStatusFromJobStatus(undefined)).toBe("COMPLETED");
    expect(orderStatusFromJobStatus("FINISH")).toBe("COMPLETED");
    expect(orderStatusFromJobStatus("ONGOING")).toBe("IN_PROGRESS");
  });
  test("transition table is enforced", () => {
    expect(canTransition("SCHEDULED", "DISPATCHED")).toBe(true);
    expect(canTransition("SCHEDULED", "COMPLETED")).toBe(false);
    expect(canTransition("COMPLETED", "SCHEDULED")).toBe(false);
    expect(canTransition("CANCELLED", "IN_PROGRESS")).toBe(false);
    expect(canTransition("IN_PROGRESS", "COMPLETED")).toBe(true);
    expect(canTransition(undefined, "COMPLETED")).toBe(true);
  });
  test("side-effect timestamps only where relevant", () => {
    const now = new Date();
    expect(statusUpdateValues("COMPLETED", now).completedAt).toBe(now);
    expect(statusUpdateValues("CHECKED_IN", now).checkInAt).toBe(now);
    expect(statusUpdateValues("DISPATCHED", now)).toEqual({ status: "DISPATCHED" });
  });
});
describe("serviceWorksheet counting (single answer)", () => {
  test("log_sheet defaults count real completions, not a hardcode", () => {
    const d = createDefaultWorksheetData("log_sheet_1phase");
    const c = countCompleted("log_sheet_1phase", d as never);
    expect(c.totalCount).toBeGreaterThan(1);
    expect(c.completedCount).toBeLessThan(c.totalCount);
  });
});
