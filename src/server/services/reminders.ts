import { eq, lte } from "drizzle-orm";
import * as schema from "../db/schema";
import type { ResilientWhatsAppService } from "./whatsapp";
import type { SendWhatsAppParams } from "./whatsapp";

export interface DueACUnitRow {
  unit: typeof schema.acUnits.$inferSelect;
  customer: typeof schema.customers.$inferSelect;
  location: typeof schema.locations.$inferSelect;
}

export function dueCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
}

// Exact previous cron logic: nextServiceDueDate <= now + 7d (past-due included).
export async function selectDueACUnits(db: any, now: Date = new Date()): Promise<DueACUnitRow[]> {
  return db
    .select({ unit: schema.acUnits, customer: schema.customers, location: schema.locations })
    .from(schema.acUnits)
    .innerJoin(schema.customers, eq(schema.acUnits.customerId, schema.customers.id))
    .innerJoin(schema.locations, eq(schema.acUnits.locationId, schema.locations.id))
    .where(lte(schema.acUnits.nextServiceDueDate, dueCutoff(now)))
    .all();
}

export async function getACUnitForReminder(db: any, unitId: string): Promise<DueACUnitRow | null> {
  const [row] = await db
    .select({ unit: schema.acUnits, customer: schema.customers, location: schema.locations })
    .from(schema.acUnits)
    .innerJoin(schema.customers, eq(schema.acUnits.customerId, schema.customers.id))
    .innerJoin(schema.locations, eq(schema.acUnits.locationId, schema.locations.id))
    .where(eq(schema.acUnits.id, unitId))
    .all();
  return row ?? null;
}

export function buildRoutineReminderParams(row: DueACUnitRow): SendWhatsAppParams {
  const dueDateStr = row.unit.nextServiceDueDate
    ? new Date(row.unit.nextServiceDueDate).toLocaleDateString("id-ID")
    : "segera";
  return {
    toPhone: row.customer.picPhone ?? "",
    customerName: row.customer.name,
    messageType: "routine_reminder",
    params: {
      unitCount: 1,
      locationName: row.location.name,
      dueDate: dueDateStr,
      portalLink: `https://crm-ac.tech1solusi.workers.dev/ac/${row.unit.assetTag}`,
    },
  };
}

export interface DispatchReminderResult {
  success: boolean;
  provider: string;
  error?: string;
  logId: string;
}

export async function dispatchReminder(
  db: any,
  waService: ResilientWhatsAppService,
  row: DueACUnitRow,
  opts: { logIdStyle?: "cron" | "manual" } = {}
): Promise<DispatchReminderResult> {
  const result = await waService.dispatch(buildRoutineReminderParams(row));
  const logId =
    opts.logIdStyle === "manual"
      ? `walog_${Date.now()}`
      : `walog_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  await db.insert(schema.whatsappLogs).values({
    id: logId,
    customerId: row.customer.id,
    recipientPhone: row.customer.picPhone,
    messageType: "routine_reminder",
    provider: result.provider as any,
    status: result.success ? "SENT" : "FAILED",
    errorMessage: result.error || null,
    createdAt: new Date(),
  });
  return { success: result.success, provider: result.provider, error: result.error, logId };
}

// Cron path: per-unit failures logged, never swallowed silently.
export async function dispatchDueReminders(
  db: any,
  waService: ResilientWhatsAppService,
  now: Date = new Date()
): Promise<{ attempted: number; sent: number; failed: number }> {
  const upcomingUnits = await selectDueACUnits(db, now);
  let sent = 0;
  let failed = 0;
  for (const item of upcomingUnits) {
    if (!item.customer.picPhone) continue;
    try {
      const r = await dispatchReminder(db, waService, item);
      if (r.success) sent++;
      else failed++;
    } catch (err: any) {
      failed++;
      console.error("Failed to dispatch automated WhatsApp reminder:", err);
    }
  }
  return { attempted: sent + failed, sent, failed };
}

export function providerLabel(provider: string): string {
  return provider === "meta" ? "Meta Cloud API" : "Fonnte (Fallback)";
}
