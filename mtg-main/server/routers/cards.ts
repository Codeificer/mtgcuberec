import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { createTRPCRouter, publicProcedure } from '@/server/trpc';
import { searchCardsSchema } from '@/lib/validators';
import { scryfall, buildSearchQuery } from '@/lib/api/scryfall';
import { listCatalogSets } from '@/lib/api/catalog-sets';
import { db } from '@/lib/db';

export const cardsRouter = createTRPCRouter({
  /**
   * Return distinct values for filter typeaheads: supertypes, subtypes, sets.
   * Parses type lines from the CardCache to extract unique values.
   */
  getFilterOptions: publicProcedure.query(async () => {
    const { db } = await import('@/lib/db');
    const [typeRows, tagRows] = await Promise.all([
      db.cardCache.findMany({
        select: { type: true, set: true, setName: true },
        distinct: ['type', 'set'],
        orderBy: { set: 'asc' },
        take: 5000,
      }),
      // Fetch a sample to extract oracle/art tags from JSON arrays
      db.cardCache.findMany({
        select: { oracleTags: true, artTags: true },
        where: {
          OR: [{ oracleTags: { not: Prisma.JsonNull } }, { artTags: { not: Prisma.JsonNull } }],
        },
        take: 10000,
      }),
    ]);

    const supertypes = new Set<string>();
    const subtypes = new Set<string>();
    const sets = new Map<string, string>();
    const oracleTags = new Set<string>();
    const artTags = new Set<string>();

    for (const row of typeRows) {
      if (row.set && row.setName) sets.set(row.set, row.setName);
      if (!row.type) continue;
      const [left, right] = row.type.split(' — ');
      (left ?? '')
        .split(' ')
        .map((s) => s.trim())
        .filter((s) => s && s !== '//')
        .forEach((s) => supertypes.add(s));
      (right ?? '')
        .split(' ')
        .map((s) => s.trim())
        .filter((s) => s && s !== '//')
        .forEach((s) => subtypes.add(s));
    }

    for (const row of tagRows) {
      if (Array.isArray(row.oracleTags)) {
        (row.oracleTags as string[]).forEach((t) => oracleTags.add(t));
      }
      if (Array.isArray(row.artTags)) {
        (row.artTags as string[]).forEach((t) => artTags.add(t));
      }
    }

    return {
      supertypes: [...supertypes].sort(),
      subtypes: [...subtypes].sort(),
      sets: [...sets.entries()]
        .map(([code, name]) => ({ code, name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      oracleTags: [...oracleTags].sort(),
      artTags: [...artTags].sort(),
    };
  }),

  /**
   * Search cards from the local CardCache DB (populated by the bulk importer).
   * No live Scryfall API call is made.
   */
  search: publicProcedure.input(searchCardsSchema).query(async ({ input }) => {
    const {
      page,
      pageSize,
      oracleText,
      keywords,
      formats,
      priceMin,
      priceMax,
      oracleTags,
      artTags,
      ...filters
    } = input;
    const query = buildSearchQuery(filters);
    const extras = {
      oracleText: oracleText || undefined,
      keywords: keywords?.length ? keywords : undefined,
      formats: formats?.length ? formats : undefined,
      priceMin,
      priceMax,
      oracleTags: oracleTags?.length ? oracleTags : undefined,
      artTags: artTags?.length ? artTags : undefined,
    };
    const result = await scryfall.searchCards(query, page, pageSize, extras);

    return {
      items: result.cards,
      total: result.totalCards,
      page,
      pageSize,
      totalPages: Math.ceil(result.totalCards / Math.max(pageSize, 1)),
      hasMore: result.hasMore,
    };
  }),

  /**
   * Get all printings of a card by name.
   * Used by the version-picker in the search UI.
   */
  getVersions: publicProcedure
    .input(z.object({ name: z.string().min(1) }))
    .query(async ({ input }) => {
      return scryfall.getCardVersions(input.name);
    }),

  /**
   * Get a single card by Scryfall ID.
   * Served from CardCache; falls back to the live Scryfall API if missing.
   */
  getById: publicProcedure
    .input(z.object({ scryfallId: z.string().uuid() }))
    .query(async ({ input }) => {
      return scryfall.getCard(input.scryfallId);
    }),

  /**
   * Get a card by name from CardCache.
   */
  getByName: publicProcedure
    .input(
      z.object({
        name: z.string(),
        exact: z.boolean().default(false),
      })
    )
    .query(async ({ input }) => {
      return scryfall.getCardByName(input.name, input.exact);
    }),

  /**
   * Autocomplete card names from CardCache.
   */
  autocomplete: publicProcedure
    .input(z.object({ query: z.string().min(2) }))
    .query(async ({ input }) => {
      return scryfall.autocomplete(input.query);
    }),

  /**
   * Return a random card from CardCache.
   */
  random: publicProcedure
    .input(z.object({ query: z.string().optional() }))
    .query(async ({ input }) => {
      return scryfall.getRandomCard(input.query);
    }),
  /**
   * Return the most popular cards by cube inclusion count.
   * Only counts PUBLIC, non-moderation-hidden cubes so private/unlisted cubes
   * don't inflate the rankings. Supports the same filters as getCardsByStats
   * so CubeCardFilter can be reused on the popularity page.
   */
  getPopularCards: publicProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(20),
        // CubeCardFilter fields
        query: z.string().optional(),
        colors: z.array(z.string()).optional(),
        exactColors: z.boolean().optional(),
        supertypes: z.array(z.string()).optional(),
        types: z.array(z.string()).optional(),
        subtypes: z.array(z.string()).optional(),
        rarities: z.array(z.string()).optional(),
        sets: z.array(z.string()).optional(),
        cmcMin: z.number().optional(),
        cmcMax: z.number().optional(),
        powerMin: z.number().optional(),
        powerMax: z.number().optional(),
        toughnessMin: z.number().optional(),
        toughnessMax: z.number().optional(),
        oracleText: z.string().optional(),
        keywords: z.array(z.string()).optional(),
      })
    )
    .query(async ({ input }) => {
      const {
        page,
        pageSize,
        query,
        colors,
        exactColors,
        supertypes,
        types,
        subtypes,
        rarities,
        sets,
        cmcMin,
        cmcMax,
        powerMin,
        powerMax,
        toughnessMin,
        toughnessMax,
        oracleText,
        keywords,
      } = input;
      const skip = (page - 1) * pageSize;

      // Build a WHERE clause fragment for CardCache filters.
      // Raw SQL is needed because the popularity ranking joins CubeCard→Cube
      // and also needs to join CardCache for field-level filtering.
      const cacheConditions: Prisma.Sql[] = [];

      if (query?.trim()) {
        cacheConditions.push(Prisma.sql`(
          ca.name ILIKE ${`%${query.trim()}%`} OR
          ca.type ILIKE ${`%${query.trim()}%`} OR
          ca."oracleText" ILIKE ${`%${query.trim()}%`}
        )`);
      }
      if (colors?.length) {
        for (const c of colors) {
          cacheConditions.push(Prisma.sql`${c} = ANY(ca.colors)`);
        }
        if (exactColors) {
          cacheConditions.push(Prisma.sql`array_length(ca.colors, 1) = ${colors.length}`);
        }
      }
      if (supertypes?.length) {
        const orParts = supertypes.map((s) => Prisma.sql`ca.type ILIKE ${`%${s}%`}`);
        cacheConditions.push(Prisma.sql`(${Prisma.join(orParts, ' OR ')})`);
      }
      if (types?.length) {
        const orParts = types.map((t) => Prisma.sql`ca.type ILIKE ${`%${t}%`}`);
        cacheConditions.push(Prisma.sql`(${Prisma.join(orParts, ' OR ')})`);
      }
      if (subtypes?.length) {
        const andParts = subtypes.map((s) => Prisma.sql`ca.type ILIKE ${`%${s}%`}`);
        cacheConditions.push(Prisma.sql`(${Prisma.join(andParts, ' AND ')})`);
      }
      if (rarities?.length) {
        cacheConditions.push(
          Prisma.sql`ca.rarity = ANY(ARRAY[${Prisma.join(
            rarities.map((r) => Prisma.sql`${r}`),
            ','
          )}])`
        );
      }
      if (sets?.length) {
        const codes = sets.map((s) => {
          const m = s.match(/\(([^)]+)\)$/);
          return (m ? m[1]! : s).toLowerCase();
        });
        cacheConditions.push(
          Prisma.sql`ca.set = ANY(ARRAY[${Prisma.join(
            codes.map((c) => Prisma.sql`${c}`),
            ','
          )}])`
        );
      }
      if (cmcMin !== undefined) cacheConditions.push(Prisma.sql`ca.cmc >= ${cmcMin}`);
      if (cmcMax !== undefined) cacheConditions.push(Prisma.sql`ca.cmc <= ${cmcMax}`);
      if (powerMin !== undefined)
        cacheConditions.push(Prisma.sql`ca.power::numeric >= ${powerMin}`);
      if (powerMax !== undefined)
        cacheConditions.push(Prisma.sql`ca.power::numeric <= ${powerMax}`);
      if (toughnessMin !== undefined)
        cacheConditions.push(Prisma.sql`ca.toughness::numeric >= ${toughnessMin}`);
      if (toughnessMax !== undefined)
        cacheConditions.push(Prisma.sql`ca.toughness::numeric <= ${toughnessMax}`);
      if (oracleText?.trim()) {
        cacheConditions.push(Prisma.sql`ca."oracleText" ILIKE ${`%${oracleText.trim()}%`}`);
      }
      if (keywords?.length) {
        for (const kw of keywords) {
          cacheConditions.push(Prisma.sql`ca."oracleText" ILIKE ${`%${kw}%`}`);
        }
      }

      // Always exclude tokens / art variants from CardCache
      cacheConditions.push(Prisma.sql`ca.type NOT ILIKE '%Token%'`);
      cacheConditions.push(Prisma.sql`ca."collectorNumber" NOT LIKE '%★%'`);

      const hasFilter = cacheConditions.length > 0;
      const joinClause = hasFilter
        ? Prisma.sql`JOIN "CardCache" ca ON ca."scryfallId" = cc."scryfallId"`
        : Prisma.sql``;
      const whereExtra = hasFilter
        ? Prisma.sql`AND ${Prisma.join(cacheConditions, ' AND ')}`
        : Prisma.sql``;

      const [countRows, pageRows] = await Promise.all([
        db.$queryRaw<{ total: bigint }[]>`
          SELECT COUNT(DISTINCT cc."scryfallId") AS total
          FROM "CubeCard" cc
          JOIN "Cube" c ON c.id = cc."cubeId"
          ${joinClause}
          WHERE c.visibility = 'PUBLIC'
            AND c."moderationHidden" = false
            ${whereExtra}
        `,
        db.$queryRaw<{ scryfallId: string; name: string; cubeCount: bigint }[]>`
          SELECT
            cc."scryfallId",
            cc.name,
            COUNT(DISTINCT cc."cubeId") AS "cubeCount"
          FROM "CubeCard" cc
          JOIN "Cube" c ON c.id = cc."cubeId"
          ${joinClause}
          WHERE c.visibility = 'PUBLIC'
            AND c."moderationHidden" = false
            ${whereExtra}
          GROUP BY cc."scryfallId", cc.name
          ORDER BY "cubeCount" DESC, cc.name ASC
          LIMIT ${pageSize} OFFSET ${skip}
        `,
      ]);

      const total = Number(countRows[0]?.total ?? 0);

      const scryfallIds = pageRows.map((r) => r.scryfallId);
      const cacheRows = await db.cardCache.findMany({
        where: { scryfallId: { in: scryfallIds } },
      });
      const byId = Object.fromEntries(cacheRows.map((r) => [r.scryfallId, r]));

      const items = pageRows.map((r) => ({
        scryfallId: r.scryfallId,
        name: r.name,
        cubeCount: Number(r.cubeCount),
        ...(byId[r.scryfallId] ?? {}),
      }));

      return {
        items,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      };
    }),

  /**
   * Browse sets from CardCache with release metadata and a representative card.
   * The top card is the most-played printing from the set in public cubes, with
   * a rare or mythic cache printing used when the set has no public-cube usage.
   */
  getSets: publicProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(48).default(18),
        query: z.string().trim().max(100).optional(),
      })
    )
    .query(({ input }) => listCatalogSets(db, input)),

  /**
   * Return cards sorted by a stat field with full filter parity matching CubeCardFilter.
   */
  getCardsByStats: publicProcedure
    .input(
      z.object({
        sortBy: z.enum(['cmc', 'power', 'toughness', 'rarity']).default('cmc'),
        sortOrder: z.enum(['asc', 'desc']).default('desc'),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(20),
        // Filters matching CubeCardFilters
        query: z.string().optional(),
        colors: z.array(z.string()).optional(),
        exactColors: z.boolean().optional(),
        supertypes: z.array(z.string()).optional(),
        types: z.array(z.string()).optional(),
        subtypes: z.array(z.string()).optional(),
        rarities: z.array(z.string()).optional(),
        sets: z.array(z.string()).optional(),
        cmcMin: z.number().optional(),
        cmcMax: z.number().optional(),
        powerMin: z.number().optional(),
        powerMax: z.number().optional(),
        toughnessMin: z.number().optional(),
        toughnessMax: z.number().optional(),
        oracleText: z.string().optional(),
        keywords: z.array(z.string()).optional(),
      })
    )
    .query(async ({ input }) => {
      const {
        sortBy,
        sortOrder,
        page,
        pageSize,
        query,
        colors,
        exactColors,
        supertypes,
        types,
        subtypes,
        rarities,
        sets,
        cmcMin,
        cmcMax,
        powerMin,
        powerMax,
        toughnessMin,
        toughnessMax,
        oracleText,
        keywords,
      } = input;

      const and: Prisma.CardCacheWhereInput[] = [
        // Always exclude tokens / double-faced filler
        { NOT: { type: { contains: 'Token', mode: 'insensitive' } } },
        { NOT: { type: { equals: 'Card // Card', mode: 'insensitive' } } },
        { NOT: { collectorNumber: { contains: '★' } } },
      ];

      if (query?.trim()) {
        const q = query.trim();
        and.push({
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { type: { contains: q, mode: 'insensitive' } },
            { oracleText: { contains: q, mode: 'insensitive' } },
          ],
        });
      }
      if (colors?.length) {
        if (exactColors) {
          // Card must have exactly these colors — no more, no fewer
          and.push({ AND: colors.map((c) => ({ colors: { has: c } })) });
          and.push({ colors: { equals: colors } });
        } else {
          and.push({ AND: colors.map((c) => ({ colors: { has: c } })) });
        }
      }
      if (supertypes?.length) {
        and.push({ OR: supertypes.map((s) => ({ type: { contains: s, mode: 'insensitive' } })) });
      }
      if (types?.length) {
        and.push({ OR: types.map((t) => ({ type: { contains: t, mode: 'insensitive' } })) });
      }
      if (subtypes?.length) {
        and.push({ AND: subtypes.map((s) => ({ type: { contains: s, mode: 'insensitive' } })) });
      }
      if (rarities?.length) {
        and.push({ rarity: { in: rarities } });
      }
      if (sets?.length) {
        // Sets come in as "Set Name (CODE)" strings — extract the code
        const codes = sets.map((s) => {
          const m = s.match(/\(([^)]+)\)$/);
          return m ? m[1]!.toLowerCase() : s.toLowerCase();
        });
        and.push({ set: { in: codes } });
      }
      if (cmcMin !== undefined) and.push({ cmc: { gte: cmcMin } });
      if (cmcMax !== undefined) and.push({ cmc: { lte: cmcMax } });
      if (powerMin !== undefined) and.push({ power: { gte: String(powerMin) } });
      if (powerMax !== undefined) and.push({ power: { lte: String(powerMax) } });
      if (toughnessMin !== undefined) and.push({ toughness: { gte: String(toughnessMin) } });
      if (toughnessMax !== undefined) and.push({ toughness: { lte: String(toughnessMax) } });
      if (oracleText?.trim()) {
        and.push({ oracleText: { contains: oracleText.trim(), mode: 'insensitive' } });
      }
      if (keywords?.length) {
        and.push({
          AND: keywords.map((kw) => ({ oracleText: { contains: kw, mode: 'insensitive' } })),
        });
      }

      const where: Prisma.CardCacheWhereInput = { AND: and };

      const orderBy =
        sortBy === 'rarity'
          ? ({ rarity: sortOrder } as Prisma.CardCacheOrderByWithRelationInput)
          : ({ [sortBy]: sortOrder } as Prisma.CardCacheOrderByWithRelationInput);

      const [total, rows] = await Promise.all([
        db.cardCache.count({ where }),
        db.cardCache.findMany({
          where,
          orderBy: [orderBy, { name: 'asc' }],
          distinct: ['name'],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
      ]);

      return {
        items: rows,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      };
    }),
  /**
   * Aggregate all data needed for a first-class card page.
   *
   * Returns (all from public cubes only):
   *  - card cache metadata (name, image, oracle text, prices, rulings, legalities)
   *  - cube inclusion count + global popularity rank
   *  - inclusion over time (monthly buckets, last 24 months)
   *  - breakdown of hosting cube formats, sizes and power levels
   *  - high-lift (co-occurrence) cards
   *  - similar cards (same colour + CMC ± 1 within CardCache)
   *  - common archetypes / packages (CardList interactions / packages containing this card)
   *  - cubes containing the card (paginated, first 12)
   *  - global draft/maindeck/win stats aggregated across all public cubes
   *  - combos (CardList interactions where listType='interaction' containing this card)
   *  - owned status for the authenticated user (null when unauthenticated)
   */
  getCardPage: publicProcedure
    .input(
      z.object({
        scryfallId: z.string(),
        cubesPage: z.number().int().min(1).default(1),
      })
    )
    .query(async ({ ctx, input }) => {
      const { scryfallId, cubesPage } = input;
      const CUBES_PAGE_SIZE = 12;

      // ── 1. Card metadata ─────────────────────────────────────────────────────
      const cardData = await scryfall.getCard(scryfallId);
      if (!cardData) return null;

      // Also fetch the raw CardCache row for rulings / tags
      const cacheRow = await db.cardCache.findUnique({ where: { scryfallId } });

      // ── 2. Inclusion stats + rank ────────────────────────────────────────────
      // Count distinct public cubes that include this card
      const [inclusionRows, totalCubeCountRow] = await Promise.all([
        db.$queryRaw<{ cubeCount: bigint }[]>`
          SELECT COUNT(DISTINCT cc."cubeId") AS "cubeCount"
          FROM "CubeCard" cc
          JOIN "Cube" c ON c.id = cc."cubeId"
          WHERE cc."scryfallId" = ${scryfallId}
            AND c.visibility = 'PUBLIC'
            AND c."moderationHidden" = false
        `,
        db.$queryRaw<{ total: bigint }[]>`
          SELECT COUNT(DISTINCT c.id) AS total
          FROM "Cube" c
          WHERE c.visibility = 'PUBLIC' AND c."moderationHidden" = false
        `,
      ]);
      const cubeCount = Number(inclusionRows[0]?.cubeCount ?? 0);
      const totalPublicCubes = Number(totalCubeCountRow[0]?.total ?? 1);
      const inclusionRate = totalPublicCubes > 0 ? cubeCount / totalPublicCubes : 0;

      // Popularity rank: how many distinct cards have a higher cubeCount
      const rankRows = await db.$queryRaw<{ rank: bigint }[]>`
        SELECT COUNT(DISTINCT sub."scryfallId") + 1 AS rank
        FROM (
          SELECT cc2."scryfallId", COUNT(DISTINCT cc2."cubeId") AS cnt
          FROM "CubeCard" cc2
          JOIN "Cube" c2 ON c2.id = cc2."cubeId"
          WHERE c2.visibility = 'PUBLIC' AND c2."moderationHidden" = false
          GROUP BY cc2."scryfallId"
        ) sub
        WHERE sub.cnt > ${cubeCount}
      `;
      const popularityRank = Number(rankRows[0]?.rank ?? 1);

      // ── 3. Inclusion over time (monthly buckets, last 24 months) ────────────
      const inclusionOverTime = await db.$queryRaw<{ month: Date; cubeCount: bigint }[]>`
        SELECT
          DATE_TRUNC('month', cc."addedAt") AS month,
          COUNT(DISTINCT cc."cubeId")       AS "cubeCount"
        FROM "CubeCard" cc
        JOIN "Cube" c ON c.id = cc."cubeId"
        WHERE cc."scryfallId" = ${scryfallId}
          AND c.visibility = 'PUBLIC'
          AND c."moderationHidden" = false
          AND cc."addedAt" >= NOW() - INTERVAL '24 months'
        GROUP BY DATE_TRUNC('month', cc."addedAt")
        ORDER BY month ASC
      `;

      // ── 4. Cube breakdown: formats, sizes, power levels ──────────────────────
      const [formatRows, sizeRows, powerRows] = await Promise.all([
        db.$queryRaw<{ format: string; count: bigint }[]>`
          SELECT c.format, COUNT(DISTINCT c.id) AS count
          FROM "CubeCard" cc
          JOIN "Cube" c ON c.id = cc."cubeId"
          WHERE cc."scryfallId" = ${scryfallId}
            AND c.visibility = 'PUBLIC'
            AND c."moderationHidden" = false
          GROUP BY c.format
          ORDER BY count DESC
        `,
        db.$queryRaw<{ bucket: string; count: bigint }[]>`
          SELECT
            CASE
              WHEN c.size < 180 THEN 'Micro (<180)'
              WHEN c.size < 360 THEN 'Small (180–359)'
              WHEN c.size < 540 THEN 'Standard (360–539)'
              ELSE 'Large (540+)'
            END AS bucket,
            COUNT(DISTINCT c.id) AS count
          FROM "CubeCard" cc
          JOIN "Cube" c ON c.id = cc."cubeId"
          WHERE cc."scryfallId" = ${scryfallId}
            AND c.visibility = 'PUBLIC'
            AND c."moderationHidden" = false
          GROUP BY bucket
          ORDER BY count DESC
        `,
        db.$queryRaw<{ powerLevel: string; count: bigint }[]>`
          SELECT c."powerLevel", COUNT(DISTINCT c.id) AS count
          FROM "CubeCard" cc
          JOIN "Cube" c ON c.id = cc."cubeId"
          WHERE cc."scryfallId" = ${scryfallId}
            AND c.visibility = 'PUBLIC'
            AND c."moderationHidden" = false
          GROUP BY c."powerLevel"
          ORDER BY count DESC
        `,
      ]);

      // ── 5. High-lift (co-occurrence) cards ───────────────────────────────────
      // Cards that appear most often in the same cube as this card
      const highLiftRows = await db.$queryRaw<
        {
          scryfallId: string;
          name: string;
          coCount: bigint;
        }[]
      >`
        SELECT
          cc2."scryfallId",
          cc2.name,
          COUNT(DISTINCT cc2."cubeId") AS "coCount"
        FROM "CubeCard" cc
        JOIN "CubeCard" cc2 ON cc2."cubeId" = cc."cubeId"
          AND cc2."scryfallId" != ${scryfallId}
        JOIN "Cube" c ON c.id = cc."cubeId"
        WHERE cc."scryfallId" = ${scryfallId}
          AND c.visibility = 'PUBLIC'
          AND c."moderationHidden" = false
        GROUP BY cc2."scryfallId", cc2.name
        ORDER BY "coCount" DESC
        LIMIT 12
      `;

      // ── 6. Similar cards (same colour identity, CMC ± 1) ────────────────────
      const cmc = cacheRow?.cmc ?? cardData.cmc ?? 0;
      const colorIdentity = cacheRow?.colorIdentity ?? cardData.colorIdentity ?? [];

      let similarCards: any[] = [];
      if (colorIdentity.length > 0) {
        // Build the raw query to avoid Prisma array-operator limitations
        const colorConds = colorIdentity.map(
          (c: string) => Prisma.sql`${c} = ANY(ca."colorIdentity")`
        );
        similarCards = await db.$queryRaw<any[]>`
          SELECT ca."scryfallId", ca.name, ca."imageUrl", ca."previewImageUrl",
                 ca."manaCost", ca.cmc, ca.type, ca.colors, ca.rarity
          FROM "CardCache" ca
          WHERE ${Prisma.join(colorConds, ' AND ')}
            AND ca.cmc BETWEEN ${cmc - 1} AND ${cmc + 1}
            AND ca."scryfallId" != ${scryfallId}
            AND ca.type NOT ILIKE '%Token%'
            AND ca."collectorNumber" NOT LIKE '%★%'
          ORDER BY RANDOM()
          LIMIT 12
        `;
      }

      // ── 7. Archetypes / packages containing this card ────────────────────────
      const packageItems = await db.cardListItem.findMany({
        where: { scryfallId },
        include: {
          list: {
            select: {
              id: true,
              name: true,
              listType: true,
              category: true,
              tags: true,
              description: true,
            },
          },
        },
        take: 20,
      });
      const packages = packageItems.map((pi) => pi.list);
      const archetypes = packages.filter((p) => p.listType === 'list' || p.listType === 'package');
      const combos = packages.filter((p) => p.listType === 'interaction');

      // ── 8. Cubes containing this card (paginated) ────────────────────────────
      const [cubeRows, totalCubesContainingCount] = await Promise.all([
        db.$queryRaw<
          {
            cubeId: string;
            cubeName: string;
            ownerSlug: string | null;
            ownerName: string | null;
            format: string;
            powerLevel: string;
            size: number;
          }[]
        >`
          SELECT
            c.id      AS "cubeId",
            c.name    AS "cubeName",
            c.format,
            c."powerLevel",
            c.size,
            u.slug    AS "ownerSlug",
            u.name    AS "ownerName"
          FROM "CubeCard" cc
          JOIN "Cube" c  ON c.id  = cc."cubeId"
          JOIN "User" u  ON u.id  = c."ownerId"
          WHERE cc."scryfallId" = ${scryfallId}
            AND c.visibility = 'PUBLIC'
            AND c."moderationHidden" = false
          ORDER BY c."updatedAt" DESC
          LIMIT ${CUBES_PAGE_SIZE} OFFSET ${(cubesPage - 1) * CUBES_PAGE_SIZE}
        `,
        db.$queryRaw<{ total: bigint }[]>`
          SELECT COUNT(DISTINCT cc."cubeId") AS total
          FROM "CubeCard" cc
          JOIN "Cube" c ON c.id = cc."cubeId"
          WHERE cc."scryfallId" = ${scryfallId}
            AND c.visibility = 'PUBLIC'
            AND c."moderationHidden" = false
        `,
      ]);
      const totalCubesContaining = Number(totalCubesContainingCount[0]?.total ?? 0);

      // ── 9. Global draft / maindeck / win stats ───────────────────────────────
      const perfRows = await db.cardPerformanceStat.findMany({
        where: { scryfallId },
      });
      let globalDraftStats: {
        pickRate: number | null;
        maindeckRate: number | null;
        winRateDelta: number | null;
        sampleSize: number;
      } = { pickRate: null, maindeckRate: null, winRateDelta: null, sampleSize: 0 };
      if (perfRows.length > 0) {
        const totalSamples = perfRows.reduce((s: number, r: any) => s + r.sampleSize, 0);
        const avgPickRate =
          totalSamples > 0
            ? perfRows.reduce((s: number, r: any) => s + r.pickRate * r.sampleSize, 0) /
              totalSamples
            : null;
        const avgMaindeckRate =
          totalSamples > 0
            ? perfRows.reduce((s: number, r: any) => s + r.maindeckRate * r.sampleSize, 0) /
              totalSamples
            : null;
        const winDeltaRows = perfRows.filter((r: any) => r.winRateDelta != null);
        const winDeltaSamples = winDeltaRows.reduce((s: number, r: any) => s + r.sampleSize, 0);
        const avgWinDelta =
          winDeltaSamples > 0
            ? winDeltaRows.reduce(
                (s: number, r: any) => s + (r.winRateDelta as number) * r.sampleSize,
                0
              ) / winDeltaSamples
            : null;
        globalDraftStats = {
          pickRate: avgPickRate,
          maindeckRate: avgMaindeckRate,
          winRateDelta: avgWinDelta,
          sampleSize: totalSamples,
        };
      }

      // ── 10. Owned status (authenticated user only) ────────────────────────────
      let owned = false;
      const userId = ctx.session?.user?.id;
      if (userId) {
        const coll = await db.userCollection.findUnique({
          where: { userId },
          select: { id: true },
        });
        if (coll) {
          const entry = await db.collectionCard.findUnique({
            where: { collectionId_scryfallId: { collectionId: coll.id, scryfallId } },
            select: { id: true },
          });
          owned = entry != null;
        }
      }

      // ── Enrich high-lift cards with CardCache images ───────────────────────
      const highLiftIds = highLiftRows.map((r) => r.scryfallId);
      const highLiftCache =
        highLiftIds.length > 0
          ? await db.cardCache.findMany({
              where: { scryfallId: { in: highLiftIds } },
              select: {
                scryfallId: true,
                imageUrl: true,
                previewImageUrl: true,
                manaCost: true,
                type: true,
                colors: true,
                rarity: true,
              },
            })
          : [];
      const highLiftCacheMap = Object.fromEntries(highLiftCache.map((r) => [r.scryfallId, r]));

      return {
        card: cardData,
        rulings: Array.isArray(cacheRow?.rulings) ? (cacheRow!.rulings as any[]) : [],
        oracleTags: Array.isArray(cacheRow?.oracleTags) ? (cacheRow!.oracleTags as string[]) : [],
        inclusionStats: {
          cubeCount,
          totalPublicCubes,
          inclusionRate,
          popularityRank,
        },
        inclusionOverTime: inclusionOverTime.map((r) => ({
          month: r.month.toISOString().slice(0, 7),
          cubeCount: Number(r.cubeCount),
        })),
        cubeBreakdown: {
          formats: formatRows.map((r) => ({ format: r.format, count: Number(r.count) })),
          sizes: sizeRows.map((r) => ({ bucket: r.bucket, count: Number(r.count) })),
          powerLevels: powerRows.map((r) => ({
            powerLevel: r.powerLevel,
            count: Number(r.count),
          })),
        },
        highLiftCards: highLiftRows.map((r) => ({
          scryfallId: r.scryfallId,
          name: r.name,
          coCount: Number(r.coCount),
          ...(highLiftCacheMap[r.scryfallId] ?? {}),
        })),
        similarCards,
        archetypes,
        combos,
        cubes: {
          items: cubeRows,
          total: totalCubesContaining,
          page: cubesPage,
          totalPages: Math.ceil(totalCubesContaining / CUBES_PAGE_SIZE),
        },
        globalDraftStats,
        owned,
      };
    }),
});
