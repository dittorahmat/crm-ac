# AGENTS.md

Instructions and configuration for AI agents working in this repository.

## Architecture & Core Invariants

- **Fullstack Stack**: Cloudflare Workers + Hono REST API + React Vite + Drizzle ORM (D1) + R2. See `docs/adr/0001-monolithic-cloudflare-stack.md`.
- **R2 Storage Patterns**: `evidence/{serviceOrderId}/{acUnitId}/{evidenceType}_{timestamp}.webp` and `invoices/{invoiceNumber}.html`. See `docs/adr/0003-service-evidence-and-asset-tag-printing.md`.
- **Barcode & QR Camera Scanner**: WebRTC camera scanner with Tom & Jerry physical label alignment and D1 asset picker fallback. See `docs/adr/0007-real-camera-barcode-and-qr-scanner.md`.
- **WhatsApp Gateway & Notifications**: Official Meta Cloud API with Fonnte/Waha fallback (`docs/adr/0002-whatsapp-adapter-and-fallback.md`), and credentials via `getSystemSettings(db, env)` (`docs/adr/0006-gateway-settings-and-notification-pipeline.md`).
- **Mobile-Responsive Field Experience**: Role-adaptive bottom nav, 48px touch targets, full-screen signature dialog, and stacked card views. See `docs/adr/0008-mobile-responsive-field-experience.md`.
- **Auth & RBAC (Fail-Closed)**: Better-Auth with D1 adapter enforcing `admin` and `technician` roles (`docs/adr/0004-better-auth-on-cloudflare-d1.md`, `docs/adr/0005-role-based-access-control.md`).
  - Role resolution MUST fail closed (`403 Forbidden` if missing/unverified); never fall back to default/mocked roles on server or client (`LoginPage`).
  - Mount Better-Auth on `/api/auth/*` (single asterisk) and protect admin/billing/mutation routes with wildcard `requireRole(["admin"])`.
  - Technicians cannot generate invoices or dispatch billing emails; post-scan `/ac/:assetTag` routes technicians to `FieldTrackingView` and admins to `ACUnitDetailView`.
- **No Pseudo/Mock Data**: Use real HTML5 `<canvas>` signatures, real `<input type="file" accept="image/*">` R2 uploads, real D1 aggregations for analytics, and explicit `{ success: boolean }` responses before marking delivery `SENT`.
- **Typed Worksheet Payloads**: All `serviceWorksheets.dataJson` payloads must use shared discriminated union types in `src/shared/worksheets.ts`.
- **Deep Modules, Small Interfaces**: behaviour lives behind a small interface at a clean seam — terms module/interface/seam/adapter/leverage/locality; deletion test decides. Concept→owner map, field-execution flow, and seam rules: `docs/agents/architecture.md`. Mechanical violations are caught by `scripts/check-ui-guardrails.ts` in `bun run check`.

## Frontend & Design Quality

Follow the **Clean B2B Field Service Standard** (light mode `bg-slate-50`, `bg-white`, `text-slate-900`, `bg-blue-600`, Tailwind v3, 48px mobile touch targets, semantic `<section>` views without nested `<main>`). Full rules are in `docs/agents/frontend-standards.md` and `.agents/skills/design-taste-frontend/SKILL.md`.

## Guardrails & Verification Suite

Always run before committing, opening PRs, or claiming tickets complete: `bun run check` (typecheck + tests + glossary + UI guardrails + build — see `package.json`). For UI changes, also verify against the live dev server with `bun run taste:check` before claiming done.

## Windows & Tooling Gotchas

- **No `bunx`**: Use `bun run <script>` or `npx wrangler`.
- **Sandbox**: Run `git commit`/`checkout`/`merge`/`push`, `bun run dev`, and `bun run db:seed:remote` with `BypassSandbox: true` on Windows.
- **D1 Sync**: After editing `src/server/db/schema.ts`, run `npx drizzle-kit generate && bun run db:migrate`.
- See `docs/agents/windows-env.md` for PowerShell text scanning, Vite IPv4 binding (`127.0.0.1:5173`), and `gh` CLI details.

## Agent Skills & Conventions

- **Issue tracker**: Issues and specs live in GitHub Issues (`gh issue`). See `docs/agents/issue-tracker.md`.
- **Triage labels**: Canonical vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.
- **Domain docs**: Single-context layout (`GLOSSARY.md` + `docs/adr/`). See `docs/agents/domain.md`. Always use canonical terms (`Customer` never `Client`/`Klien`, `ACUnit` never `Device`, `ServiceOrder` / `Job` never `Task`).
