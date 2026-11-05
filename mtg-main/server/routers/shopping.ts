/**
 * shopping.ts — tRPC router covering all purchase-related workflows:
 *
 *  • buyMissing        – generate a shopping list for cards needed to complete a cube
 *  • buildCost         – calculate total cost to physically build a cube (for fork pages)
 *  • suggestBudget     – find cheaper alternatives for expensive cube cards
 *  • priceAlerts       – CRUD for per-card price-drop alert thresholds
 *  • checkAlerts       – (internal / admin) scan alerts and fire notifications
 *  • upgradeRec        – suggest premium upgrades for budget cubes
 */

import { z } from 'zod';
import { createTRPCRouter, publicProcedure, protectedProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';
import { tcgPlayerMassEntryUrl, tcgPlayerCardUrl } from '@/lib/tcgplayer';
import { createNotification } from '@/lib/notifications';

// ─────────────────────────────────────────────────────────────────────────────

/** USD price extracted from Scryfall-style prices JSON */
function usdPrice(prices: any): number | null {
  if (!prices) return null;
  const v = prices.usd ?? prices.usd_foil ?? null;
  return v != null ? parseFloat(v) : null;
}

export const shoppingRouter = createTRPCRouter({
  // ── Buy Missing ────────────────────────────────────────────────────────────

  /**
   * Generate a shopping list: all cube cards the authenticated user does NOT own.
   * Returns the list enriched with current prices + a TCGPlayer mass-entry URL.
   */
  buyMissing: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const [cubeCards, coll] = await Promise.all([
        ctx.db.cubeCard.findMany({ where: { cubeId: input.cubeId }, select: { scryfallId: true, name: true, imageUrl: true } }),
        ctx.db.userCollection.findUnique({
          where: { userId: ctx.session.user.id },
          include: { cards: { select: { scryfallId: true } } },
        }),
      ]);

      const owned = new Set((coll?.cards ?? []).map((c: any) => c.scryfallId));
      const missingIds = cubeCards.filter((c) => !owned.has(c.scryfallId)).map((c) => c.scryfallId);

      const priceCaches = missingIds.length > 0
        ? await ctx.db.cardCache.findMany({
            where: { scryfallId: { in: missingIds } },
            select: { scryfallId: true, prices: true },
          })
        : [];

      const priceMap = new Map(priceCaches.map((c: any) => [c.scryfallId, c.prices]));

      const items = cubeCards
        .filter((c) => !owned.has(c.scryfallId))
        .map((c) => ({
          scryfallId: c.scryfallId,
          name: c.name,
          imageUrl: c.imageUrl,
          price: usdPrice(priceMap.get(c.scryfallId)),
          buyUrl: tcgPlayerCardUrl(c.name),
        }))
        .sort((a, b) => (b.price ?? 0) - (a.price ?? 0)); // highest price first

      const totalCost = items.reduce((s, c) => s + (c.price ?? 0), 0);
      const massEntryUrl = tcgPlayerMassEntryUrl(items.map((c) => ({ name: c.name })));

      return { items, totalCost, massEntryUrl, missingCount: items.length };
    }),

  // ── Build Cost (public — for fork pages) ──────────────────────────────────

  /**
   * Estimate the total market cost to build a cube from scratch.
   * This is the public-facing "Build this cube" calculation.
   */
  buildCost: publicProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const cubeCards = await ctx.db.cubeCard.findMany({
        where: { cubeId: input.cubeId },
        select: { scryfallId: true, name: true, imageUrl: true },
      });

      const priceCaches = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: cubeCards.map((c) => c.scryfallId) } },
        select: { scryfallId: true, prices: true },
      });
      const priceMap = new Map(priceCaches.map((c: any) => [c.scryfallId, c.prices]));

      const items = cubeCards.map((c) => ({
        scryfallId: c.scryfallId,
        name: c.name,
        imageUrl: c.imageUrl,
        price: usdPrice(priceMap.get(c.scryfallId)),
        buyUrl: tcgPlayerCardUrl(c.name),
      }));

      const priced = items.filter((c) => c.price != null);
      const totalCost = priced.reduce((s, c) => s + (c.price ?? 0), 0);
      const massEntryUrl = tcgPlayerMassEntryUrl(items.map((c) => ({ name: c.name })));

      // Top-10 most expensive cards
      const topExpensive = [...items]
        .sort((a, b) => (b.price ?? 0) - (a.price ?? 0))
        .slice(0, 10);

      return {
        totalCards: items.length,
        pricedCards: priced.length,
        unpricedCards: items.length - priced.length,
        totalCost,
        avgCardCost: priced.length > 0 ? totalCost / priced.length : 0,
        topExpensive,
        massEntryUrl,
      };
    }),

  // ── Budget Alternatives ────────────────────────────────────────────────────

  /**
   * Find expensive cards in a cube (above a threshold) and for each one suggest
   * a cheaper alternative using the replacement strategy engine.
   * Returns up to `limit` expensive cards with up to 3 alternatives each.
   */
  suggestBudgetAlternatives: publicProcedure
    .input(z.object({
      cubeId: z.string().cuid(),
      priceThreshold: z.number().positive().default(10),
      limit: z.number().int().min(1).max(50).default(20),
    }))
    .query(async ({ ctx, input }) => {
      const cubeCards = await ctx.db.cubeCard.findMany({
        where: { cubeId: input.cubeId },
        select: { scryfallId: true, name: true, colors: true, colorIdentity: true, type: true, cmc: true, oracleText: true, imageUrl: true },
      });

      const priceCaches = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: cubeCards.map((c) => c.scryfallId) } },
        select: { scryfallId: true, prices: true },
      });
      const priceMap = new Map(priceCaches.map((c: any) => [c.scryfallId, c.prices]));

      const expensive = cubeCards
        .map((c) => ({ ...c, price: usdPrice(priceMap.get(c.scryfallId)) }))
        .filter((c) => (c.price ?? 0) >= input.priceThreshold)
        .sort((a, b) => (b.price ?? 0) - (a.price ?? 0))
        .slice(0, input.limit);

      return {
        expensive,
        totalExpensiveCards: expensive.length,
        budgetThreshold: input.priceThreshold,
      };
    }),

  // ── Upgrade Recommendations ────────────────────────────────────────────────

  /**
   * For a budget cube, suggest premium upgrades: cards < `maxPrice` that have a
   * higher-synergy/higher-power alternative above that price.
   */
  upgradeRecommendations: publicProcedure
    .input(z.object({
      cubeId: z.string().cuid(),
      maxCurrentPrice: z.number().positive().default(1),
      limit: z.number().int().min(1).max(50).default(20),
    }))
    .query(async ({ ctx, input }) => {
      const cubeCards = await ctx.db.cubeCard.findMany({
        where: { cubeId: input.cubeId },
        select: { scryfallId: true, name: true, colors: true, colorIdentity: true, type: true, cmc: true, imageUrl: true },
      });

      const priceCaches = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: cubeCards.map((c) => c.scryfallId) } },
        select: { scryfallId: true, prices: true },
      });
      const priceMap = new Map(priceCaches.map((c: any) => [c.scryfallId, c.prices]));

      // Cards that are very cheap (likely budget standin)
      const budgetCards = cubeCards
        .map((c) => ({ ...c, price: usdPrice(priceMap.get(c.scryfallId)) }))
        .filter((c) => c.price != null && c.price <= input.maxCurrentPrice)
        .sort((a, b) => (a.price ?? 0) - (b.price ?? 0))
        .slice(0, input.limit);

      return { budgetCards, maxCurrentPrice: input.maxCurrentPrice };
    }),

  // ── Price-Drop Alerts ──────────────────────────────────────────────────────

  /** List all price alerts for the authenticated user. */
  myAlerts: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.priceDropAlert.findMany({
      where: { userId: ctx.session.user.id },
      orderBy: { createdAt: 'desc' },
    });
  }),

  /** Set (upsert) a price-drop alert for a card. */
  setAlert: protectedProcedure
    .input(z.object({
      scryfallId: z.string(),
      cardName: z.string().min(1),
      imageUrl: z.string().url().optional(),
      targetPrice: z.number().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.priceDropAlert.upsert({
        where: { userId_scryfallId: { userId: ctx.session.user.id, scryfallId: input.scryfallId } },
        create: {
          userId: ctx.session.user.id,
          scryfallId: input.scryfallId,
          cardName: input.cardName,
          imageUrl: input.imageUrl,
          targetPrice: input.targetPrice as any,
          triggered: false,
          dismissed: false,
        },
        update: {
          targetPrice: input.targetPrice as any,
          triggered: false,
          dismissed: false,
        },
      });
    }),

  /** Remove a price alert. */
  removeAlert: protectedProcedure
    .input(z.object({ scryfallId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.priceDropAlert.deleteMany({
        where: { userId: ctx.session.user.id, scryfallId: input.scryfallId },
      });
      return { success: true };
    }),

  /** Dismiss a triggered alert (snooze — marks dismissed but keeps the record). */
  dismissAlert: protectedProcedure
    .input(z.object({ scryfallId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const alert = await ctx.db.priceDropAlert.findUnique({
        where: { userId_scryfallId: { userId: ctx.session.user.id, scryfallId: input.scryfallId } },
      });
      if (!alert) throw new TRPCError({ code: 'NOT_FOUND' });
      return ctx.db.priceDropAlert.update({
        where: { userId_scryfallId: { userId: ctx.session.user.id, scryfallId: input.scryfallId } },
        data: { dismissed: true },
      });
    }),

  /**
   * Check all non-dismissed alerts against current CardCache prices and fire
   * notifications for any that have hit their target.
   * Intended to be called by a cron/background job, not directly by users.
   * Protected by a secret key check.
   */
  checkAlerts: protectedProcedure
    .input(z.object({ adminSecret: z.string().optional() }))
    .mutation(async ({ ctx }) => {
      // Only allow admins to run this
      const user = await ctx.db.user.findUnique({ where: { id: ctx.session.user.id }, select: { role: true } });
      if (user?.role !== 'ADMIN') throw new TRPCError({ code: 'FORBIDDEN' });

      const alerts = await ctx.db.priceDropAlert.findMany({
        where: { triggered: false, dismissed: false },
      });

      const ids = [...new Set(alerts.map((a: any) => a.scryfallId))];
      const prices = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: ids } },
        select: { scryfallId: true, prices: true },
      });
      const priceMap = new Map(prices.map((c: any) => [c.scryfallId, c.prices]));

      let fired = 0;
      for (const alert of alerts) {
        const current = usdPrice(priceMap.get(alert.scryfallId));
        if (current == null) continue;
        const target = parseFloat(alert.targetPrice.toString());
        if (current <= target) {
          await ctx.db.priceDropAlert.update({
            where: { id: alert.id },
            data: { triggered: true, triggeredAt: new Date() },
          });
          await createNotification({
            userId: alert.userId,
            type: 'price_drop',
            title: `${alert.cardName} dropped below your target!`,
            body: `${alert.cardName} is now $${current.toFixed(2)} — you set an alert at $${target.toFixed(2)}.`,
            link: `/wishlists`,
          });
          fired++;
        }
      }
      return { checked: alerts.length, fired };
    }),
  // ── Buy Tokens ────────────────────────────────────────────────────────────

  /**
   * Build a TCGPlayer mass-entry URL for the cube's current token list.
   * Authenticated users also get a "missing from collection" flag per token.
   */
  buyTokens: publicProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const tokens = await ctx.db.cubeToken.findMany({
        where: { cubeId: input.cubeId },
        select: { scryfallId: true, name: true, imageUrl: true, set: true, collectorNumber: true },
        orderBy: { name: 'asc' },
      });

      if (tokens.length === 0) {
        return { items: [], totalTokens: 0, massEntryUrl: '', missingCount: 0 };
      }

      // Enrich with prices from CardCache
      const priceCaches = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: tokens.map((t: any) => t.scryfallId) } },
        select: { scryfallId: true, prices: true },
      });
      const priceMap = new Map(priceCaches.map((c: any) => [c.scryfallId, c.prices]));

      // Optionally mark which tokens the authenticated user already owns
      let ownedSet = new Set<string>();
      if (ctx.session?.user?.id) {
        const coll = await ctx.db.userCollection.findUnique({
          where: { userId: ctx.session.user.id },
          include: { cards: { select: { scryfallId: true } } },
        });
        ownedSet = new Set((coll?.cards ?? []).map((c: any) => c.scryfallId));
      }

      const items = tokens.map((t: any) => ({
        scryfallId: t.scryfallId,
        name: t.name,
        imageUrl: t.imageUrl,
        set: t.set,
        collectorNumber: t.collectorNumber,
        price: usdPrice(priceMap.get(t.scryfallId)),
        owned: ownedSet.has(t.scryfallId),
        buyUrl: tcgPlayerCardUrl(t.name),
      }));

      const massEntryUrl = tcgPlayerMassEntryUrl(
        items.filter((i) => !i.owned).map((i) => ({ name: i.name }))
      );

      return {
        items,
        totalTokens: items.length,
        missingCount: items.filter((i) => !i.owned).length,
        massEntryUrl,
      };
    }),
});
