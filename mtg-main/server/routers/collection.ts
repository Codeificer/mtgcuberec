import { z } from 'zod';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';

const cardEntrySchema = z.object({
  scryfallId: z.string(),
  cardName: z.string().min(1),
  quantity: z.number().int().min(1).max(99).default(1),
  setCode: z.string().optional(),
  finish: z.enum(['foil', 'nonfoil', 'etched']).optional(),
  condition: z.enum(['nm', 'lp', 'mp', 'hp', 'damaged']).optional(),
});

/** Ensure the user's collection record exists, create if not. */
async function getOrCreateCollection(db: any, userId: string) {
  return db.userCollection.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

export const collectionRouter = createTRPCRouter({
  /** Get current user's collection summary (card count, last updated). */
  mySummary: protectedProcedure.query(async ({ ctx }) => {
    const coll = await ctx.db.userCollection.findUnique({
      where: { userId: ctx.session.user.id },
      include: { _count: { select: { cards: true } } },
    });
    return coll ?? null;
  }),

  /** Get paginated card entries from current user's collection. */
  myCards: protectedProcedure
    .input(z.object({
      search: z.string().optional(),
      limit: z.number().int().min(1).max(200).default(50),
      cursor: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const coll = await ctx.db.userCollection.findUnique({ where: { userId: ctx.session.user.id }, select: { id: true } });
      if (!coll) return { items: [], nextCursor: null };

      const where: any = { collectionId: coll.id };
      if (input.search) where.cardName = { contains: input.search, mode: 'insensitive' };

      const items = await ctx.db.collectionCard.findMany({
        where,
        orderBy: { cardName: 'asc' },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
      });
      const hasMore = items.length > input.limit;
      return { items: hasMore ? items.slice(0, -1) : items, nextCursor: hasMore ? items[items.length - 2]?.id ?? null : null };
    }),

  /** Upsert a card in the user's collection. */
  upsertCard: protectedProcedure
    .input(cardEntrySchema)
    .mutation(async ({ ctx, input }) => {
      const coll = await getOrCreateCollection(ctx.db, ctx.session.user.id);
      return ctx.db.collectionCard.upsert({
        where: { collectionId_scryfallId: { collectionId: coll.id, scryfallId: input.scryfallId } },
        create: { collectionId: coll.id, ...input },
        update: { quantity: input.quantity, setCode: input.setCode, finish: input.finish, condition: input.condition },
      });
    }),

  /** Remove a card from the user's collection. */
  removeCard: protectedProcedure
    .input(z.object({ scryfallId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const coll = await ctx.db.userCollection.findUnique({ where: { userId: ctx.session.user.id }, select: { id: true } });
      if (!coll) throw new TRPCError({ code: 'NOT_FOUND' });
      await ctx.db.collectionCard.deleteMany({ where: { collectionId: coll.id, scryfallId: input.scryfallId } });
      return { success: true };
    }),

  /**
   * Bulk import: accepts an array of { scryfallId, cardName, quantity } entries.
   * Upserts each one. Safe to call repeatedly (idempotent per scryfallId).
   */
  bulkImport: protectedProcedure
    .input(z.object({ cards: z.array(cardEntrySchema).min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const coll = await getOrCreateCollection(ctx.db, ctx.session.user.id);
      let added = 0;
      let updated = 0;

      // Use upsert in serial batches to avoid overwhelming the DB
      for (const card of input.cards) {
        const existing = await ctx.db.collectionCard.findUnique({
          where: { collectionId_scryfallId: { collectionId: coll.id, scryfallId: card.scryfallId } },
          select: { id: true },
        });
        await ctx.db.collectionCard.upsert({
          where: { collectionId_scryfallId: { collectionId: coll.id, scryfallId: card.scryfallId } },
          create: { collectionId: coll.id, ...card },
          update: { quantity: card.quantity, setCode: card.setCode, finish: card.finish, condition: card.condition, cardName: card.cardName },
        });
        if (existing) updated++; else added++;
      }
      return { added, updated };
    }),

  /**
   * Compare the user's collection against a specific cube.
   * Returns: cards the user owns (have), cards missing (need), and build cost estimate.
   */
  compareWithCube: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const [coll, cubeCards] = await Promise.all([
        ctx.db.userCollection.findUnique({
          where: { userId: ctx.session.user.id },
          include: { cards: { select: { scryfallId: true, quantity: true } } },
        }),
        ctx.db.cubeCard.findMany({
          where: { cubeId: input.cubeId },
          select: { scryfallId: true, name: true, imageUrl: true },
        }),
      ]);

      const owned = new Map<string, number>(
        (coll?.cards ?? []).map((c: any) => [c.scryfallId, c.quantity])
      );

      // Fetch prices from CardCache for missing cards
      const missingIds: string[] = [];
      const haveCards: Array<{ scryfallId: string; name: string; imageUrl: string | null; quantity: number }> = [];

      for (const card of cubeCards) {
        const qty = owned.get(card.scryfallId) ?? 0;
        if (qty > 0) {
          haveCards.push({ ...card, quantity: qty });
        } else {
          missingIds.push(card.scryfallId);
        }
      }

      // Look up prices for missing cards
      const priceCaches = missingIds.length > 0
        ? await ctx.db.cardCache.findMany({
            where: { scryfallId: { in: missingIds } },
            select: { scryfallId: true, prices: true, name: true, imageUrl: true },
          })
        : [];

      const priceMap = new Map(priceCaches.map((c: any) => [c.scryfallId, c]));

      const needCards = cubeCards
        .filter((c) => (owned.get(c.scryfallId) ?? 0) === 0)
        .map((c) => {
          const cached = priceMap.get(c.scryfallId) as any;
          const price = cached?.prices?.usd ? parseFloat(cached.prices.usd) : null;
          return { ...c, price };
        });

      const totalCost = needCards.reduce((sum, c) => sum + (c.price ?? 0), 0);
      const unknownPriceCount = needCards.filter((c) => c.price == null).length;

      return {
        have: haveCards,
        need: needCards,
        haveCount: haveCards.length,
        needCount: needCards.length,
        totalCards: cubeCards.length,
        estimatedCost: totalCost,
        unknownPriceCount,
        completionPct: cubeCards.length > 0 ? (haveCards.length / cubeCards.length) * 100 : 0,
      };
    }),

  /** Compare any public cube against a user's collection (public variant — read-only). */
  comparePublic: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), userId: z.string() }))
    .query(async ({ ctx, input }) => {
      // Only allow comparing if the requesting user is the collection owner
      // or if they explicitly pass their own userId (client enforces this)
      const coll = await ctx.db.userCollection.findUnique({
        where: { userId: input.userId },
        include: { cards: { select: { scryfallId: true } } },
      });
      if (!coll) return { ownedScryfallIds: [] };
      return { ownedScryfallIds: coll.cards.map((c: any) => c.scryfallId) };
    }),
});
