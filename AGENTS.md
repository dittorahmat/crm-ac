# AGENTS.md

Instructions and configuration for AI agents working in this repository.

## Architecture & Monolith Pointer

- **Fullstack Stack**: Cloudflare Workers + Hono REST API + React Vite + Drizzle ORM (D1) + R2. See `docs/adr/0001-monolithic-cloudflare-stack.md`.
- **R2 Storage Patterns**: `evidence/{serviceOrderId}/{acUnitId}/{evidenceType}_{timestamp}.webp` and `invoices/{invoiceNumber}.html`. See `docs/adr/0003-service-evidence-and-asset-tag-printing.md`.
- **Barcode & QR Camera Scanner**: WebRTC camera scanner with Tom & Jerry physical label alignment, audio/haptic feedback, and D1 asset picker fallback. See `docs/adr/0007-real-camera-barcode-and-qr-scanner.md`.
- **WhatsApp Gateway**: Official Meta Cloud API with Fonnte/Waha resilient fallback. See `docs/adr/0002-whatsapp-adapter-and-fallback.md`.
- **Mobile-Responsive Field Experience**: Persistent role-adaptive bottom navigation bar, minimum 48px field touch targets, full-screen digital signature dialog, and stacked card view transformations. See `docs/adr/0008-mobile-responsive-field-experience.md`.
- **Gateway Settings & Notifications**: Credentials resolve via `getSystemSettings(db, env)` with D1 precedence, and emails via `sendTransactionalEmail`. See `docs/adr/0006-gateway-settings-and-notification-pipeline.md`.
- **Auth & RBAC**: Better-Auth with D1 adapter, enforcing `admin` and `technician` roles. See `docs/adr/0004-better-auth-on-cloudflare-d1.md` and `docs/adr/0005-role-based-access-control.md`.
  - **Fail-Closed RBAC Principle**: Role resolution MUST fail closed (`403 Forbidden` if missing or unverified). Never fall back to default roles (e.g. `user.role || 'technician'`) or mock elevated `admin` privileges in production authentication callbacks. Client-side login (`LoginPage`) must also fail closed: never fall back to mocked `UserSession` objects when `signIn.email` fails or returns an incomplete user payload, and type `UserSession.role` strictly as `"admin" | "technician"` (never `string`) validated at the auth boundary.
  - **Hono & Better-Auth Mount**: Mount Better-Auth using Hono's single-asterisk wildcard (`/api/auth/*`, never `/api/auth/**`) so auth requests never fall through to downstream `/api` middleware, and include the Vite dev origin (`http://127.0.0.1:5173`) in `trustedOrigins`.
  - **Hono Route Protection**: Route middleware protecting sub-resources and mutations must use wildcard patterns (`assetsRouter.use("*", ...)`, `invoicesRouter.use("*", ...)`) or explicit array matching so that parameterized subpaths (e.g. `/customers/:id`, `/invoices/:id/send-email`) are never left unguarded. Sensitive admin data (`/api/analytics`, `/api/reminders`, `/api/invoices/**`, `/api/settings/**`, and order dispatch/assignment mutations) must strictly require `requireRole(["admin"])`.
  - **Separation of Concerns (Field Tech vs Admin)**: Field technicians are strictly forbidden from directly generating invoices, dispatching billing emails, or modifying master billing records. Invoice generation and billing communications are triggered only by admin approval or automated backend lifecycles upon validated service completion.
  - **Role-Based Post-Scan Routing**: Barcode/QR scanning and `/ac/:assetTag` deep links MUST route technicians directly to operational service flows (`FieldTrackingView` with active unit state) and admins to the asset passport (`ACUnitDetailView`).
  - **No False-Positive Delivery Status**: Client UI must never assume message delivery success based purely on HTTP transport `res.ok`. Server responses must return explicit `{ success: boolean }`, and UI state must only mark items as `SENT` when `res.ok && data.success === true`.
  - **No Pseudo/Mock Evidence or Metrics**: Field tracking flows must use real HTML5 `<canvas>` elements for signature capture and actual `<input type="file" accept="image/*">` for R2 photo evidence capture—never fake placeholder click-boxes or hardcoded 1x1 base64 pixels. Analytics and dashboard operational metrics must be computed from real D1 database aggregations—never synthesized using hardcoded math or array index arithmetic.

## Frontend & Design Quality Rules (Clean B2B Standard)

Whenever creating, restyling, or extending frontend components, agents MUST follow the anti-slop principles documented in `.agents/skills/design-taste-frontend/SKILL.md`:
1. **Clean B2B Field Service Standard**: Avoid dark-cyberpunk neon tropes (`#06090e`, `#0b111c`, neon cyan `#06b6d4`, heavy glows, or legacy `teal-*` badge accents). Use the industry-standard clean light mode across ALL views: canvas (`bg-slate-50`), white surface cards (`bg-white border-slate-200 shadow-sm`), slate text (`text-slate-900` / `text-slate-600`), and classic enterprise blue accents (`bg-blue-600 hover:bg-blue-700 text-white`). For fresh, airy visual accents on topbars, login backdrops, or hero containers, use the semantic surface utilities `.airy-mesh-bg` and `.airy-mesh-subtle` (defined in `src/client/index.css`)—never name reusable background utilities after a single element (e.g. `*-header`, enforced by `check:ui`). Keep tactile micro-interactions (`interactive-card` lifts 2px with subtle drop-shadow). Never leave partial views dark while others are light.
2. **Tailwind v3 Compliance**: The project runs Tailwind CSS v3. Do NOT use non-existent Tailwind v4 classes such as `shadow-xs` (use `shadow-sm` or `shadow`), `backdrop-blur-xs` (use `backdrop-blur-sm`), or unconfigured utility classes.
3. **Operational State Fidelity**: Preserve real-time operational visual indicators such as `animate-pulse` on active server/cloud/device status indicators.
4. **Real Visuals Only**: Use authentic, high-resolution commercial HVAC equipment photography and real product assets—never empty ground or generic placeholder icons alone. Field evidence upload states (`beforePhoto`, `afterPhoto`) must initialize to `null` (rendering the upload dropzone) or use verified local/R2 assets rather than fragile external URLs that can 404 or fail offline.
5. **Semantic HTML & Layout Architecture**:
   - The top-level application shell (`App.tsx`) provides the single primary `<main className="... wrap">` container wrapping all dynamic views.
   - Individual view components (`src/client/pages/*View.tsx`) must NEVER declare nested `<main>` tags (which violates HTML5 landmark specifications). Instead, views must use `<div className="space-y-* wrap">` with nested semantic `<section>` blocks for each logical module card.
   - Mobile drawers and dialogs MUST provide an accessible backdrop overlay (`fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40`) with `role="dialog"` / `aria-modal="true"`, an explicit close button (`<X />`), and click-outside dismissal behavior. Triggering logout or auth transitions from inside a mobile drawer MUST reset `mobileMenuOpen` to `false`.
6. **Mobile Field Ergonomics & Touch Standards**:
   - Touch targets for interactive buttons, steppers, and field actions must maintain a minimum bounding box of 48x48px (`min-w-[48px] min-h-[48px]`) to accommodate field technicians operating with work gloves. Topbar hamburger and modal dismiss controls must maintain at least 44x44px.
   - Numerical telemetry inputs must specify `inputMode="decimal"` to automatically invoke optimized numeric mobile keypads.
   - Data tables on small viewports (`< 768px`) must transform into stacked touch cards (`sm:hidden`) displaying key operational information, preventing two-axis scrolling.
   - Symmetrical bottom navigation: Mobile bottom navigation bars must be symmetrically balanced around the center action FAB (e.g. 2 tabs left, 1 center elevated action, 2 tabs right). Every navigation item must provide a unique, distinct operational target (no duplicate triggers such as duplicate scan buttons across slots).
   - Field stepper & breadcrumb ergonomics: Multi-step operational workflows (e.g. photo inspection, metrics, signature, completion) must maintain a minimum touch bounding box of `min-h-[48px]` to ensure tactile operability for field technicians wearing protective gloves.
   - Z-Index layering hygiene: Slide-out drawers and dialog backdrops must maintain `z-50` or higher above persistent bottom navigation bars (`z-40`) to prevent visual bleed-through. Sticky mobile top headers must rest at `z-40` with subtle border/shadow separation so modals and overlays consistently occlude them.
   - Digital signature capturing on mobile viewports must provide an unconstrained dedicated full-viewport modal dialog (`fixed inset-0`) with exact canvas scaling mathematics (`canvas.width / rect.width`) and `touch-action: none` to prevent scroll interference and offset coordinates.
   - Zero horizontal overflow: Asset passports, photo galleries, and telemetry cards must never cause horizontal viewport overflow or clipping on viewports down to 360px width. Primary mobile action buttons should span full width (`w-full`) for effortless single-hand thumb reach.
   - Fixed-ratio print previews & modal/badge hygiene: Fixed-ratio print previews (e.g. Tom & Jerry A4 sheets) must use an `overflow-x-auto` wrapper with a readable `min-w-[680px]` so QR codes and label text never clip on mobile. Fixed `inset-0` modal backdrops inside `space-y-*` containers must include `!mt-0` so `space-y-*` margin does not leave an uncovered strip at the top of the viewport. Status pills and mobile tab labels must use `whitespace-nowrap shrink-0` (and responsive `text-[11px] sm:text-xs`) to prevent awkward multi-line wrapping or truncation. Evidence `<img>` thumbnails must include an `onError` fallback so failed loads never render broken image icons.
7. **Domain Vocabulary Compliance**: Respect canonical domain terms from `GLOSSARY.md` (e.g. use `Zone` or `Ruang`, avoid `Area` or `Compartment`; use `Customer` never `Client`/`Klien`; `ACUnit` never `Device`; `ServiceOrder` or `Job` for field work/status).
8. **Physical Label Printing**: Label QR Code sheets default to **A3** with customizable paper sizes (**A4** / **Custom**) and require `@page { size: ...; margin: 0 !important; }` with zero body padding in print media to ensure exact physical alignment.

## Guardrails & Verification Suite

Before committing, opening PRs, or claiming tickets as complete, always run the guardrail suite:
```bash
bun run check
```
This runs:
1. `tsc --noEmit` (full backend and frontend static typecheck).
2. `bun run check:glossary` (mechanical verification preventing banned terms like "client" / "klien" in both code and UI text).
3. `bun run check:ui` (mechanical verification preventing legacy dark AI-slop tokens, non-existent Tailwind v4 classes, legacy neon glow classes `shadow-(teal|cyan)`, enforcing semantic `<section>` views, prohibiting nested `<main>` tags in views, enforcing minimum 48px touch targets on field steppers & `inputMode="decimal"` on telemetry inputs, enforcing server fail-closed role resolution, prohibiting raw `.js`/`.jsx` files across project root/src/scripts, and asserting `.gitattributes` Linguist hygiene).
4. `vite build` (bundle integrity check).

To audit frontend design compliance with the taste-skill gate against a live dev server:
```bash
bun run taste:check
```

## Agent Tooling & Environment Conventions

- **Windows CLI Economy**: The host environment runs Windows PowerShell. Avoid assuming POSIX binary availability (e.g. `grep`, `sed`, `awk` via `rtk`) or `bunx` (not on PATH; use `bun run <script>` or `npx wrangler`). Use `Get-ChildItem -Path <dir> -Recurse -Include *.ts,*.tsx | Select-String "<pattern>"` for recursive text scanning (plain `Select-String -Path "src\**\*.ts"` does not recurse in PowerShell) or Bun/Node scripts.
- **D1 Schema & Seed Sync (Local & Remote)**: Whenever `src/server/db/schema.ts` is modified, run `npx drizzle-kit generate && bun run db:migrate` (and `bun run db:migrate:remote` for production) before testing or merging. Whenever `drizzle/seed.sql` is updated (especially `users`/`accounts` credentials), run `bun run db:seed` for local D1 and `bun run db:seed:remote` (`BypassSandbox: true`) for production D1.
- **Vite Host Binding & Port on Windows**: Dev servers must bind explicitly to IPv4 on port 5173 (`127.0.0.1:5173` or `--host 127.0.0.1 --port 5173`) to prevent Windows IPv6 dual-stack permission crashes (`EACCES ::1:3000`) and port 3000 collisions with other local services. Preconfigured in `vite.config.ts` and `package.json`. `bun run dev` starts both the Vite frontend (`127.0.0.1:5173`) and Cloudflare Worker backend (`127.0.0.1:8787`); on Windows, run `bun run dev` with `BypassSandbox: true` so `wrangler dev` can write its local logs and remain reachable by the browser. Use `bun run dev:client` for frontend-only. Before testing `/api/*` endpoints locally, ensure the local D1 database is migrated and seeded (`bun run db:migrate && bun run db:seed`).
- **Windows Git Lock & Sandbox Permissions**: Git operations modifying index or refs (`git commit`, `git checkout -b`, `git merge`, `git push`) on Windows must run unsandboxed (`BypassSandbox: true`) to avoid `.git/index.lock` EPERM errors. Read-only git queries (`git status`, `git diff`) run normally sandboxed.
- **Windows `gh` CLI & Subagent Pre-fetch**: `gh issue close` only accepts one issue number per invocation (loop with `ForEach-Object` in PowerShell), and `--body` strings containing `&` must be single-quoted. Because read-only subagents cannot access `gh` config or `api.github.com`, pre-fetch `gh issue view` in the parent agent before delegating spec reviews.
- **Typed Worksheet Payloads**: All `serviceWorksheets.dataJson` payloads must be typed via shared discriminated union types in `src/shared/worksheets.ts` so `tsc --noEmit` catches field-name mismatches at compile time.
- **Pure TypeScript & Zero Raw JS Rule**: All application code, build scripts, and configuration files must be authored strictly in TypeScript (`.ts` / `.tsx`). Never introduce `.js` files in project source or root configurations (`tailwind.config.ts`, `vite.config.ts`).
- **Clean Theme Configuration**: Theme configurations (`tailwind.config.ts`) must never introduce speculative, dead, or non-compliant tokens (e.g. neon cyberpunk glows `glow-cold`, non-standard color scales). Every theme token must directly serve active views and adhere strictly to the Clean B2B Field Service Standard.
- **Atomic File Refactoring & Git Staging**: When migrating or refactoring configuration files (e.g. deleting `.js` and introducing `.ts`), never leave replacement files untracked while staging file deletions. Ensure all associated configurations, build files, and gitattributes are staged atomically.
- **GitHub Linguist Hygiene (.gitattributes)**: Vendor artifacts, migration files, and agent skill templates (such as `.agents/**`, `drizzle/**`, `.scratch/**`) must be flagged with `linguist-vendored` in `.gitattributes` so that GitHub repository language statistics accurately reflect the primary TypeScript codebase rather than external template scripts. Ensure local scratch directories (`.scratch/`) are ignored in `.gitignore`.

## Agent Skills & Conventions

### Issue tracker
Issues and specs live in GitHub Issues (`gh issue`). See `docs/agents/issue-tracker.md`.

### Triage labels
Canonical triage label vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs
Single-context documentation layout (`GLOSSARY.md` + `docs/adr/`). See `docs/agents/domain.md`.
Always use canonical terms (`Customer` never `Client`/`Klien`, `ACUnit` never `Device`, `ServiceOrder` / `Job` never `Task`).
