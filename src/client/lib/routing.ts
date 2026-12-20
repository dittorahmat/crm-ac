export type UserRole = "admin" | "technician";
export type AppTab =
  | "dashboard" | "customers" | "tags" | "schedules" | "service_flow"
  | "invoices" | "reminders" | "unit_detail" | "settings";

export type SessionState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; role: string | null | undefined };

export type RoutingIntent =
  | { kind: "initial" }
  | { kind: "deep_link"; assetTag: string }
  | { kind: "scan"; assetTag: string }
  | { kind: "tab_select"; tab: AppTab }
  | { kind: "login_success" }
  | { kind: "inspect_unit"; assetTag: string };

export type Destination =
  | { kind: "loading" }
  | { kind: "login" }
  | { kind: "forbidden" }
  | { kind: "view"; tab: AppTab; assetTag?: string };

/** Canonical nav ids and allowed roles (single seam for RBAC tab visibility). */
export const NAV_TAB_ROLES: ReadonlyArray<{ id: Exclude<AppTab, "unit_detail">; roles: readonly UserRole[] }> = [
  { id: "dashboard", roles: ["admin"] },
  { id: "customers", roles: ["admin"] },
  { id: "tags", roles: ["admin"] },
  { id: "schedules", roles: ["admin", "technician"] },
  { id: "service_flow", roles: ["admin", "technician"] },
  { id: "invoices", roles: ["admin"] },
  { id: "reminders", roles: ["admin"] },
  { id: "settings", roles: ["admin"] },
];

export function isVerifiedRole(role: unknown): role is UserRole {
  return role === "admin" || role === "technician";
}

export function visibleNavTabIds(role: unknown): AppTab[] {
  if (!isVerifiedRole(role)) return [];
  return NAV_TAB_ROLES.filter((i) => i.roles.includes(role)).map((i) => i.id);
}

export function canAccessTab(role: unknown, tab: AppTab): boolean {
  if (!isVerifiedRole(role)) return false;
  if (tab === "unit_detail") return true; // both roles (tech "Paspor", admin detail)
  return NAV_TAB_ROLES.find((i) => i.id === tab)?.roles.includes(role) ?? false;
}

/** Landing tab after login / initial authenticated render. Fail-closed. */
export function landingTab(role: unknown): AppTab | null {
  if (!isVerifiedRole(role)) return null;
  return role === "technician" ? "service_flow" : "dashboard";
}

/** Tab shown when a disallowed tab is requested: technicians fall back to field flow. */
export function resolveTab(role: unknown, requested: AppTab): AppTab | null {
  if (!isVerifiedRole(role)) return null;
  if (canAccessTab(role, requested)) return requested;
  return role === "technician" ? "service_flow" : landingTab(role);
}

export function unitDetailBackTab(role: unknown): AppTab | null {
  if (!isVerifiedRole(role)) return null;
  return role === "admin" ? "customers" : "service_flow";
}

export function mobileBottomVariant(role: unknown): "technician" | "admin" | null {
  if (!isVerifiedRole(role)) return null;
  return role === "technician" ? "technician" : "admin";
}

/**
 * Pure routing decision. Fail closed (ADR 0005): loading defers, anonymous/other
 * -> login/forbidden, never defaults an unknown/missing role to unit_detail.
 */
export function resolveDestination(session: SessionState, intent: RoutingIntent): Destination {
  if (session.status === "loading") return { kind: "loading" };
  if (session.status === "anonymous") return { kind: "login" };
  if (!isVerifiedRole(session.role)) return { kind: "forbidden" };
  const role = session.role;

  switch (intent.kind) {
    case "initial":
    case "login_success": {
      const tab = landingTab(role);
      return tab ? { kind: "view", tab } : { kind: "forbidden" };
    }
    case "deep_link":
    case "scan": {
      if (!intent.assetTag) return { kind: "view", tab: landingTab(role)! };
      return { kind: "view", tab: role === "technician" ? "service_flow" : "unit_detail", assetTag: intent.assetTag };
    }
    case "inspect_unit":
      return { kind: "view", tab: "unit_detail", assetTag: intent.assetTag };
    case "tab_select": {
      const tab = resolveTab(role, intent.tab);
      return tab ? { kind: "view", tab } : { kind: "forbidden" };
    }
  }
}

export function sessionFromUser(
  user: { role?: unknown } | null,
  loading = false,
): SessionState {
  if (loading) return { status: "loading" };
  if (!user) return { status: "anonymous" };
  // Pass role through unvalidated; resolveDestination/isVerifiedRole gates it.
  return { status: "authenticated", role: user.role as string | null | undefined };
}
