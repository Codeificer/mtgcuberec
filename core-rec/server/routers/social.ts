import { z } from 'zod';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';

export const socialRouter = createTRPCRouter({
  followUser: protectedProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if (input.userId === ctx.session.user.id) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Cannot follow yourself' });
      return ctx.db.userFollow.upsert({
        where: { followerId_followingId: { followerId: ctx.session.user.id, followingId: input.userId } },
        create: { followerId: ctx.session.user.id, followingId: input.userId },
        update: {},
      });
    }),

  unfollowUser: protectedProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.userFollow.deleteMany({ where: { followerId: ctx.session.user.id, followingId: input.userId } });
      return { success: true };
    }),

  followers: publicProcedure
    .input(z.object({ userId: z.string(), limit: z.number().int().default(20) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.userFollow.findMany({ where: { followingId: input.userId }, take: input.limit, orderBy: { createdAt: 'desc' } });
    }),

  following: publicProcedure
    .input(z.object({ userId: z.string(), limit: z.number().int().default(20) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.userFollow.findMany({ where: { followerId: input.userId }, take: input.limit, orderBy: { createdAt: 'desc' } });
    }),

  followCube: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.cubeFollow.upsert({
        where: { userId_cubeId: { userId: ctx.session.user.id, cubeId: input.cubeId } },
        create: { userId: ctx.session.user.id, cubeId: input.cubeId },
        update: {},
      });
    }),

  unfollowCube: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.cubeFollow.deleteMany({ where: { userId: ctx.session.user.id, cubeId: input.cubeId } });
      return { success: true };
    }),

  cubeFollowStats: publicProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const count = await ctx.db.cubeFollow.count({ where: { cubeId: input.cubeId } });
      const isFollowing = ctx.session?.user?.id
        ? !!(await ctx.db.cubeFollow.findUnique({ where: { userId_cubeId: { userId: ctx.session.user.id, cubeId: input.cubeId } } }))
        : false;
      return { count, isFollowing };
    }),

  rateCube: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid(), rating: z.number().int().min(1).max(5) }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.cubeRating.upsert({
        where: { userId_cubeId: { userId: ctx.session.user.id, cubeId: input.cubeId } },
        create: { userId: ctx.session.user.id, cubeId: input.cubeId, rating: input.rating },
        update: { rating: input.rating },
      });
    }),

  cubeRatingsSummary: publicProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const ratings = await ctx.db.cubeRating.findMany({ where: { cubeId: input.cubeId }, select: { rating: true } });
      const avg = ratings.length ? ratings.reduce((s: number, r: any) => s + r.rating, 0) / ratings.length : null;
      return { avg: avg ? parseFloat(avg.toFixed(2)) : null, count: ratings.length };
    }),

  reviewCube: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid(), title: z.string().max(200).optional(), content: z.string().min(1).max(5000), rating: z.number().int().min(1).max(5).optional() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.cubeReview.findFirst({ where: { cubeId: input.cubeId, userId: ctx.session.user.id } });
      if (existing) return ctx.db.cubeReview.update({ where: { id: existing.id }, data: input });
      return ctx.db.cubeReview.create({ data: { ...input, userId: ctx.session.user.id } });
    }),

  listReviews: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), limit: z.number().int().default(10), cursor: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const items = await ctx.db.cubeReview.findMany({
        where: { cubeId: input.cubeId },
        include: { replies: true },
        orderBy: { createdAt: 'desc' },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
      });
      const hasMore = items.length > input.limit;
      return { items: hasMore ? items.slice(0, -1) : items, nextCursor: hasMore ? items[items.length - 2]?.id ?? null : null };
    }),

  replyToReview: protectedProcedure
    .input(z.object({ reviewId: z.string().cuid(), content: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.cubeReviewReply.create({ data: { reviewId: input.reviewId, userId: ctx.session.user.id, content: input.content } });
    }),

  blockUser: protectedProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if (input.userId === ctx.session.user.id) throw new TRPCError({ code: 'BAD_REQUEST' });
      return ctx.db.userBlock.upsert({
        where: { blockerId_blockedId: { blockerId: ctx.session.user.id, blockedId: input.userId } },
        create: { blockerId: ctx.session.user.id, blockedId: input.userId },
        update: {},
      });
    }),

  unblockUser: protectedProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.userBlock.deleteMany({ where: { blockerId: ctx.session.user.id, blockedId: input.userId } });
      return { success: true };
    }),

  muteUser: protectedProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.userMute.upsert({
        where: { muterId_mutedId: { muterId: ctx.session.user.id, mutedId: input.userId } },
        create: { muterId: ctx.session.user.id, mutedId: input.userId },
        update: {},
      });
    }),

  unmuteUser: protectedProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.userMute.deleteMany({ where: { muterId: ctx.session.user.id, mutedId: input.userId } });
      return { success: true };
    }),

  reportContent: protectedProcedure
    .input(z.object({ contentType: z.string(), contentId: z.string(), reason: z.string().min(1).max(200), notes: z.string().max(1000).optional() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.contentReport.create({ data: { ...input, reporterId: ctx.session.user.id } });
    }),
});
