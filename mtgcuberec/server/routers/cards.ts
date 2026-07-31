import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { createTRPCRouter, publicProcedure } from '@/server/trpc';
import { searchCardsSchema } from '@/lib/validators';
import { scryfall, buildSearchQuery } from '@/lib/api/scryfall';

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
});
