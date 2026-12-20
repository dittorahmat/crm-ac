// @ts-expect-error bun:test types are provided by the Bun runtime, not @types/node
import { describe, expect, test } from "bun:test";
import {
  canAccessTab, landingTab, mobileBottomVariant, resolveDestination,
  resolveTab, unitDetailBackTab, visibleNavTabIds,
} from "./routing";

const loading = { status: "loading" } as const;
const anon = { status: "anonymous" } as const;
const admin = { status: "authenticated", role: "admin" } as const;
const tech = { status: "authenticated", role: "technician" } as const;

describe("routing seam", () => {
  test("loading -> no destination resolved (deep link deferred)", () => {
    expect(resolveDestination(loading, { kind: "deep_link", assetTag: "AC-1" })).toEqual({ kind: "loading" });
    expect(resolveDestination(loading, { kind: "initial" })).toEqual({ kind: "loading" });
  });
  test("anonymous deep link -> login, never unit_detail (pre-login bug fix)", () => {
    expect(resolveDestination(anon, { kind: "deep_link", assetTag: "AC-1" })).toEqual({ kind: "login" });
    expect(resolveDestination(anon, { kind: "scan", assetTag: "AC-1" })).toEqual({ kind: "login" });
  });
  test("technician deep link/scan -> field tracking", () => {
    expect(resolveDestination(tech, { kind: "deep_link", assetTag: "AC-1" }))
      .toEqual({ kind: "view", tab: "service_flow", assetTag: "AC-1" });
    expect(resolveDestination(tech, { kind: "scan", assetTag: "AC-1" })).toMatchObject({ tab: "service_flow" });
  });
  test("admin deep link/scan -> unit detail", () => {
    expect(resolveDestination(admin, { kind: "deep_link", assetTag: "AC-1" }))
      .toEqual({ kind: "view", tab: "unit_detail", assetTag: "AC-1" });
  });
  test("missing/unknown role -> forbidden (fail closed)", () => {
    for (const role of [null, undefined, "", "viewer", "ADMIN"]) {
      const s = { status: "authenticated", role } as const;
      expect(resolveDestination(s, { kind: "deep_link", assetTag: "AC-1" })).toEqual({ kind: "forbidden" });
      expect(resolveDestination(s, { kind: "initial" })).toEqual({ kind: "forbidden" });
      expect(landingTab(role)).toBeNull();
      expect(visibleNavTabIds(role)).toEqual([]);
      expect(mobileBottomVariant(role)).toBeNull();
    }
  });
  test("landing tabs", () => {
    expect(resolveDestination(admin, { kind: "login_success" })).toEqual({ kind: "view", tab: "dashboard" });
    expect(resolveDestination(tech, { kind: "login_success" })).toEqual({ kind: "view", tab: "service_flow" });
  });
  test("visible tabs per role", () => {
    expect(visibleNavTabIds("admin")).toEqual(
      ["dashboard", "customers", "tags", "schedules", "service_flow", "invoices", "reminders", "settings"]);
    expect(visibleNavTabIds("technician")).toEqual(["schedules", "service_flow"]);
  });
  test("tab_select / resolveTab gates admin-only tabs for technicians", () => {
    expect(resolveDestination(tech, { kind: "tab_select", tab: "invoices" })).toEqual({ kind: "view", tab: "service_flow" });
    expect(resolveDestination(admin, { kind: "tab_select", tab: "invoices" })).toEqual({ kind: "view", tab: "invoices" });
    expect(canAccessTab("technician", "unit_detail")).toBe(true);
    expect(resolveTab(null, "dashboard")).toBeNull();
    expect(unitDetailBackTab("admin")).toBe("customers");
    expect(unitDetailBackTab("technician")).toBe("service_flow");
    expect(mobileBottomVariant("technician")).toBe("technician");
    expect(mobileBottomVariant("admin")).toBe("admin");
  });
});
