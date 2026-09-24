import { z } from 'zod';
import { createTRPCRouter, publicProcedure, protectedProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';

export const draftAnalyticsRouter = createTRPCRouter({
  cubeSummary: publicProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cubeDraftAnalytics.findUnique({ where: { cubeId: input.cubeId } });
    }),

  cardStats: publicProcedure
    .input(z.object({
      cubeId: z.string().cuid(),
      sort: z.enum(['appearances', 'maindeckCount', 'firstPickCount', 'gamesWonMaindeck', 'trophyCount', 'sideboardCount', 'lastPickCount']).default('appearances'),
      order: z.enum(['asc', 'desc']).default('desc'),
      limit: z.number().int().min(1).max(200).default(50),
      cursor: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const items = await ctx.db.cardDraftAnalytics.findMany({
        where: { cubeId: input.cubeId },
        orderBy: { [input.sort]: input.order },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
      });
      const hasMore = items.length > input.limit;
      return { items: hasMore ? items.slice(0, -1) : items, nextCursor: hasMore ? items[items.length - 2]?.id ?? null : null };
    }),

  topPicked: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), limit: z.number().int().default(10) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cardDraftAnalytics.findMany({ where: { cubeId: input.cubeId }, orderBy: { firstPickCount: 'desc' }, take: input.limit });
    }),

  mostTrophied: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), limit: z.number().int().default(10) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cardDraftAnalytics.findMany({ where: { cubeId: input.cubeId }, orderBy: { trophyCount: 'desc' }, take: input.limit });
    }),

  highestWinRate: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), minGames: z.number().int().default(5), limit: z.number().int().default(10) }))
    .query(async ({ ctx, input }) => {
      const cards = await ctx.db.cardDraftAnalytics.findMany({ where: { cubeId: input.cubeId, gamesMaindeck: { gte: input.minGames } }, take: input.limit * 3 });
      return cards
        .map((c: any) => ({ ...c, winRate: c.gamesMaindeck > 0 ? c.gamesWonMaindeck / c.gamesMaindeck : 0 }))
        .sort((a: any, b: any) => b.winRate - a.winRate)
        .slice(0, input.limit);
    }),

  mostSideboarded: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), limit: z.number().int().default(10) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cardDraftAnalytics.findMany({ where: { cubeId: input.cubeId }, orderBy: { sideboardCount: 'desc' }, take: input.limit });
    }),

  cardsWithNoData: publicProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const [cubeCards, analyticsCards] = await Promise.all([
        ctx.db.cubeCard.findMany({ where: { cubeId: input.cubeId }, select: { scryfallId: true, name: true } }),
        ctx.db.cardDraftAnalytics.findMany({ where: { cubeId: input.cubeId }, select: { scryfallId: true } }),
      ]);
      const aSet = new Set(analyticsCards.map((c: any) => c.scryfallId));
      return cubeCards.filter((c: any) => !aSet.has(c.scryfallId));
    }),

  recompute: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({ where: { id: input.cubeId }, select: { ownerId: true } });
      if (!cube || cube.ownerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      const sessions = await ctx.db.draftSession.findMany({ where: { cubeId: input.cubeId, status: 'COMPLETED' }, include: { participants: true } });
      const totalDrafts = sessions.length;
      const totalPlayers = sessions.reduce((s: number, d: any) => s + d.participants.filter((p: any) => !p.isAI).length, 0);
      const uniqueIds = new Set(sessions.flatMap((d: any) => d.participants.filter((p: any) => p.userId && !p.isAI).map((p: any) => p.userId)));
      const avg = totalDrafts > 0 ? totalPlayers / totalDrafts : 0;
      await ctx.db.cubeDraftAnalytics.upsert({ where: { cubeId: input.cubeId }, create: { cubeId: input.cubeId, totalDrafts, totalPlayers, uniqueDrafters: uniqueIds.size, avgDraftSize: avg }, update: { totalDrafts, totalPlayers, uniqueDrafters: uniqueIds.size, avgDraftSize: avg, computedAt: new Date() } });
      return { totalDrafts, totalPlayers, uniqueDrafters: uniqueIds.size };
    }),
});
