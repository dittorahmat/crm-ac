# Architecture — seam map & deep modules

Vocabulary: **module**, **interface**, **seam**, **adapter**, **leverage**, **locality**, **depth**. A module earns its seam when deleting it would scatter complexity across callers (deletion test).

## Concept → owning module (one writer per concept)

| Concept | Owning module | Notes |
|---|---|---|
| Client↔server transport | `src/client/lib/api.ts` | Only `fetch` in `src/client`. Domain ops: `sendInvoiceEmail`, `sendReminder`, `getVisitSummary`, `getOrderItems`, `patchOrderStatus`, `worksheetPath`. |
| Field execution call sequence | `src/client/lib/fieldExecution.ts` | `saveMeasurements`, `completeServiceOrder` (defaults for notes/feedback live here). |
| ServiceOrder status + transitions | `src/server/services/orderExecution.ts` | `SERVICE_ORDER_STATUS`, `isServiceOrderStatus`, `canTransition` (409 on illegal), `statusUpdateValues`, `orderStatusFromJobStatus`. |
| ServiceWorksheet (all 3 types) | `src/server/services/serviceWorksheet.ts` | Defaults, counting, validation, upsert, signature-URL normalisation. Types stay shared (`src/shared/`); typed via `WorksheetDataFor<T>`. |
| Reminders (MaintenanceSchedule) | `src/server/services/reminders.ts` | Due selection (`nextServiceDueDate <= now+7d`), template params, dispatch + `whatsappLogs`. Cron logs attempted/sent/failed summary. |
| WhatsApp gateway adapters | `src/server/services/whatsapp.ts` | One `buildWhatsAppMessage` template above Meta/Fonnte adapters (ADR-0002). |
| Analytics aggregation | `src/server/routes/analytics.ts` | Real D1 aggregations only. |
| Session/role routing | `src/client/lib/routing.ts` | Pure decisions: `resolveDestination`, `landingTab`, `NAV_TAB_ROLES`, `sessionFromUser(user, loading)`. |

## FieldTrackingView map (presentation only)

`src/client/pages/FieldTrackingView.tsx` owns step rendering and form state.
Flow: load active order + items (`api.ts` domain ops) → photo upload (`apiUpload`) →
measurements (`fieldExecution.saveMeasurements`) → PIC signature canvas →
completion (`fieldExecution.completeServiceOrder` → server `evidence.ts` completion →
`orderExecution` transition check → `serviceWorksheet` upsert for `service_report`).
Status side-effects (`checkInAt`/`completedAt`) live in `orderExecution.statusUpdateValues`.

## Working rules (positive form)

- Reach the server through `api.ts` domain operations; import only symbols a file uses.
- Reference status through `SERVICE_ORDER_STATUS`; validate transitions with `canTransition`.
- Write worksheet data through `serviceWorksheet` with `WorksheetDataFor<T>` types.
- Resolve navigation through `routing.ts` (`NAV_TAB_ROLES`, `landingTab`, `inspect_unit` intent); session loading is a real state — deep links resolve only after it clears, unknown roles fail closed.
- Ship a `bun:test` file beside every seam module (`routing`, `api`, `orderExecution`, `serviceWorksheet`, `reminders` today); behaviour is tested through the interface.
- Mechanical patterns (raw fetch outside adapter, status literals in routers, `data: as any`, missing seam tests) are enforced by `scripts/check-ui-guardrails.ts`, not by memory.
