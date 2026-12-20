import { describe, expect, test } from "bun:test";
import { buildRoutineReminderParams, dueCutoff, providerLabel } from "./reminders";

describe("reminders seam", () => {
  test("due cutoff is now + 7 days", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    expect(dueCutoff(now).toISOString()).toBe("2026-01-08T00:00:00.000Z");
  });
  test("reminder params carry customer/location/portal link", () => {
    const row = {
      unit: { nextServiceDueDate: new Date("2026-01-05"), assetTag: "AC-1" },
      customer: { picPhone: "0812", name: "PT X" },
      location: { name: "Lantai 2" },
    } as never;
    const p = buildRoutineReminderParams(row);
    expect(p.toPhone).toBe("0812");
    expect(p.params.locationName).toBe("Lantai 2");
    expect(String(p.params.portalLink)).toContain("/ac/AC-1");
  });
  test("provider labels", () => {
    expect(providerLabel("meta")).toContain("Meta");
    expect(providerLabel("fonnte")).toContain("Fonnte");
  });
});
