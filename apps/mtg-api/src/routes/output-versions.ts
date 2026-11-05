/**
 * Output versions API routes (Spec §24.5)
 *
 * GET  /v1/outputs/:id             — get an output version
 * POST /v1/output-versions/:id/promote — designate as production/default
 *
 * Immutable output versions: never overwritten, rollback via pointer change.
 */

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { getMtgDb } from "@repo/mtg-db";
import type { AppVariables } from "../types";

export const outputVersionsRouter = new Hono<{ Variables: AppVariables }>();
const db = () => getMtgDb();

// GET /v1/outputs/:id
outputVersionsRouter.get("/:id", async (c) => {
  const { id } = c.req.param();
  const version = await db().outputVersion.findUnique({ where: { id } });
  if (!version)
    return c.json({ code: "NOT_FOUND", message: `Output version ${id} not found` }, 404);
  return c.json(version);
});

// GET /v1/outputs — list output versions
outputVersionsRouter.get("/", async (c) => {
  const page = parseInt(c.req.query("page") ?? "1", 10);
  const pageSize = Math.min(parseInt(c.req.query("page_size") ?? "20", 10), 100);
  const skip = (page - 1) * pageSize;

  const [versions, total] = await Promise.all([
    db().outputVersion.findMany({
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    db().outputVersion.count(),
  ]);

  return c.json({ items: versions, total, page, page_size: pageSize, has_next: skip + pageSize < total });
});

// POST /v1/output-versions/:id/promote — designate as production
outputVersionsRouter.post(
  "/:id/promote",
  zValidator("json", z.object({ note: z.string().optional() })),
  async (c) => {
    const { id } = c.req.param();
    const clientId = c.get("clientId");

    const version = await db().outputVersion.findUnique({ where: { id } });
    if (!version)
      return c.json({ code: "NOT_FOUND", message: "Output version not found" }, 404);

    // Demote current production
    await db().outputVersion.updateMany({
      where: { isProduction: true },
      data: { isProduction: false },
    });

    // Promote this version
    const promoted = await db().outputVersion.update({
      where: { id },
      data: { isProduction: true, promotedAt: new Date(), promotedById: clientId },
    });

    return c.json(promoted);
  }
);
