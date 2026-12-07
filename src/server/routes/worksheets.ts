import { Hono } from "hono";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import * as schema from "../db/schema";
import { requireRole } from "../middleware/auth";
import {
  countCompletedWorksheetItems,
  type WorksheetType,
} from "../../shared/worksheets";

export const worksheetsRouter = new Hono<{
  Bindings: {
    DB: D1Database;
  };
  Variables: {
    db: any;
    user: typeof schema.users.$inferSelect | null;
  };
}>();

worksheetsRouter.use("*", requireRole(["admin", "technician"]));

const upsertWorksheetSchema = z.object({
  data: z.record(z.string(), z.union([z.boolean(), z.string()])),
});

const worksheetTypeSchema = z.enum(["ac_split_scope", "log_sheet_1phase"]);

// List all worksheets for a ServiceOrder (optionally filtered by acUnitId)
worksheetsRouter.get("/orders/:orderId/worksheets", async (c) => {
  const db = c.get("db");
  const orderId = c.req.param("orderId");
  const acUnitId = c.req.query("acUnitId");

  const conditions = [eq(schema.serviceWorksheets.serviceOrderId, orderId)];
  if (acUnitId) {
    conditions.push(eq(schema.serviceWorksheets.acUnitId, acUnitId));
  }

  const rows = await db
    .select()
    .from(schema.serviceWorksheets)
    .where(and(...conditions))
    .all();

  return c.json(
    rows.map((row: typeof schema.serviceWorksheets.$inferSelect) => ({
      ...row,
      data: JSON.parse(row.dataJson) as Record<string, boolean | string>,
    }))
  );
});

// Get a specific worksheet for a ServiceOrder + ACUnit + worksheetType
worksheetsRouter.get(
  "/orders/:orderId/ac-units/:acUnitId/worksheets/:worksheetType",
  async (c) => {
    const db = c.get("db");
    const orderId = c.req.param("orderId");
    const acUnitId = c.req.param("acUnitId");
    const worksheetType = worksheetTypeSchema.parse(c.req.param("worksheetType"));

    const existing = await db
      .select()
      .from(schema.serviceWorksheets)
      .where(
        and(
          eq(schema.serviceWorksheets.serviceOrderId, orderId),
          eq(schema.serviceWorksheets.acUnitId, acUnitId),
          eq(schema.serviceWorksheets.worksheetType, worksheetType)
        )
      )
      .get();

    if (!existing) {
      return c.json({ worksheet: null });
    }

    return c.json({
      worksheet: {
        ...existing,
        data: JSON.parse(existing.dataJson) as Record<string, boolean | string>,
      },
    });
  }
);

// Upsert a modular worksheet for a ServiceOrder + ACUnit + worksheetType
worksheetsRouter.put(
  "/orders/:orderId/ac-units/:acUnitId/worksheets/:worksheetType",
  async (c) => {
    const db = c.get("db");
    const user = c.get("user");
    const orderId = c.req.param("orderId");
    const acUnitId = c.req.param("acUnitId");
    const worksheetType = worksheetTypeSchema.parse(
      c.req.param("worksheetType")
    ) as WorksheetType;

    const body = await c.req.json();
    const parsed = upsertWorksheetSchema.parse(body);

    const { completedCount, totalCount } = countCompletedWorksheetItems(
      worksheetType,
      parsed.data
    );
    const now = new Date();
    const dataJson = JSON.stringify(parsed.data);

    const existing = await db
      .select()
      .from(schema.serviceWorksheets)
      .where(
        and(
          eq(schema.serviceWorksheets.serviceOrderId, orderId),
          eq(schema.serviceWorksheets.acUnitId, acUnitId),
          eq(schema.serviceWorksheets.worksheetType, worksheetType)
        )
      )
      .get();

    if (existing) {
      await db
        .update(schema.serviceWorksheets)
        .set({
          dataJson,
          completedCount,
          totalCount,
          updatedBy: user?.id ?? null,
          updatedAt: now,
        })
        .where(eq(schema.serviceWorksheets.id, existing.id));

      return c.json({
        success: true,
        worksheet: {
          ...existing,
          dataJson,
          data: parsed.data,
          completedCount,
          totalCount,
          updatedBy: user?.id ?? null,
          updatedAt: now,
        },
      });
    }

    const id = `ws_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const record = {
      id,
      serviceOrderId: orderId,
      acUnitId,
      worksheetType,
      dataJson,
      completedCount,
      totalCount,
      updatedBy: user?.id ?? null,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(schema.serviceWorksheets).values(record);

    return c.json({
      success: true,
      worksheet: {
        ...record,
        data: parsed.data,
      },
    });
  }
);
