// ServiceOrder execution module: the single seam owning status vocabulary,
// jobStatus→orderStatus mapping, and transition side-effects (checkInAt /
// completedAt). Routers call this module; they must not invent statuses.
export const SERVICE_ORDER_STATUSES = [
  "SCHEDULED",
  "DISPATCHED",
  "CHECKED_IN",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;
export type ServiceOrderStatus = (typeof SERVICE_ORDER_STATUSES)[number];
export function isServiceOrderStatus(v: unknown): v is ServiceOrderStatus {
  return typeof v === "string" && (SERVICE_ORDER_STATUSES as readonly string[]).includes(v);
}
export function orderStatusFromJobStatus(jobStatus: string | undefined | null): ServiceOrderStatus {
  return !jobStatus || jobStatus === "COMPLETED" || jobStatus === "FINISH" ? "COMPLETED" : "IN_PROGRESS";
}
export const SERVICE_ORDER_STATUS = Object.freeze(
  Object.fromEntries(SERVICE_ORDER_STATUSES.map((s) => [s, s])) as Record<ServiceOrderStatus, ServiceOrderStatus>
);
export const ALLOWED_TRANSITIONS: Readonly<Record<ServiceOrderStatus, readonly ServiceOrderStatus[]>> = {
  SCHEDULED: ["DISPATCHED", "CHECKED_IN", "IN_PROGRESS", "CANCELLED"],
  DISPATCHED: ["CHECKED_IN", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
  CHECKED_IN: ["IN_PROGRESS", "COMPLETED", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: ["COMPLETED"],
  CANCELLED: [],
};
export function canTransition(from: unknown, to: ServiceOrderStatus): boolean {
  if (!isServiceOrderStatus(from)) return true; // legacy rows without status: don't block
  return ALLOWED_TRANSITIONS[from].includes(to);
}
export function statusUpdateValues(status: ServiceOrderStatus, now = new Date()): Record<string, unknown> {
  const v: Record<string, unknown> = { status };
  if (status === "CHECKED_IN") v.checkInAt = now;
  if (status === "COMPLETED") v.completedAt = now;
  return v;
}
