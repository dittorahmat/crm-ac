import fs from "fs";
import path from "path";

// Mechanical verification for frontend anti-slop & Tailwind v3 rules
// Prevents:
// 1. Re-emergence of legacy dark AI-slop colors (#06090e, #0b111c, #06b6d4, etc.) in UI pages
// 2. Non-existent Tailwind v4 classes (shadow-xs, backdrop-blur-xs, etc.)
// 3. Views without semantic <section> tags

const BANNED_COLOR_PATTERNS = [
  { pattern: /#06090e/i, desc: "Legacy Deep Cold dark background (#06090e)" },
  { pattern: /#0b111c/i, desc: "Legacy Arctic dark surface (#0b111c)" },
  { pattern: /#06b6d4/i, desc: "Legacy AI-slop neon cyan (#06b6d4)" },
  { pattern: /\bshadow-glow-cold\b/, desc: "Legacy cyberpunk glow (shadow-glow-cold)" },
  { pattern: /\bshadow-(teal|cyan)-\d+\b/, desc: "Legacy neon cyan/teal glow shadow (use neutral 'shadow-sm' or 'shadow-blue-500/10')" },
  { pattern: /\b(bg|border|text)-teal-\d+\b/, desc: "Legacy teal-* accent class (use enterprise 'blue-*' or 'slate-*')" },
  { pattern: /\bshadow-xs\b/, desc: "Non-existent Tailwind v4 class 'shadow-xs' (use 'shadow-sm' or 'shadow')" },
  { pattern: /\bbackdrop-blur-xs\b/, desc: "Non-existent Tailwind v4 class 'backdrop-blur-xs' (use 'backdrop-blur-sm')" },
  { pattern: /\bairy-mesh-header\b/, desc: "Element-specific mesh class 'airy-mesh-header' (use semantic '.airy-mesh-bg' or '.airy-mesh-subtle')" },
];

function checkServerSecurity(dir: string, violations: string[]) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      checkServerSecurity(fullPath, violations);
    } else if (/\.(ts|js)$/.test(entry.name)) {
      const content = fs.readFileSync(fullPath, "utf-8");
      const lines = content.split("\n");

      // Verify that all sensitive routes enforce wildcards or requireRole
      if (fullPath.includes(path.join("routes")) && (entry.name === "invoices.ts" || entry.name === "settings.ts")) {
        if (!content.includes('use("*", requireRole(["admin"]))')) {
          violations.push(
            `${fullPath} - Sensitive admin router must protect all subpaths using: router.use("*", requireRole(["admin"]))`
          );
        }
      }

      lines.forEach((line, lineNum) => {
        if (line.trim().startsWith("//") || line.trim().startsWith("/*")) return;

        // Prevent fail-open role fallback: e.g. user.role || 'technician' or user.role || "admin"
        if (/\.role\s*\|\|\s*["'](technician|admin)["']/.test(line)) {
          violations.push(
            `${fullPath}:${lineNum + 1} - Found fail-open role fallback: role resolution must fail closed (403 Forbidden).`
          );
        }

        // Prevent un-abstracted raw Resend fetch calls in routes/controllers
        if (line.includes("https://api.resend.com/emails") && !fullPath.includes(path.join("services", "email.ts"))) {
          violations.push(
            `${fullPath}:${lineNum + 1} - Direct fetch to Resend API is banned. Use 'sendTransactionalEmail' from services/email.`
          );
        }
      });
    }
  }
}

function checkFrontendIntegrity(dir: string, violations: string[]) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && entry.name !== ".git" && entry.name !== "dist") {
        checkFrontendIntegrity(fullPath, violations);
      }
    } else if (/\.(tsx|jsx|css)$/.test(entry.name)) {
      const content = fs.readFileSync(fullPath, "utf-8");
      const lines = content.split("\n");

      lines.forEach((line, lineNum) => {
        if (line.trim().startsWith("//") || line.trim().startsWith("/*")) return;

        for (const item of BANNED_COLOR_PATTERNS) {
          if (item.pattern.test(line)) {
            violations.push(
              `${fullPath}:${lineNum + 1} - Found prohibited pattern: ${item.desc}`
            );
          }
        }

        // Prevent pseudo 1x1 mock base64 images in production field evidence
        if (/data:image\/(png|jpeg|webp);base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB/i.test(line)) {
          violations.push(
            `${fullPath}:${lineNum + 1} - Found pseudo 1x1 dummy base64 signature/photo. Must use real HTML5 canvas or actual file uploads.`
          );
        }

        // Prevent false-positive notification delivery status: marking SENT without verifying data.success
        if (line.includes('status: "SENT"') || line.includes("status: 'SENT'")) {
          const start = Math.max(0, lineNum - 12);
          const block = lines.slice(start, lineNum).join("\n");
          if (block.includes("if (res.ok)") && !block.includes("data.success")) {
            violations.push(
              `${fullPath}:${lineNum + 1} - Found false-positive delivery check: must verify 'res.ok && data.success === true' before marking SENT.`
            );
          }
        }

        // Prevent ad-hoc split("/ac/") URL parsing: must use 'parseAssetTagFromUrl' from client/lib/scanner
        if (line.includes('.split("/ac/")') && !fullPath.includes(path.join("lib", "scanner.ts"))) {
          violations.push(
            `${fullPath}:${lineNum + 1} - Direct string splitting on '/ac/' is banned. Use 'parseAssetTagFromUrl' from client/lib/scanner.`
          );
        }

        // Prevent modal overlay without role="dialog" accessibility attribute
        if (line.includes("fixed inset-0") && !content.includes('role="dialog"') && !content.includes("role='dialog'")) {
          violations.push(
            `${fullPath}:${lineNum + 1} - Modal/Dialog overlay (fixed inset-0) is missing accessible 'role="dialog"' attribute.`
          );
        }

        // Enforce 48px field touch target standards on stepper and breadcrumb buttons in field flow
        if (entry.name === "FieldTrackingView.tsx") {
          if (line.includes("Kurangi ") || line.includes("Tambah ")) {
            const surroundingBlock = lines.slice(Math.max(0, lineNum - 3), Math.min(lines.length, lineNum + 4)).join(" ");
            if (!surroundingBlock.includes("min-w-[48px]") && !surroundingBlock.includes("w-12")) {
              violations.push(
                `${fullPath}:${lineNum + 1} - Field stepper action must maintain a minimum 48px touch target (w-12 h-12 or min-w-[48px] min-h-[48px]) per ADR-0008.`
              );
            }
          }
          if (line.includes("onClick={() => setStep(")) {
            const surroundingBlock = lines.slice(Math.max(0, lineNum - 4), Math.min(lines.length, lineNum + 6)).join(" ");
            if (!surroundingBlock.includes("min-h-[48px]")) {
              violations.push(
                `${fullPath}:${lineNum + 1} - Field tracking step tab button must maintain minimum 48px height (min-h-[48px]) per ADR-0008 & AGENTS.md.`
              );
            }
          }
        }
      });

      // Enforce numerical keypad optimization in field telemetry inputs
      if (entry.name === "FieldTrackingView.tsx") {
        if (!content.includes('inputMode="decimal"')) {
          violations.push(
            `${fullPath} - Field telemetry forms must specify inputMode="decimal" to invoke numeric mobile keypads per ADR-0008.`
          );
        }
        if (/(?:beforePhoto|afterPhoto)[^;]*useState[^(]*\(\s*["']https?:\/\//.test(content)) {
          violations.push(
            `${fullPath} - Field evidence upload states (beforePhoto, afterPhoto) must initialize to null instead of fragile external URLs (violates AGENTS.md Rule 4).`
          );
        }
      }

      // Semantic check: Major views in pages/ must contain semantic <section> tag and must NOT declare nested <main>
      if (fullPath.includes(path.join("pages")) && entry.name.endsWith("View.tsx")) {
        if (!content.includes("<section")) {
          violations.push(
            `${fullPath} - View is missing semantic <section> tag (violates AGENTS.md Rule 5)`
          );
        }
        if (content.includes("<main")) {
          violations.push(
            `${fullPath} - Nested <main> tag detected in view. Primary <main> container must reside only in App.tsx (violates AGENTS.md Rule 5).`
          );
        }
      }
    }
  }
}

const violations: string[] = [];

// Mechanical check 1: Pure TypeScript rule (no raw .js/.jsx in root, src, scripts, docs)
function checkPureTypeScript(violations: string[]) {
  const rootDir = process.cwd();
  const checkedDirs = ["src", "scripts", "docs"];
  
  for (const d of checkedDirs) {
    const dirPath = path.join(rootDir, d);
    if (!fs.existsSync(dirPath)) continue;
    const scanDir = (curr: string) => {
      const items = fs.readdirSync(curr, { withFileTypes: true });
      for (const item of items) {
        const full = path.join(curr, item.name);
        if (item.isDirectory()) {
          scanDir(full);
        } else if (/\.(js|jsx|mjs|cjs)$/.test(item.name)) {
          violations.push(
            `${full} - Found raw JavaScript file. All code and scripts must be TypeScript (.ts / .tsx).`
          );
        }
      }
    };
    scanDir(dirPath);
  }

  // Also check root directory for loose .js files (e.g. tailwind.config.js, postcss.config.js)
  const rootItems = fs.readdirSync(rootDir, { withFileTypes: true });
  for (const item of rootItems) {
    if (!item.isDirectory() && /\.(js|jsx|mjs|cjs)$/.test(item.name)) {
      violations.push(
        `${path.join(rootDir, item.name)} - Found raw JavaScript file in repository root. All config files must be TypeScript.`
      );
    }
  }
}

// Mechanical check 2: GitHub Linguist hygiene (.gitattributes must mark agent skills & vendored assets)
function checkLinguistHygiene(violations: string[]) {
  const gitattributesPath = path.join(process.cwd(), ".gitattributes");
  if (!fs.existsSync(gitattributesPath)) {
    violations.push(".gitattributes is missing. Must exist to protect GitHub language statistics.");
    return;
  }
  const content = fs.readFileSync(gitattributesPath, "utf-8");
  if (!content.includes(".agents/** linguist-vendored")) {
    violations.push(".gitattributes must include '.agents/** linguist-vendored' to ignore AI skills from repository language stats.");
  }
}

// Mechanical check 3: Mobile bottom navigation symmetry and uniqueness
function checkMobileNavigationUniqueness(violations: string[]) {
  const appPath = path.resolve(process.cwd(), "src", "client", "App.tsx");
  if (!fs.existsSync(appPath)) return;
  const content = fs.readFileSync(appPath, "utf-8");

  // Check if technician nav block has duplicate triggers
  const techNavMatch = content.match(/userRole === "technician" \? \(([\s\S]*?)\) : \(/);
  if (techNavMatch) {
    const techBlock = techNavMatch[1];
    const scanTriggers = (techBlock.match(/setShowScanModal\(true\)/g) || []).length;
    if (scanTriggers > 1) {
      violations.push(
        `${appPath} - Duplicate scan action trigger in technician mobile bottom bar. Bottom bar must contain unique operational targets per slot.`
      );
    }
  }

  // Check if admin nav block has duplicate triggers
  const adminNavMatch = content.match(/\) : \(([\s\S]*?)\)\s*<\s*\/nav>/);
  if (adminNavMatch) {
    const adminBlock = adminNavMatch[1];
    const scanTriggers = (adminBlock.match(/setShowScanModal\(true\)/g) || []).length;
    if (scanTriggers > 1) {
      violations.push(
        `${appPath} - Duplicate scan action trigger in admin mobile bottom bar. Bottom bar must contain unique operational targets per slot.`
      );
    }
  }
}

// Mechanical check 4: Hono route wildcards must use /* (not /**)
function checkHonoWildcards(serverDir: string, violations: string[]) {
  if (!fs.existsSync(serverDir)) return;
  const files = fs.readdirSync(serverDir, { withFileTypes: true });
  for (const file of files) {
    const full = path.join(serverDir, file.name);
    if (file.isDirectory()) {
      checkHonoWildcards(full, violations);
    } else if (file.name.endsWith(".ts")) {
      const content = fs.readFileSync(full, "utf-8");
      if (/["'`]\/[^"'`]*\/\*\*["'`]/.test(content)) {
        violations.push(
          `${full} - Invalid Hono double-asterisk wildcard (/**). Use single-asterisk (/*) so routes do not fall through.`
        );
      }
    }
  }
}

// Mechanical check 5: architecture seam discipline (docs/agents/architecture.md).
// Deterministic patterns only — judgement stays in review, not here.
const SEAM_TESTS = [
  "src/client/lib/routing.test.ts",
  "src/client/lib/api.test.ts",
  "src/server/services/orderExecution.test.ts",
  "src/server/services/serviceWorksheet.test.ts",
  "src/server/services/reminders.test.ts",
];
function walkTs(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walkTs(f, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !e.name.endsWith(".test.ts")) out.push(f);
  }
  return out;
}
function checkSeamDiscipline(clientDir: string, serverDir: string, violations: string[]) {
  for (const f of walkTs(clientDir)) {
    const content = fs.readFileSync(f, "utf-8");
    // The only fetch in src/client lives in lib/api.ts.
    if (!f.endsWith(path.join("lib", "api.ts")) && /\bfetch\(/.test(content)) {
      violations.push(`${f} - Raw fetch() outside lib/api.ts. Use the adapter in src/client/lib/api.ts (domain operation if one exists).`);
    }
    // No pasted mega-imports from the adapter.
    const m = content.match(/import\s*\{([^}]*)\}\s*from\s*["'][^"']*lib\/api["']/);
    if (m && m[1].split(",").filter((s) => s.trim()).length > 7) {
      violations.push(`${f} - Adapter import has >7 symbols. Import only the symbols this file uses.`);
    }
  }
  for (const f of walkTs(path.join(serverDir, "routes"))) {
    const content = fs.readFileSync(f, "utf-8");
    // Status vocabulary lives in services/orderExecution.ts.
    if (/"(SCHEDULED|DISPATCHED|CHECKED_IN|IN_PROGRESS|COMPLETED|CANCELLED)"/.test(content)) {
      violations.push(`${f} - ServiceOrder status string literal in a router. Use SERVICE_ORDER_STATUS from services/orderExecution.`);
    }
    // Typed worksheet payloads: no `as any` on data.
    if (/data:\s*[^,\n]*as\s+any\b/.test(content)) {
      violations.push(`${f} - 'data: ... as any' bypasses typed worksheet payloads. Use WorksheetDataFor<T> from services/serviceWorksheet.`);
    }
  }
  for (const t of SEAM_TESTS) {
    if (!fs.existsSync(path.resolve(process.cwd(), t))) {
      violations.push(`${t} - Missing seam test file. Every seam module ships a bun:test file (docs/agents/architecture.md).`);
    }
  }
}

checkPureTypeScript(violations);
checkLinguistHygiene(violations);
checkMobileNavigationUniqueness(violations);
checkHonoWildcards(path.resolve(process.cwd(), "src", "server"), violations);
checkFrontendIntegrity(path.resolve(process.cwd(), "src", "client"), violations);
checkServerSecurity(path.resolve(process.cwd(), "src", "server"), violations);
checkSeamDiscipline(path.resolve(process.cwd(), "src", "client"), path.resolve(process.cwd(), "src", "server"), violations);

if (violations.length > 0) {
  console.error("❌ Guardrail Check failed:\n");
  violations.forEach((v) => console.error(`  • ${v}`));
  console.error("\nPlease follow the Clean B2B Standard & Security Guidelines documented in AGENTS.md.\n");
  process.exit(1);
} else {
  console.log("✅ Frontend UI standards, Server RBAC, Pure TypeScript & Linguist hygiene verified clean.");
}
