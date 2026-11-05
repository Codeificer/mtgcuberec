import { Hono } from "hono";
import { getMtgDb } from "@repo/mtg-db";
import type { AppVariables } from "../types";

export const setsRouter = new Hono<{ Variables: AppVariables }>();
const db = () => getMtgDb();

// GET /v1/sets/:setCode
setsRouter.get("/:setCode", async (c) => {
  const { setCode } = c.req.param();

  const printings = await db().cardPrinting.findMany({
    where: { setCode: setCode.toUpperCase() },
    select: { scryfallId: true, releasedAt: true, setName: true },
    take: 1,
  });

  if (!printings.length) {
    return c.json({ code: "NOT_FOUND", message: `Set ${setCode} not found` }, 404);
  }

  const cardCount = await db().cardPrinting.count({
    where: { setCode: setCode.toUpperCase() },
  });

  const sync = await db().scryfallSync.findFirst({
    where: { status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
  });

  return c.json({
    set_code: setCode.toUpperCase(),
    set_name: printings[0].setName,
    released_at: printings[0].releasedAt.toISOString(),
    card_count: cardCount,
    ingested: true,
    ingested_at: sync?.completedAt?.toISOString() ?? null,
  });
});

// GET /v1/sets/:setCode/analysis
setsRouter.get("/:setCode/analysis", async (c) => {
  const { setCode } = c.req.param();

  const printings = await db().cardPrinting.findMany({
    where: { setCode: setCode.toUpperCase() },
    include: {
      card: {
        select: { colors: true, manaValue: true },
      },
    },
  });

  if (!printings.length) {
    return c.json({ code: "NOT_FOUND", message: `Set ${setCode} not found` }, 404);
  }

  // Aggregate stats
  const colorDist: Record<string, number> = {};
  let totalMv = 0;
  for (const p of printings) {
    totalMv += p.card.manaValue;
    for (const c of p.card.colors) {
      colorDist[c] = (colorDist[c] ?? 0) + 1;
    }
  }

  return c.json({
    set_code: setCode.toUpperCase(),
    stats: {
      card_count: printings.length,
      average_mana_value: printings.length > 0 ? totalMv / printings.length : 0,
      color_distribution: colorDist,
    },
  });
});
