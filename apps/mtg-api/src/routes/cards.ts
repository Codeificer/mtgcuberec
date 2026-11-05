import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { getMtgDb } from "@repo/mtg-db";
import { isTokenTypeLine } from "@repo/mtg-domain";
import type { AppVariables } from "../types";

export const cardsRouter = new Hono<{ Variables: AppVariables }>();

const db = () => getMtgDb();

function parseList(value?: string): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean);
    }
  } catch {
    // Preserve compatibility with simple comma-separated query parameters.
  }
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function parseOptionalNumber(value?: string): number | undefined {
  if (value === undefined || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// GET /v1/cards?q=&limit= — card name search, or catalog filtering with advanced=true
cardsRouter.get(
  "/",
  zValidator("query", z.object({
    q: z.string().optional(),
    limit: z.string().optional(),
    advanced: z.string().optional(),
    colors: z.string().optional(),
    exactColors: z.string().optional(),
    supertypes: z.string().optional(),
    types: z.string().optional(),
    subtypes: z.string().optional(),
    rarities: z.string().optional(),
    sets: z.string().optional(),
    cmcMin: z.string().optional(),
    cmcMax: z.string().optional(),
    powerMin: z.string().optional(),
    powerMax: z.string().optional(),
    toughnessMin: z.string().optional(),
    toughnessMax: z.string().optional(),
    oracleText: z.string().optional(),
    formats: z.string().optional(),
    oracleTags: z.string().optional(),
    artTags: z.string().optional(),
    keywords: z.string().optional(),
  })),
  async (c) => {
    const query = c.req.valid("query");
    const { q, limit } = query;
    const take = Math.min(parseInt(limit ?? "30", 10), 100);
    const advanced = query.advanced === "true";

    if (!advanced && (!q || q.trim().length < 2)) {
      return c.json({ cards: [] });
    }

    const colors = parseList(query.colors);
    const supertypes = parseList(query.supertypes);
    const types = parseList(query.types);
    const subtypes = parseList(query.subtypes);
    const rarities = parseList(query.rarities);
    const sets = parseList(query.sets).map((set) => {
      const match = set.match(/\(([^)]+)\)$/);
      return (match?.[1] ?? set).toLowerCase();
    });
    const formats = parseList(query.formats);
    const oracleTags = parseList(query.oracleTags);
    const artTags = parseList(query.artTags);
    const keywords = parseList(query.keywords);
    const cmcMin = parseOptionalNumber(query.cmcMin);
    const cmcMax = parseOptionalNumber(query.cmcMax);
    const powerMin = parseOptionalNumber(query.powerMin);
    const powerMax = parseOptionalNumber(query.powerMax);
    const toughnessMin = parseOptionalNumber(query.toughnessMin);
    const toughnessMax = parseOptionalNumber(query.toughnessMax);
    const hasAdvancedFilter = [
      colors, supertypes, types, subtypes, rarities, sets, formats,
      oracleTags, artTags, keywords,
    ].some((values) => values.length > 0) ||
      cmcMin !== undefined || cmcMax !== undefined ||
      powerMin !== undefined || powerMax !== undefined ||
      toughnessMin !== undefined || toughnessMax !== undefined ||
      Boolean(query.oracleText?.trim());

    if (advanced && (!q || q.trim().length < 2) && !hasAdvancedFilter) {
      return c.json({ cards: [], total: 0 });
    }

    const and: any[] = [];
    if (q?.trim()) {
      const search = q.trim();
      and.push(advanced
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { typeLine: { contains: search, mode: "insensitive" } },
              { oracleText: { contains: search, mode: "insensitive" } },
            ],
          }
        : { name: { contains: search, mode: "insensitive" } });
    }
    if (colors.length > 0) {
      if (colors.includes("C")) {
        and.push({ colors: { equals: [] } });
      } else if (query.exactColors === "true") {
        const colorOrder = ["W", "U", "B", "R", "G"];
        and.push({ colors: { equals: [...colors].sort((a, b) => colorOrder.indexOf(a) - colorOrder.indexOf(b)) } });
      } else {
        and.push({ colors: { hasEvery: colors } });
      }
    }
    if (supertypes.length > 0) {
      and.push({ OR: supertypes.map((value) => ({ typeLine: { contains: value, mode: "insensitive" } })) });
    }
    if (types.length > 0) {
      and.push({ OR: types.map((value) => ({ typeLine: { contains: value, mode: "insensitive" } })) });
    }
    for (const subtype of subtypes) {
      and.push({ typeLine: { contains: subtype, mode: "insensitive" } });
    }
    if (rarities.length > 0) and.push({ printings: { some: { rarity: { in: rarities } } } });
    if (sets.length > 0) and.push({ printings: { some: { setCode: { in: sets } } } });
    if (cmcMin !== undefined || cmcMax !== undefined) {
      and.push({ manaValue: { ...(cmcMin !== undefined ? { gte: cmcMin } : {}), ...(cmcMax !== undefined ? { lte: cmcMax } : {}) } });
    }
    if (query.oracleText?.trim()) {
      and.push({ oracleText: { contains: query.oracleText.trim(), mode: "insensitive" } });
    }
    for (const keyword of keywords) {
      and.push({ keywords: { has: keyword } });
    }
    for (const format of formats) {
      and.push({ legalities: { path: [format], equals: "legal" } });
    }
    for (const tag of [...oracleTags, ...artTags]) {
      and.push({
        themes: {
          some: {
            theme: {
              OR: [
                { slug: { contains: tag, mode: "insensitive" } },
                { label: { contains: tag, mode: "insensitive" } },
              ],
            },
          },
        },
      });
    }

    const where = and.length > 0 ? { AND: and } : undefined;
    const [raw, total] = await Promise.all([
      db().card.findMany({
        where,
        orderBy: { name: "asc" },
        take,
        select: {
          oracleId: true,
          name: true,
          typeLine: true,
          manaCost: true,
          manaValue: true,
          colors: true,
          oracleText: true,
          power: true,
          toughness: true,
          imageUri: true,
          printings: {
            orderBy: { releasedAt: "desc" },
            take: 1,
            select: { setCode: true, collectorNumber: true, rarity: true, imageUri: true },
          },
        },
      }),
      db().card.count({ where }),
    ]);

    const cards = raw.map(({ imageUri, printings, ...card }) => {
      const printing = printings[0];
      const resolvedImage = imageUri ?? printing?.imageUri ?? null;
      return {
        ...card,
        imageUrl: resolvedImage,
        previewImageUrl: resolvedImage,
        set: printing?.setCode ?? null,
        collectorNumber: printing?.collectorNumber ?? null,
        rarity: printing?.rarity ?? null,
      };
    }).filter((card) => {
      const power = Number(card.power);
      const toughness = Number(card.toughness);
      if (powerMin !== undefined && (!Number.isFinite(power) || power < powerMin)) return false;
      if (powerMax !== undefined && (!Number.isFinite(power) || power > powerMax)) return false;
      if (toughnessMin !== undefined && (!Number.isFinite(toughness) || toughness < toughnessMin)) return false;
      if (toughnessMax !== undefined && (!Number.isFinite(toughness) || toughness > toughnessMax)) return false;
      return true;
    });

    const hasNumericStatFilter = powerMin !== undefined || powerMax !== undefined || toughnessMin !== undefined || toughnessMax !== undefined;
    return c.json({ cards, total: hasNumericStatFilter ? cards.length : total });
  }
);

// POST /v1/cards/resolve — resolve a pasted deck list to local Oracle cards
cardsRouter.post(
  "/resolve",
  zValidator(
    "json",
    z.object({
      entries: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(200),
            quantity: z.number().int().min(1).max(99).default(1),
          })
        )
        .min(1)
        .max(500),
    })
  ),
  async (c) => {
    const { entries } = c.req.valid("json");
    const quantitiesByName = new Map<string, { name: string; quantity: number }>();
    for (const entry of entries) {
      const normalizedName = entry.name.toLowerCase();
      const existing = quantitiesByName.get(normalizedName);
      quantitiesByName.set(normalizedName, {
        name: existing?.name ?? entry.name,
        quantity: Math.min(99, (existing?.quantity ?? 0) + entry.quantity),
      });
    }

    const requested = [...quantitiesByName.values()];
    const resolved = await db().card.findMany({
      where: {
        OR: requested.map((entry) => ({
          name: { equals: entry.name, mode: "insensitive" as const },
        })),
      },
      select: {
        oracleId: true,
        name: true,
        typeLine: true,
        imageUri: true,
      },
    });
    const resolvedByName = new Map(
      resolved.map((card) => [card.name.toLowerCase(), card])
    );
    const cards = requested.flatMap((entry) => {
      const card = resolvedByName.get(entry.name.toLowerCase());
      return card
        ? [
            {
              oracleId: card.oracleId,
              name: card.name,
              typeLine: card.typeLine,
              imageUrl: card.imageUri ?? null,
              quantity: entry.quantity,
            },
          ]
        : [];
    });
    const unresolved = requested
      .filter((entry) => !resolvedByName.has(entry.name.toLowerCase()))
      .map((entry) => entry.name);

    return c.json({ cards, unresolved });
  }
);

// GET /v1/cards/filter-options — dynamic values used by the shared card filter UI
cardsRouter.get("/filter-options", async (c) => {
  const [printingRows, typeRows, themes] = await Promise.all([
    db().cardPrinting.findMany({
      select: { setCode: true, setName: true },
      distinct: ["setCode"],
      orderBy: { setCode: "asc" },
    }),
    db().card.findMany({ select: { typeLine: true }, distinct: ["typeLine"] }),
    db().themeDefinition.findMany({ select: { slug: true, label: true }, orderBy: { label: "asc" } }),
  ]);

  const subtypes = new Set<string>();
  for (const row of typeRows) {
    const subtypeText = row.typeLine.split(/\s[—-]\s/)[1];
    if (!subtypeText) continue;
    for (const subtype of subtypeText.split(/\s+/)) {
      if (subtype) subtypes.add(subtype);
    }
  }
  const tags = themes.map((theme) => theme.label || theme.slug);

  return c.json({
    sets: printingRows.map((printing) => ({ code: printing.setCode, name: printing.setName })),
    subtypes: [...subtypes].sort((a, b) => a.localeCompare(b)),
    oracleTags: tags,
    artTags: tags,
  });
});

// GET /v1/cards/:oracleId
cardsRouter.get("/:oracleId", async (c) => {
  const { oracleId } = c.req.param();
  const card = await db().card.findUnique({ where: { oracleId } });
  if (!card) return c.json({ code: "NOT_FOUND", message: `Card ${oracleId} not found` }, 404);
  return c.json(card);
});

// GET /v1/cards/:oracleId/similar
cardsRouter.get("/:oracleId/similar", async (c) => {
  const { oracleId } = c.req.param();
  const limit = parseInt(c.req.query("limit") ?? "20", 10);

  // Return pairs with high functional_similarity; actual ANN done in worker
  const pairs = await db().pairAnalysis.findMany({
    where: {
      OR: [{ cardAOracleId: oracleId }, { cardBOracleId: oracleId }],
      functionalSimilarity: { gte: 60 },
    },
    orderBy: { functionalSimilarity: "desc" },
    take: limit,
  });

  const relatedIds = pairs.map((p: { cardAOracleId: string; cardBOracleId: string }) =>
    p.cardAOracleId === oracleId ? p.cardBOracleId : p.cardAOracleId
  );

  const cards = await db().card.findMany({
    where: { oracleId: { in: relatedIds } },
  });

  return c.json(cards);
});

// GET /v1/cards/:oracleId/replacements
const replacementsQuerySchema = z.object({
  same_color_only: z.enum(["true", "false"]).optional(),
  allow_color_change: z.enum(["true", "false"]).optional(),
  target_colors: z.string().optional(),
  excluded_colors: z.string().optional(),
  budget_ceiling: z.string().optional(),
  theme_tags: z.string().optional(),
  page: z.string().optional(),
  page_size: z.string().optional(),
});

cardsRouter.get(
  "/:oracleId/replacements",
  zValidator("query", replacementsQuerySchema),
  async (c) => {
    const { oracleId } = c.req.param();
    const q = c.req.valid("query");

    const sourceCard = await db().card.findUnique({
      where: { oracleId },
      select: { typeLine: true },
    });
    if (!sourceCard) {
      return c.json({ code: "NOT_FOUND", message: `Card ${oracleId} not found` }, 404);
    }

    const page = parseInt(q.page ?? "1", 10);
    const pageSize = Math.min(parseInt(q.page_size ?? "20", 10), 100);
    const skip = (page - 1) * pageSize;

    // §24.2: target_colors/excluded_colors are hard filters requiring a post-DB pass
    const targetColors = q.target_colors?.split(",").filter(Boolean) ?? [];
    const excludedColors = q.excluded_colors?.split(",").filter(Boolean) ?? [];
    const needsColorFilter = targetColors.length > 0 || excludedColors.length > 0;

    const where: Record<string, unknown> = { sourceOracleId: oracleId };
    if (!isTokenTypeLine(sourceCard.typeLine)) {
      where["candidate"] = {
        typeLine: {
          not: { contains: "Token", mode: "insensitive" },
        },
      };
    }

    // same_color_only and budget are DB-level hard filters
    if (q.same_color_only === "true") {
      where["colorRelationship"] = "IDENTICAL";
    }
    if (q.budget_ceiling) {
      where["priceDelta"] = { lte: parseFloat(q.budget_ceiling) };
    }

    // Over-fetch if color post-filter needed, otherwise standard pagination
    const fetchLimit = needsColorFilter ? pageSize * 5 : pageSize;
    const fetchSkip = needsColorFilter ? 0 : skip;

    const rawEdges = await db().replacementEdge.findMany({
      where,
      orderBy: { replacementScore: "desc" },
      skip: fetchSkip,
      take: fetchLimit,
      include: {
        candidate: {
          select: {
            name: true,
            colors: true,
            colorIdentity: true,
            manaValue: true,
            imageUri: true,
            printings: {
              select: { imageUri: true },
              where: { imageUri: { not: null } },
              orderBy: { releasedAt: "desc" },
              take: 1,
            },
          },
        },
      },
    });

    // §24.2: apply hard color filters post-DB
    let filtered = rawEdges;
    if (targetColors.length > 0) {
      filtered = filtered.filter((e) =>
        targetColors.every((tc) => e.candidate.colors.includes(tc))
      );
    }
    if (excludedColors.length > 0) {
      filtered = filtered.filter((e) =>
        !excludedColors.some((ec) => e.candidate.colors.includes(ec))
      );
    }

    const total = needsColorFilter ? filtered.length : await db().replacementEdge.count({ where });
    const paged = needsColorFilter ? filtered.slice(skip, skip + pageSize) : filtered;

    return c.json({
      source_oracle_id: oracleId,
      replacements: paged,
      total,
      page,
      page_size: pageSize,
      has_next: skip + pageSize < total,
    });
  }
);

// GET /v1/cards/:oracleId/replaces
cardsRouter.get("/:oracleId/replaces", async (c) => {
  const { oracleId } = c.req.param();
  const page = parseInt(c.req.query("page") ?? "1", 10);
  const pageSize = Math.min(parseInt(c.req.query("page_size") ?? "20", 10), 100);
  const skip = (page - 1) * pageSize;

  const candidateCard = await db().card.findUnique({
    where: { oracleId },
    select: { typeLine: true },
  });
  if (!candidateCard) {
    return c.json({ code: "NOT_FOUND", message: `Card ${oracleId} not found` }, 404);
  }

  const where: Record<string, unknown> = { candidateOracleId: oracleId };
  if (isTokenTypeLine(candidateCard.typeLine)) {
    where["source"] = {
      typeLine: { contains: "Token", mode: "insensitive" },
    };
  }

  const [edges, total] = await Promise.all([
    db().replacementEdge.findMany({
      where,
      orderBy: { replacementScore: "desc" },
      skip,
      take: pageSize,
    }),
    db().replacementEdge.count({ where }),
  ]);

  return c.json({
    candidate_oracle_id: oracleId,
    replaces: edges,
    total,
    page,
    page_size: pageSize,
    has_next: skip + pageSize < total,
  });
});

// GET /v1/cards/:oracleId/best-replacement
cardsRouter.get("/:oracleId/best-replacement", async (c) => {
  const { oracleId } = c.req.param();
  const sameColorOnly = c.req.query("same_color_only") === "true";
  const targetColors = c.req.query("target_colors")?.split(",").filter(Boolean);

  const where: Record<string, unknown> = { sourceOracleId: oracleId };
  const sourceCard = await db().card.findUnique({
    where: { oracleId },
    select: { typeLine: true },
  });
  if (!sourceCard) {
    return c.json({ code: "NOT_FOUND", message: `Card ${oracleId} not found` }, 404);
  }
  if (!isTokenTypeLine(sourceCard.typeLine)) {
    where["candidate"] = {
      typeLine: {
        not: { contains: "Token", mode: "insensitive" },
      },
    };
  }
  if (sameColorOnly) where["colorRelationship"] = "IDENTICAL";

  const edge = await db().replacementEdge.findFirst({
    where,
    orderBy: { replacementScore: "desc" },
    include: { candidate: { select: { name: true, colors: true } } },
  });

  if (!edge) return c.json(null);
  return c.json(edge);
});

// GET /v1/cards/:oracleId/scores
cardsRouter.get("/:oracleId/scores", async (c) => {
  const { oracleId } = c.req.param();

  const sourceCard = await db().card.findUnique({
    where: { oracleId },
    select: { typeLine: true },
  });
  if (!sourceCard) {
    return c.json({ code: "NOT_FOUND", message: `Card ${oracleId} not found` }, 404);
  }

  const where: Record<string, unknown> = { sourceOracleId: oracleId };
  if (!isTokenTypeLine(sourceCard.typeLine)) {
    where["candidate"] = {
      typeLine: {
        not: { contains: "Token", mode: "insensitive" },
      },
    };
  }

  const edges = await db().replacementEdge.findMany({
    where,
    orderBy: { replacementScore: "desc" },
    take: 1,
  });

  if (!edges.length) return c.json({});

  const top = edges[0];
  return c.json({
    replacement: top.replacementScore,
    same_color: top.sameColorScore,
    cross_color: top.crossColorScore,
    power: top.powerScore,
    budget: top.budgetScore,
    theme: top.themeScore,
  });
});
