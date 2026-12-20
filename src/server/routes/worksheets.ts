import { Hono } from "hono";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import * as schema from "../db/schema";
import { requireRole } from "../middleware/auth";
import { upsertServiceWorksheet, getServiceWorksheet, type WorksheetDataFor } from "../services/serviceWorksheet";
import type { WorksheetType } from "../../shared/worksheets";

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

    const existing = await getServiceWorksheet(db, orderId, acUnitId, worksheetType);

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

    const { worksheet } = await upsertServiceWorksheet(db, {
      serviceOrderId: orderId,
      acUnitId,
      worksheetType,
      data: parsed.data as WorksheetDataFor<typeof worksheetType>,
      updatedBy: user?.id ?? null,
    });
    return c.json({ success: true, worksheet });
  }
);
