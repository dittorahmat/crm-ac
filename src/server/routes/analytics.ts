import { Hono } from "hono";
import { eq } from "drizzle-orm";
import * as schema from "../db/schema";
import { requireRole } from "../middleware/auth";
import { SERVICE_ORDER_STATUS } from "../services/orderExecution";

export const analyticsRouter = new Hono<{
  Bindings: { DB: D1Database };
  Variables: { db: any; user: any };
}>();

// Analytics aggregate overview for Command Center (Admin only)
analyticsRouter.get("/analytics", requireRole(["admin"]), async (c) => {
  const db = c.get("db");

  const [units, orders, invoices, techs, serviceItemsList] = await Promise.all([
    db.select().from(schema.acUnits).all(),
    db.select().from(schema.serviceOrders).all(),
    db.select().from(schema.invoices).all(),
    db.select().from(schema.users).where(eq(schema.users.role, "technician")).all(),
    db.select().from(schema.serviceItems).all(),
  ]);

  const activeUnits = units.filter((unitItem: any) => unitItem.status === "active").length;
  const completedOrders = orders.filter((orderItem: any) => orderItem.status === SERVICE_ORDER_STATUS.COMPLETED).length;
  const dispatchedOrders = orders.filter((orderItem: any) => orderItem.status === SERVICE_ORDER_STATUS.DISPATCHED || orderItem.status === SERVICE_ORDER_STATUS.IN_PROGRESS).length;
  const totalRevenue = invoices.reduce((acc: number, invoiceItem: any) => acc + (invoiceItem.totalAmount || 0), 0);

  // Real operational metrics per technician from D1 completed orders.
  // No pseudo fallbacks: rating 0, duration "0 Menit", on-time computed when no data.
  const technicianMetrics = techs.map((tech: any) => {
    const techOrders = orders.filter((o: any) => o.technicianId === tech.id);
    const completedTechOrders = techOrders.filter((o: any) => o.status === SERVICE_ORDER_STATUS.COMPLETED);
    const techOrderIds = new Set(techOrders.map((o: any) => o.id));

    const servicedItems = serviceItemsList.filter(
      (item: any) => techOrderIds.has(item.serviceOrderId) && item.status === "DONE"
    );
    const unitsServiced = servicedItems.length > 0 ? servicedItems.length : completedTechOrders.length;

    const ratedOrders = completedTechOrders.filter((o: any) => typeof o.rating === "number" && o.rating > 0);
    const avgRating = ratedOrders.length > 0
      ? Number((ratedOrders.reduce((sum: number, o: any) => sum + o.rating, 0) / ratedOrders.length).toFixed(1))
      : 0;

    let totalMinutes = 0;
    let durationCount = 0;
    let onTimeCount = 0;
    for (const o of completedTechOrders) {
      if (o.checkInAt && o.completedAt) {
        const diffMs = new Date(o.completedAt).getTime() - new Date(o.checkInAt).getTime();
        const mins = Math.round(diffMs / 60000);
        if (mins > 0 && mins < 600) {
          totalMinutes += mins;
          durationCount++;
        }
      }
      if (o.completedAt && o.scheduledDate) {
        // On time if completed by end of scheduled date (UTC day boundary of scheduledDate).
        const endOfDay = new Date(o.scheduledDate);
        endOfDay.setUTCHours(23, 59, 59, 999);
        if (new Date(o.completedAt).getTime() <= endOfDay.getTime()) onTimeCount++;
      }
    }
    const avgDuration = durationCount > 0 ? `${Math.round(totalMinutes / durationCount)} Menit` : "0 Menit";
    const onTimeRate = completedTechOrders.length > 0
      ? `${Math.round((onTimeCount / completedTechOrders.length) * 100)}%`
      : "0%";

    return {
      id: tech.id,
      name: tech.name,
      email: tech.email,
      phone: tech.phone,
      unitsServiced,
      rating: avgRating,
      avgDuration,
      onTimeRate,
    };
  });

  return c.json({
    totalUnits: units.length,
    activeUnits,
    completedOrders,
    dispatchedOrders,
    totalRevenue,
    invoiceCount: invoices.length,
    technicians: technicianMetrics,
  });
});
