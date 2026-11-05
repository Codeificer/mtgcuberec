import { z } from 'zod';
import { createTRPCRouter, protectedProcedure, publicProcedure, adminProcedure } from '@/server/trpc';

/** XP-to-level formula: level = floor(1 + sqrt(xp / 50)) */
export function levelFromXP(xp: number): number {
  return Math.max(1, Math.floor(1 + Math.sqrt(xp / 50)));
}

/**
 * Award an achievement to a user and grant XP.
 * Safe to call multiple times: returns false if already earned.
 */
export async function checkAndAward(userId: string, slug: string, db: any, progressValue?: number): Promise<boolean> {
  const def = await db.achievementDef.findUnique({ where: { slug, isActive: true } });
  if (!def) return false;
  const existing = await db.userAchievement.findUnique({ where: { userId_achievementId: { userId, achievementId: def.id } } });
  if (existing) return false;
  await db.userAchievement.create({ data: { userId, achievementId: def.id, progressValue } });
  const curr = await db.userXP.findUnique({ where: { userId } });
  const newXP = (curr?.totalXP ?? 0) + def.xpValue;
  await db.userXP.upsert({ where: { userId }, create: { userId, totalXP: newXP, level: levelFromXP(newXP) }, update: { totalXP: newXP, level: levelFromXP(newXP) } });
  return true;
}

export const achievementsRouter = createTRPCRouter({
  listDefs: publicProcedure
    .input(z.object({ category: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.achievementDef.findMany({ where: { isActive: true, ...(input.category ? { category: input.category } : {}) }, orderBy: [{ category: 'asc' }, { xpValue: 'asc' }] });
    }),

  myAchievements: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.userAchievement.findMany({ where: { userId: ctx.session.user.id }, include: { achievement: true }, orderBy: { earnedAt: 'desc' } });
  }),

  userAchievements: publicProcedure
    .input(z.object({ userId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.userAchievement.findMany({ where: { userId: input.userId }, include: { achievement: true }, orderBy: { earnedAt: 'desc' } });
    }),

  myXP: protectedProcedure.query(async ({ ctx }) => {
    const xp = await ctx.db.userXP.findUnique({ where: { userId: ctx.session.user.id } });
    return xp ?? { userId: ctx.session.user.id, totalXP: 0, level: 1 };
  }),

  userXP: publicProcedure
    .input(z.object({ userId: z.string() }))
    .query(async ({ ctx, input }) => {
      const xp = await ctx.db.userXP.findUnique({ where: { userId: input.userId } });
      return xp ?? { userId: input.userId, totalXP: 0, level: 1 };
    }),

  listChallenges: publicProcedure
    .input(z.object({ category: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.challenge.findMany({ where: { isActive: true, ...(input.category ? { category: input.category } : {}) }, orderBy: { createdAt: 'desc' } });
    }),

  myChallenges: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.userChallengeProgress.findMany({ where: { userId: ctx.session.user.id }, include: { challenge: true } });
  }),

  leaderboard: publicProcedure
    .input(z.object({ limit: z.number().int().min(1).max(100).default(20) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.userXP.findMany({ orderBy: { totalXP: 'desc' }, take: input.limit });
    }),

  upsertDef: adminProcedure
    .input(z.object({
      slug: z.string().min(1),
      name: z.string().min(1),
      description: z.string(),
      tier: z.enum(['bronze', 'silver', 'gold', 'platinum']).default('bronze'),
      category: z.enum(['cube_building', 'drafting', 'community', 'competitive', 'special']).default('drafting'),
      xpValue: z.number().int().positive().default(10),
      threshold: z.number().int().positive().optional(),
      iconUrl: z.string().url().optional(),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.achievementDef.upsert({ where: { slug: input.slug }, create: input, update: input });
    }),

  /** Grant an achievement to a specific user by user email/id and achievement slug. */
  awardToUser: adminProcedure
    .input(z.object({
      userIdentifier: z.string().min(1), // email or userId
      achievementSlug: z.string().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      // Resolve user by email or id
      const user = await ctx.db.user.findFirst({
        where: { OR: [{ email: input.userIdentifier }, { id: input.userIdentifier }] },
        select: { id: true, name: true, email: true },
      });
      if (!user) throw new Error('User not found');
      const awarded = await checkAndAward(user.id, input.achievementSlug, ctx.db);
      return { user, awarded };
    }),

  /** Revoke an achievement from a user. */
  revokeFromUser: adminProcedure
    .input(z.object({
      userIdentifier: z.string().min(1),
      achievementSlug: z.string().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const user = await ctx.db.user.findFirst({
        where: { OR: [{ email: input.userIdentifier }, { id: input.userIdentifier }] },
        select: { id: true },
      });
      if (!user) throw new Error('User not found');
      const def = await ctx.db.achievementDef.findUnique({ where: { slug: input.achievementSlug } });
      if (!def) throw new Error('Achievement not found');
      const result = await ctx.db.userAchievement.deleteMany({
        where: { userId: user.id, achievementId: def.id },
      });
      // Deduct XP if it was awarded
      if (result.count > 0) {
        const curr = await ctx.db.userXP.findUnique({ where: { userId: user.id } });
        if (curr) {
          const newXP = Math.max(0, curr.totalXP - def.xpValue);
          await ctx.db.userXP.update({ where: { userId: user.id }, data: { totalXP: newXP, level: levelFromXP(newXP) } });
        }
      }
      return { revoked: result.count > 0 };
    }),

  /** Search users by name or email (for the admin award UI). */
  searchUsers: adminProcedure
    .input(z.object({ query: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.user.findMany({
        where: {
          OR: [
            { name: { contains: input.query, mode: 'insensitive' } },
            { email: { contains: input.query, mode: 'insensitive' } },
          ],
        },
        select: { id: true, name: true, email: true, image: true },
        take: 10,
      });
    }),

  upsertChallenge: adminProcedure
    .input(z.object({
      slug: z.string().min(1),
      name: z.string().min(1),
      description: z.string(),
      category: z.string().default('draft'),
      xpReward: z.number().int().positive().default(50),
      threshold: z.number().int().positive().optional(),
      startDate: z.string().datetime().optional(),
      endDate: z.string().datetime().optional(),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const data = { ...input, startDate: input.startDate ? new Date(input.startDate) : undefined, endDate: input.endDate ? new Date(input.endDate) : undefined };
      return ctx.db.challenge.upsert({ where: { slug: input.slug }, create: data, update: data });
    }),
});
