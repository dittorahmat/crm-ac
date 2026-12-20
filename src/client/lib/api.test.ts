import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, apiGet, apiPost, isApiError, seg } from "./api";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
function stubFetch(status: number, body: unknown) {
  globalThis.fetch = (async () => ({ ok: status >= 200 && status < 300, status, json: async () => body })) as typeof fetch;
}
describe("api adapter seam", () => {
  test("seg encodes each segment", () => {
    expect(seg("orders", "so 1/x")).toBe("orders/so%201%2Fx");
  });
  test("success semantics: {success:false} throws ApiError with server message", async () => {
    stubFetch(200, { success: false, error: "Gagal kirim" });
    await expect(apiPost("invoices/1/send-email")).rejects.toThrow("Gagal kirim");
  });
  test("HTTP error throws ApiError carrying status", async () => {
    stubFetch(404, { error: "Not found" });
    const err = await apiGet("ac-units/tag/X").catch((e) => e);
    expect(isApiError(err, 404)).toBe(true);
    expect((err as ApiError).status).toBe(404);
  });
  test("ok response returns parsed body", async () => {
    stubFetch(200, { success: true, items: [1] });
    expect(await apiGet<{ items: number[] }>("x")).toEqual({ success: true, items: [1] });
  });
});
