/**
 * server/routers/themes.ts
 *
 * Theme & Archetype Hub API.
 *
 * Procedures
 * ──────────
 *  listHubs     – return all hub metadata (no DB queries, pure taxonomy)
 *  getHub       – aggregate all data for a hub page:
 *                   • cube count + top cubes (sorted by favourites)
 *                   • defining / staple cards (ranked by cube inclusion across hub cubes)
 *                   • high-lift co-occurrence cards
 *                   • packages / interactions linked to the theme
 *                   • recent additions (cards added to hub cubes in the last 30 days)
 *                   • related hub counts
 *                 Supports an optional `secondarySlug` for intersection queries.
 */

import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { createTRPCRouter, publicProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';
import { db } from '@/lib/db';
import {
  HUBS,
  HUB_BY_SLUG,
  type HubDef,
} from '@/lib/themes';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build a Prisma `where` clause that matches cubes belonging to a hub.
 *
 * Strategy hubs: a cube qualifies if ANY of its cards contain a keyword in
 *   oracle text or type line.  We detect this via a sub-select.
 *
 * Env hubs: match Cube.format or Cube.powerLevel directly.
 *
 * Meta hubs: match CubeTag.name (substring).
 *
 * In all cases we also enforce visibility = PUBLIC and moderationHidden = false.
 */
async function hubCubeIds(hub: HubDef, limit = 2000): Promise<string[]> {
  if (hub.family === 'env') {
    // Format / powerLevel match
    const formatCond: Prisma.CubeWhereInput[] = hub.cubeFormats.length
      ? [{ format: { in: hub.cubeFormats as any } }]
      : [];
    const powerCond: Prisma.CubeWhereInput[] = hub.cubePowerLevels.length
      ? [{ powerLevel: { in: hub.cubePowerLevels as any } }]
      : [];
    const tagCond: Prisma.CubeWhereInput[] = hub.cubeTags.length
      ? hub.cubeTags.map((t) => ({ tags: { some: { name: { contains: t, mode: 'insensitive' as const } } } }))
      : [];

    const orConds = [...formatCond, ...powerCond, ...tagCond];
    if (orConds.length === 0) return [];

    const rows = await db.cube.findMany({
      where: {
        visibility: 'PUBLIC',
        moderationHidden: false,
        OR: orConds,
      },
      select: { id: true },
      take: limit,
    });
    return rows.map((r) => r.id);
  }

  if (hub.family === 'meta') {
    if (hub.cubeTags.length === 0) return [];
    const rows = await db.cube.findMany({
      where: {
        visibility: 'PUBLIC',
        moderationHidden: false,
        tags: {
          some: {
            OR: hub.cubeTags.map((t) => ({ name: { contains: t, mode: 'insensitive' } })),
          },
        },
      },
      select: { id: true },
      take: limit,
    });
    return rows.map((r) => r.id);
  }

  // strategy: cubes that contain at least one card matching a keyword
  if (hub.cardKeywords.length === 0) return [];

  const keywordConds = hub.cardKeywords.map(
    (kw) =>
      Prisma.sql`(cc."oracleText" ILIKE ${`%${kw}%`} OR cc.type ILIKE ${`%${kw}%`})`
  );
  const kwWhere = Prisma.join(keywordConds, ' OR ');

  const rows = await db.$queryRaw<{ cubeId: string }[]>`
    SELECT DISTINCT cc."cubeId"
    FROM "CubeCard" cc
    JOIN "Cube" c ON c.id = cc."cubeId"
    WHERE c.visibility = 'PUBLIC'
      AND c."moderationHidden" = false
      AND (${kwWhere})
    LIMIT ${limit}
  `;
  return rows.map((r) => r.cubeId);
}

/**
 * Intersect hub cube sets: cubes that belong to BOTH hubs.
 * Strategy hubs require the cube to contain at least one card per hub's keywords.
 * We do this in two passes and intersect the ID sets.
 */
async function intersectHubCubeIds(primary: HubDef, secondary: HubDef): Promise<string[]> {
  const [aIds, bIds] = await Promise.all([hubCubeIds(primary), hubCubeIds(secondary)]);
  const bSet = new Set(bIds);
  return aIds.filter((id) => bSet.has(id));
}

// ─────────────────────────────────────────────────────────────────────────────
// Router
// ─────────────────────────────────────────────────────────────────────────────

export const themesRouter = createTRPCRouter({
  /**
   * Return full taxonomy metadata (no DB).
   * Used to build the hub index page and seed the intersection picker.
   */
  listHubs: publicProcedure.query(() => {
    return HUBS.map((h) => ({
      slug: h.slug,
      label: h.label,
      family: h.family,
      description: h.description,
      icon: h.icon,
      related: h.related,
    }));
  }),

  /**
   * Return a live count of public cubes in each hub for the index page.
   * Cached at the caller level — this can be a bit slow for strategy hubs.
   */
  hubCounts: publicProcedure.query(async () => {
    // Run all hubs in parallel but cap to avoid timeout
    const results = await Promise.allSettled(
      HUBS.map(async (h) => {
        const ids = await hubCubeIds(h, 5000);
        return { slug: h.slug, count: ids.length };
      })
    );
    return results
      .filter((r) => r.status === 'fulfilled')
      .map((r) => (r as PromiseFulfilledResult<{ slug: string; count: number }>).value);
  }),

  /**
   * Full hub data used by the hub detail page.
   *
   * Returns:
   *  cubeCount        total cubes in this hub (with optional intersection)
   *  topCubes         up to 12 cubes sorted by favorite count
   *  definingCards    top-20 cards by inclusion count within hub cubes
   *  stapleCards      top-20 cards by inclusion count (>50 % inclusion rate) within hub cubes
   *  highLiftCards    top-12 co-occurrence companions within hub cubes
   *  packages         CardList packages tagged to this hub
   *  recentAdditions  cards added to hub cubes in the last 30 days (distinct, top 12)
   *  relatedHubs      slugs + counts for related hubs
   */
  getHub: publicProcedure
    .input(
      z.object({
        slug: z.string(),
        secondarySlug: z.string().optional(),
        cubesPage: z.number().int().min(1).default(1),
      })
    )
    .query(async ({ input }) => {
      const { slug, secondarySlug, cubesPage } = input;
      const CUBES_PAGE_SIZE = 12;

      const primary = HUB_BY_SLUG[slug];
      if (!primary) throw new TRPCError({ code: 'NOT_FOUND', message: `Unknown hub: ${slug}` });

      const secondary = secondarySlug ? HUB_BY_SLUG[secondarySlug] : undefined;
      if (secondarySlug && !secondary) {
        throw new TRPCError({ code: 'NOT_FOUND', message: `Unknown secondary hub: ${secondarySlug}` });
      }

      // ── 1. Resolve the qualifying cube ID set ─────────────────────────────
      const cubeIds = secondary
        ? await intersectHubCubeIds(primary, secondary)
        : await hubCubeIds(primary);

      const cubeCount = cubeIds.length;

      if (cubeCount === 0) {
        return {
          hub: { slug: primary.slug, label: primary.label, family: primary.family, description: primary.description, icon: primary.icon, related: primary.related },
          secondary: secondary ? { slug: secondary.slug, label: secondary.label } : null,
          cubeCount: 0,
          topCubes: { items: [], total: 0, page: cubesPage, totalPages: 0 },
          definingCards: [],
          stapleCards: [],
          highLiftCards: [],
          packages: [],
          recentAdditions: [],
          relatedHubs: [],
        };
      }

      // Paginated cube IDs for the "top cubes" section
      const paginatedIds = cubeIds.slice((cubesPage - 1) * CUBES_PAGE_SIZE, cubesPage * CUBES_PAGE_SIZE);

      // ── 2. Top cubes (paginated) ──────────────────────────────────────────
      const topCubesData = await db.cube.findMany({
        where: { id: { in: paginatedIds } },
        select: {
          id: true,
          name: true,
          description: true,
          size: true,
          format: true,
          powerLevel: true,
          slug: true,
          coverImage: true,
          owner: { select: { name: true, slug: true, image: true } },
          _count: { select: { favorites: true, cards: true } },
          cards: {
            where: { imageUrl: { not: null } },
            select: { imageUrl: true, isKeyCard: true },
            orderBy: [{ isKeyCard: 'desc' }, { position: 'asc' }],
            take: 5,
          },
        },
        orderBy: { favorites: { _count: 'desc' } },
      });

      // ── 3. Defining cards (top-20 by inclusion across hub cubes) ─────────
      //    We need an ID batch that's reasonable for SQL IN — cap at 500
      const cardQueryIds = cubeIds.slice(0, 500);

      const definingRows = await db.$queryRaw<{
        scryfallId: string;
        name: string;
        cubeCount: bigint;
      }[]>`
        SELECT cc."scryfallId", cc.name, COUNT(DISTINCT cc."cubeId") AS "cubeCount"
        FROM "CubeCard" cc
        WHERE cc."cubeId" = ANY(ARRAY[${Prisma.join(cardQueryIds.map((id) => Prisma.sql`${id}`), ',')}])
        GROUP BY cc."scryfallId", cc.name
        ORDER BY "cubeCount" DESC
        LIMIT 20
      `;

      // ── 4. Staple cards (inclusion rate > 50% of hub cubes) ──────────────
      const hubSize = Math.min(cubeIds.length, 500);
      const stapleThreshold = Math.floor(hubSize * 0.5);
      const stapleCards = definingRows
        .filter((r) => Number(r.cubeCount) >= stapleThreshold)
        .slice(0, 20);

      // Enrich with CardCache images
      const topScryfallIds = definingRows.map((r) => r.scryfallId);
      const cardCacheRows = topScryfallIds.length > 0
        ? await db.cardCache.findMany({
            where: { scryfallId: { in: topScryfallIds } },
            select: {
              scryfallId: true,
              imageUrl: true,
              previewImageUrl: true,
              manaCost: true,
              type: true,
              colors: true,
              rarity: true,
              cmc: true,
            },
          })
        : [];
      const cacheMap = Object.fromEntries(cardCacheRows.map((r) => [r.scryfallId, r]));

      const definingCards = definingRows.map((r) => ({
        scryfallId: r.scryfallId,
        name: r.name,
        cubeCount: Number(r.cubeCount),
        ...(cacheMap[r.scryfallId] ?? {}),
      }));

      const staplesEnriched = stapleCards.map((r) => ({
        scryfallId: r.scryfallId,
        name: r.name,
        cubeCount: Number(r.cubeCount),
        ...(cacheMap[r.scryfallId] ?? {}),
      }));

      // ── 5. High-lift co-occurrence cards ──────────────────────────────────
      // The most-cubed card in the defining set is the anchor
      const anchorId = definingRows[0]?.scryfallId;
      let highLiftCards: any[] = [];
      if (anchorId && cardQueryIds.length > 0) {
        const hlRows = await db.$queryRaw<{
          scryfallId: string;
          name: string;
          coCount: bigint;
        }[]>`
          SELECT cc2."scryfallId", cc2.name, COUNT(DISTINCT cc2."cubeId") AS "coCount"
          FROM "CubeCard" cc
          JOIN "CubeCard" cc2 ON cc2."cubeId" = cc."cubeId"
            AND cc2."scryfallId" != ${anchorId}
          WHERE cc."scryfallId" = ${anchorId}
            AND cc."cubeId" = ANY(ARRAY[${Prisma.join(cardQueryIds.map((id) => Prisma.sql`${id}`), ',')}])
          GROUP BY cc2."scryfallId", cc2.name
          ORDER BY "coCount" DESC
          LIMIT 12
        `;

        const hlIds = hlRows.map((r) => r.scryfallId);
        const hlCache = hlIds.length
          ? await db.cardCache.findMany({
              where: { scryfallId: { in: hlIds } },
              select: { scryfallId: true, imageUrl: true, previewImageUrl: true, manaCost: true, type: true, colors: true, rarity: true },
            })
          : [];
        const hlCacheMap = Object.fromEntries(hlCache.map((r) => [r.scryfallId, r]));

        highLiftCards = hlRows.map((r) => ({
          scryfallId: r.scryfallId,
          name: r.name,
          coCount: Number(r.coCount),
          ...(hlCacheMap[r.scryfallId] ?? {}),
        }));
      }

      // ── 6. Packages / interactions for this theme ─────────────────────────
      const tagSearchTerms = [primary.slug, primary.label.toLowerCase(), ...primary.cubeTags];
      const pkgWhere: Prisma.CardListWhereInput = {
        visibility: 'PUBLIC',
        listType: { in: ['package', 'interaction', 'list'] },
        OR: [
          ...tagSearchTerms.map((t) => ({ name: { contains: t, mode: 'insensitive' as const } })),
          ...tagSearchTerms.map((t) => ({ tags: { has: t } })),
          ...tagSearchTerms.map((t) => ({ group: { contains: t, mode: 'insensitive' as const } })),
        ],
      };
      const packages = await db.cardList.findMany({
        where: pkgWhere,
        select: {
          id: true,
          name: true,
          listType: true,
          description: true,
          tags: true,
          category: true,
          _count: { select: { items: true } },
        },
        take: 20,
        orderBy: { items: { _count: 'desc' } },
      });

      // ── 7. Recent additions (last 30 days, distinct cards) ────────────────
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const recentRows = await db.$queryRaw<{ scryfallId: string; name: string; addedCount: bigint }[]>`
        SELECT cc."scryfallId", cc.name, COUNT(DISTINCT cc."cubeId") AS "addedCount"
        FROM "CubeCard" cc
        WHERE cc."cubeId" = ANY(ARRAY[${Prisma.join(cardQueryIds.map((id) => Prisma.sql`${id}`), ',')}])
          AND cc."addedAt" >= ${thirtyDaysAgo}
        GROUP BY cc."scryfallId", cc.name
        ORDER BY "addedCount" DESC
        LIMIT 12
      `;

      const recentIds = recentRows.map((r) => r.scryfallId);
      const recentCache = recentIds.length
        ? await db.cardCache.findMany({
            where: { scryfallId: { in: recentIds } },
            select: { scryfallId: true, imageUrl: true, previewImageUrl: true, manaCost: true, type: true, colors: true, rarity: true },
          })
        : [];
      const recentCacheMap = Object.fromEntries(recentCache.map((r) => [r.scryfallId, r]));
      const recentAdditions = recentRows.map((r) => ({
        scryfallId: r.scryfallId,
        name: r.name,
        addedCount: Number(r.addedCount),
        ...(recentCacheMap[r.scryfallId] ?? {}),
      }));

      // ── 8. Related hub counts ─────────────────────────────────────────────
      const relatedSlugs = primary.related;
      const relatedHubs = await Promise.all(
        relatedSlugs.map(async (rSlug) => {
          const rHub = HUB_BY_SLUG[rSlug];
          if (!rHub) return null;
          const rIds = await hubCubeIds(rHub, 5000);
          // Intersection with current hub
          const currentSet = new Set(cubeIds);
          const overlap = rIds.filter((id) => currentSet.has(id)).length;
          return { slug: rSlug, label: rHub.label, icon: rHub.icon, count: rIds.length, overlap };
        })
      );

      return {
        hub: {
          slug: primary.slug,
          label: primary.label,
          family: primary.family,
          description: primary.description,
          icon: primary.icon,
          related: primary.related,
        },
        secondary: secondary ? { slug: secondary.slug, label: secondary.label } : null,
        cubeCount,
        topCubes: {
          items: topCubesData,
          total: cubeCount,
          page: cubesPage,
          totalPages: Math.ceil(cubeCount / CUBES_PAGE_SIZE),
        },
        definingCards,
        stapleCards: staplesEnriched,
        highLiftCards,
        packages,
        recentAdditions,
        relatedHubs: relatedHubs.filter(Boolean),
      };
    }),
});
