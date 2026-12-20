import { Hono } from "hono";
import { eq, desc } from "drizzle-orm";
import * as schema from "../db/schema";
import { z } from "zod";
import { requireRole } from "../middleware/auth";
import { createConfiguredWhatsAppService } from "../services/config";
import { dispatchReminder, getACUnitForReminder, providerLabel } from "../services/reminders";
import { SERVICE_ORDER_STATUS, canTransition, isServiceOrderStatus, statusUpdateValues } from "../services/orderExecution";

export const ordersRouter = new Hono<{
  Bindings: {
    DB: D1Database;
    META_WA_TOKEN?: string;
    META_PHONE_NUMBER_ID?: string;
    FONNTE_TOKEN?: string;
  };
  Variables: { db: any; user: any };
}>();

// Only admin can create new scheduled service orders
ordersRouter.post("/orders", requireRole(["admin"]));

const createOrderSchema = z.object({
  customerId: z.string(),
  locationId: z.string(),
  technicianId: z.string().optional(),
  scheduledDate: z.string(), // ISO string
  acUnitIds: z.array(z.string()).min(1),
});

// List all service orders
ordersRouter.get("/orders", async (c) => {
  const db = c.get("db");
  const list = await db
    .select({
      order: schema.serviceOrders,
      customer: schema.customers,
      location: schema.locations,
      technician: schema.users,
    })
    .from(schema.serviceOrders)
    .leftJoin(schema.customers, eq(schema.serviceOrders.customerId, schema.customers.id))
    .leftJoin(schema.locations, eq(schema.serviceOrders.locationId, schema.locations.id))
    .leftJoin(schema.users, eq(schema.serviceOrders.technicianId, schema.users.id))
    .orderBy(desc(schema.serviceOrders.scheduledDate))
    .all();

  return c.json(list);
});

// Get service items for an order (with AC Unit metadata)
ordersRouter.get("/orders/:id/items", async (c) => {
  const db = c.get("db");
  const orderId = c.req.param("id");

  const items = await db
    .select({
      serviceItem: schema.serviceItems,
      acUnit: schema.acUnits,
    })
    .from(schema.serviceItems)
    .leftJoin(schema.acUnits, eq(schema.serviceItems.acUnitId, schema.acUnits.id))
    .where(eq(schema.serviceItems.serviceOrderId, orderId))
    .all();

  return c.json(items);
});

// Create new scheduled service order with target AC units
ordersRouter.post("/orders", async (c) => {
  const db = c.get("db");
  const body = await c.req.json();
  const parsed = createOrderSchema.parse(body);

  const orderId = `so_${Date.now()}`;
  const orderNumber = `SO-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, "0")}-${Math.floor(100 + Math.random() * 900)}`;
  const now = new Date();

  // 1. Create ServiceOrder
  await db.insert(schema.serviceOrders).values({
    id: orderId,
    orderNumber,
    customerId: parsed.customerId,
    locationId: parsed.locationId,
    technicianId: parsed.technicianId || null,
    scheduledDate: new Date(parsed.scheduledDate),
    status: parsed.technicianId ? SERVICE_ORDER_STATUS.DISPATCHED : SERVICE_ORDER_STATUS.SCHEDULED,
    createdAt: now,
  });

  // 2. Insert items for each selected ACUnit
  for (const acUnitId of parsed.acUnitIds) {
    await db.insert(schema.serviceItems).values({
      id: `item_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      serviceOrderId: orderId,
      acUnitId,
      actionType: "routine_wash",
      status: "PENDING",
      createdAt: now,
    });
  }

  return c.json({ id: orderId, orderNumber, status: SERVICE_ORDER_STATUS.SCHEDULED }, 201);
});

// Update order status (Dispatch, Check-in, Completed) - Dispatching is admin-only
ordersRouter.patch("/orders/:id/status", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = c.req.param("id");
  const { status, technicianId } = await c.req.json();

  // If assigning or dispatching, must be admin
  if (technicianId || status === SERVICE_ORDER_STATUS.DISPATCHED) {
    if (!user || user.role !== "admin") {
      return c.json({ error: "Forbidden: Only admin can dispatch technicians" }, 403);
    }
  }

  if (!isServiceOrderStatus(status)) {
    return c.json({ error: `Invalid ServiceOrder status: ${status}` }, 400);
  }
  const current = await db.select({ status: schema.serviceOrders.status }).from(schema.serviceOrders).where(eq(schema.serviceOrders.id, id)).get();
  if (current && !canTransition(current.status, status)) {
    return c.json({ error: `Invalid ServiceOrder transition: ${current.status} -> ${status}` }, 409);
  }
  const updateValues: any = statusUpdateValues(status);
  if (technicianId) updateValues.technicianId = technicianId;

  await db.update(schema.serviceOrders).set(updateValues).where(eq(schema.serviceOrders.id, id));
  return c.json({ success: true, status, technicianId });
});

// WhatsApp Reminders list (Admin only)
ordersRouter.get("/reminders", requireRole(["admin"]), async (c) => {
  const db = c.get("db");

  const list = await db
    .select({
      unit: schema.acUnits,
      customer: schema.customers,
      location: schema.locations,
    })
    .from(schema.acUnits)
    .innerJoin(schema.customers, eq(schema.acUnits.customerId, schema.customers.id))
    .innerJoin(schema.locations, eq(schema.acUnits.locationId, schema.locations.id))
    .all();

  const logs = await db.select().from(schema.whatsappLogs).all();

  const results = list.map((item: any) => {
    const customerLogs = logs.filter((logEntry: any) => logEntry.customerId === item.customer.id);
    const lastLog = customerLogs.length > 0 ? customerLogs[customerLogs.length - 1] : null;

    const dueDate = item.unit.nextServiceDueDate ? new Date(item.unit.nextServiceDueDate) : new Date();
    const diffDays = Math.ceil((dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));

    return {
      id: `rem_${item.unit.id}`,
      customerName: item.customer.name,
      picName: item.customer.picName,
      picPhone: item.customer.picPhone,
      locationName: item.location.name,
      unitCount: 1,
      intervalMonths: item.unit.serviceIntervalMonths || 3,
      nextDueDate: dueDate.toISOString().split("T")[0],
      daysRemaining: diffDays,
      lastSentStatus: lastLog ? lastLog.status : "PENDING",
      providerUsed: lastLog ? (lastLog.provider === "meta" ? "Meta Cloud API" : "Fonnte (Fallback)") : "Meta Cloud API",
    };
  });

  return c.json(results);
});

// Manual WhatsApp Reminder trigger
ordersRouter.post("/reminders/:id/send", requireRole(["admin"]), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const unitId = id.replace("rem_", "");

  const row = await getACUnitForReminder(db, unitId);

  if (!row || !row.customer.picPhone) {
    return c.json({ error: "Customer or phone number not found" }, 404);
  }

  const waService = await createConfiguredWhatsAppService(db, c.env);
  const result = await dispatchReminder(db, waService, row, { logIdStyle: "manual" });
  const logId = result.logId;

  if (!result.success) {
    return c.json({
      success: false,
      logId,
      provider: providerLabel(result.provider),
      status: "FAILED",
      error: result.error || "Gagal mengirim pesan WhatsApp. Pastikan token Meta atau Fonnte aktif.",
    }, 502);
  }

  return c.json({
    success: true,
    logId,
    provider: providerLabel(result.provider),
    status: "SENT",
  });
});
