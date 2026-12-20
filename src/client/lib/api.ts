// Deep module: the single adapter at the client/server seam.
// Small interface, locality for base path, encoding, JSON/error and
// `{ success: boolean }` semantics (ADR-0006) gives leverage: call sites
// stop re-implementing fetch handling.
export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

const BASE = "/api";
export const seg = (...parts: Array<string | number>) =>
  parts.map((p) => encodeURIComponent(String(p))).join("/");

type Body = unknown;
async function request<T>(method: string, path: string, body?: Body): Promise<T> {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const res = await fetch(`${BASE}/${path}`, {
    method,
    ...(isForm
      ? { body: body as FormData }
      : body !== undefined
        ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
        : {}),
  });
  let data: any = null;
  try { data = await res.json(); } catch { /* empty/non-JSON body */ }
  const serverMsg =
    data && typeof data === "object" && typeof data.error === "string" ? data.error : undefined;
  if (!res.ok) throw new ApiError(serverMsg || `Request failed (${res.status})`, res.status, data);
  if (data && typeof data === "object" && "success" in data && data.success === false)
    throw new ApiError(serverMsg || "Request failed", res.status, data);
  return data as T;
}

export const apiGet = <T = any>(path: string) => request<T>("GET", path);
export const apiPost = <T = any>(path: string, body?: Body) => request<T>("POST", path, body);
export const apiPut = <T = any>(path: string, body?: Body) => request<T>("PUT", path, body);
export const apiPatch = <T = any>(path: string, body?: Body) => request<T>("PATCH", path, body);
export const apiUpload = <T = any>(path: string, formData: FormData) => request<T>("POST", path, formData);

// Domain-shaped operations (views never build URLs for these)
export type WorksheetKind = "ac_split_scope" | "log_sheet_1phase" | "service_report";
export const getAcUnitByTagPath = (tag: string) => seg("ac-units", "tag", tag);
export const worksheetPath = (orderId: string, unitId: string, kind: WorksheetKind) =>
  seg("orders", orderId, "ac-units", unitId, "worksheets", kind);
export const sendInvoiceEmail = (invoiceId: string) => apiPost<any>(seg("invoices", invoiceId, "send-email"));
export const sendReminder = (acUnitId: string) => apiPost<any>(seg("reminders", acUnitId, "send"));
export const getVisitSummary = <T = any>(orderId: string) => apiGet<T>(seg("orders", orderId, "visit-summary"));
export const getOrderItems = <T = any>(orderId: string) => apiGet<T>(seg("orders", orderId, "items"));
export const patchOrderStatus = (orderId: string, body: { status: string; technicianId?: string }) =>
  apiPatch<any>(seg("orders", orderId, "status"), body);
export const isApiError = (e: unknown, status?: number): e is ApiError =>
  e instanceof ApiError && (status === undefined || e.status === status);
export const apiErrorMessage = (e: unknown, fallback: string) =>
  e instanceof ApiError && e.message && !/^Request failed/.test(e.message) ? e.message : fallback;
