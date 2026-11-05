import { z } from 'zod';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';
import { createNotification } from '@/lib/notifications';

const leagueCreateSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(2000).optional(),
  rules: z.string().max(5000).optional(),
  cubeId: z.string().cuid().optional(),
  visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']).default('PUBLIC'),
  format: z.enum(['points', 'swiss', 'round_robin']).default('points'),
  scoringConfig: z
    .object({ win: z.number(), draw: z.number(), loss: z.number() })
    .default({ win: 3, draw: 1, loss: 0 }),
  maxPlayers: z.number().int().positive().optional(),
});

const seasonSchema = z.object({
  leagueId: z.string().cuid(),
  name: z.string().min(1).max(100),
  startDate: z.string().datetime(),
  endDate: z.string().datetime().optional(),
});

const matchResultSchema = z.object({
  matchId: z.string().cuid(),
  player1Wins: z.number().int().min(0),
  player2Wins: z.number().int().min(0),
  draws: z.number().int().min(0).default(0),
});

export const leaguesRouter = createTRPCRouter({
  list: publicProcedure
    .input(z.object({ cubeId: z.string().cuid().optional(), cursor: z.string().optional(), limit: z.number().int().min(1).max(50).default(20) }))
    .query(async ({ ctx, input }) => {
      const items = await ctx.db.league.findMany({
        where: { visibility: 'PUBLIC', ...(input.cubeId ? { cubeId: input.cubeId } : {}) },
        orderBy: { createdAt: 'desc' },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
        include: { organizer: { select: { id: true, name: true, image: true, slug: true } }, _count: { select: { members: true } } },
      });
      const hasMore = items.length > input.limit;
      return { items: hasMore ? items.slice(0, -1) : items, nextCursor: hasMore ? items[items.length - 2]?.id ?? null : null };
    }),

  get: publicProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const league = await ctx.db.league.findUnique({
        where: { id: input.id },
        include: {
          organizer: { select: { id: true, name: true, image: true, slug: true } },
          members: { include: { user: { select: { id: true, name: true, image: true, slug: true } } } },
          seasons: { orderBy: { createdAt: 'desc' }, take: 5 },
          announcements: { orderBy: { pinned: 'desc' }, take: 10 },
          _count: { select: { members: true } },
        },
      });
      if (!league) throw new TRPCError({ code: 'NOT_FOUND' });
      return league;
    }),

  create: protectedProcedure.input(leagueCreateSchema).mutation(async ({ ctx, input }) => {
    const { scoringConfig, ...rest } = input;
    return ctx.db.league.create({
      data: {
        ...rest,
        scoringConfig: scoringConfig as any,
        organizerId: ctx.session.user.id,
        inviteCode: Math.random().toString(36).slice(2, 10).toUpperCase(),
        members: { create: { userId: ctx.session.user.id, role: 'organizer' } },
      },
    });
  }),

  update: protectedProcedure
    .input(leagueCreateSchema.partial().extend({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const { id, scoringConfig, ...data } = input;
      const league = await ctx.db.league.findUnique({ where: { id }, select: { organizerId: true } });
      if (!league || league.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.league.update({ where: { id }, data: { ...data, ...(scoringConfig ? { scoringConfig: scoringConfig as any } : {}) } });
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const league = await ctx.db.league.findUnique({ where: { id: input.id }, select: { organizerId: true } });
      if (!league || league.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      await ctx.db.league.delete({ where: { id: input.id } });
      return { success: true };
    }),

  join: protectedProcedure
    .input(z.object({ leagueId: z.string().cuid().optional(), inviteCode: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      let leagueId = input.leagueId;
      if (input.inviteCode && !leagueId) {
        const l = await ctx.db.league.findUnique({ where: { inviteCode: input.inviteCode }, select: { id: true } });
        if (!l) throw new TRPCError({ code: 'NOT_FOUND', message: 'Invalid invite code' });
        leagueId = l.id;
      }
      if (!leagueId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Provide leagueId or inviteCode' });
      const existing = await ctx.db.leagueMember.findUnique({ where: { leagueId_userId: { leagueId, userId: ctx.session.user.id } } });
      if (existing) throw new TRPCError({ code: 'CONFLICT', message: 'Already a member' });
      return ctx.db.leagueMember.create({ data: { leagueId, userId: ctx.session.user.id } });
    }),

  leave: protectedProcedure
    .input(z.object({ leagueId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const league = await ctx.db.league.findUnique({ where: { id: input.leagueId }, select: { organizerId: true } });
      if (league?.organizerId === ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN', message: 'Organizer cannot leave' });
      await ctx.db.leagueMember.delete({ where: { leagueId_userId: { leagueId: input.leagueId, userId: ctx.session.user.id } } });
      return { success: true };
    }),

  createSeason: protectedProcedure.input(seasonSchema).mutation(async ({ ctx, input }) => {
    const league = await ctx.db.league.findUnique({ where: { id: input.leagueId }, select: { organizerId: true } });
    if (!league || league.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
    return ctx.db.leagueSeason.create({ data: { ...input, startDate: new Date(input.startDate), endDate: input.endDate ? new Date(input.endDate) : undefined } });
  }),

  getSeasons: publicProcedure
    .input(z.object({ leagueId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.leagueSeason.findMany({
        where: { leagueId: input.leagueId },
        orderBy: { startDate: 'desc' },
        include: { champion: true, _count: { select: { matches: true } } },
      });
    }),

  getStandings: publicProcedure
    .input(z.object({ seasonId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.leagueStanding.findMany({
        where: { seasonId: input.seasonId },
        orderBy: [{ matchPoints: 'desc' }, { mwp: 'desc' }, { gwp: 'desc' }],
      });
    }),

  scheduleMatch: protectedProcedure
    .input(z.object({ seasonId: z.string().cuid(), player1Id: z.string(), player2Id: z.string().optional(), scheduledAt: z.string().datetime().optional() }))
    .mutation(async ({ ctx, input }) => {
      const season = await ctx.db.leagueSeason.findUnique({ where: { id: input.seasonId }, include: { league: { select: { organizerId: true } } } });
      if (!season || season.league.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.leagueMatch.create({ data: { ...input, scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : undefined } });
    }),

  reportMatch: protectedProcedure.input(matchResultSchema).mutation(async ({ ctx, input }) => {
    const match = await ctx.db.leagueMatch.findUnique({ where: { id: input.matchId }, include: { season: { include: { league: true } } } });
    if (!match) throw new TRPCError({ code: 'NOT_FOUND' });
    const userId = ctx.session.user.id;
    const isOrganizer = match.season.league.organizerId === userId;
    const isPlayer = match.player1Id === userId || match.player2Id === userId;
    if (!isOrganizer && !isPlayer) throw new TRPCError({ code: 'FORBIDDEN' });
    const winnerId = input.player1Wins > input.player2Wins ? match.player1Id : input.player2Wins > input.player1Wins ? match.player2Id : null;
    const updated = await ctx.db.leagueMatch.update({
      where: { id: input.matchId },
      data: { ...input, winnerId: winnerId ?? undefined, playedAt: new Date(), status: isOrganizer ? 'confirmed' : 'pending' },
    });
    await recalcLeagueStandings(match.seasonId, ctx.db);
    return updated;
  }),

  confirmMatch: protectedProcedure
    .input(z.object({ matchId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const match = await ctx.db.leagueMatch.findUnique({ where: { id: input.matchId }, include: { season: { include: { league: true } } } });
      if (!match) throw new TRPCError({ code: 'NOT_FOUND' });
      const userId = ctx.session.user.id;
      if (match.player2Id !== userId && match.season.league.organizerId !== userId) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.leagueMatch.update({ where: { id: input.matchId }, data: { status: 'confirmed', confirmedAt: new Date() } });
    }),

  invite: protectedProcedure
    .input(z.object({ leagueId: z.string().cuid(), inviteeEmail: z.string().email().optional(), inviteeId: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const league = await ctx.db.league.findUnique({ where: { id: input.leagueId }, select: { organizerId: true } });
      if (!league || league.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      const inv = await ctx.db.leagueInvitation.create({
        data: { leagueId: input.leagueId, inviteeId: input.inviteeId, inviterEmail: input.inviteeEmail, expiresAt: new Date(Date.now() + 7 * 86400_000) },
      });
      if (input.inviteeId) {
        await createNotification({ userId: input.inviteeId, type: 'league_invite', title: 'League Invitation', body: 'You have been invited to join a league.', link: `/leagues/${input.leagueId}?token=${inv.token}` });
      }
      return inv;
    }),

  acceptInvitation: protectedProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const inv = await ctx.db.leagueInvitation.findUnique({ where: { token: input.token } });
      if (!inv || inv.status !== 'pending') throw new TRPCError({ code: 'NOT_FOUND', message: 'Invalid or expired invitation' });
      if (inv.expiresAt && inv.expiresAt < new Date()) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Invitation expired' });
      await ctx.db.leagueInvitation.update({ where: { token: input.token }, data: { status: 'accepted' } });
      const existing = await ctx.db.leagueMember.findUnique({ where: { leagueId_userId: { leagueId: inv.leagueId, userId: ctx.session.user.id } } });
      if (!existing) await ctx.db.leagueMember.create({ data: { leagueId: inv.leagueId, userId: ctx.session.user.id } });
      return { leagueId: inv.leagueId };
    }),

  announce: protectedProcedure
    .input(z.object({ leagueId: z.string().cuid(), title: z.string().min(1).max(200), body: z.string().min(1), pinned: z.boolean().default(false) }))
    .mutation(async ({ ctx, input }) => {
      const league = await ctx.db.league.findUnique({ where: { id: input.leagueId }, select: { organizerId: true } });
      if (!league || league.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.leagueAnnouncement.create({ data: { ...input, authorId: ctx.session.user.id } });
    }),

  awardChampion: protectedProcedure
    .input(z.object({ seasonId: z.string().cuid(), userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const season = await ctx.db.leagueSeason.findUnique({ where: { id: input.seasonId }, include: { league: { select: { organizerId: true } } } });
      if (!season || season.league.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      const champ = await ctx.db.leagueChampion.upsert({ where: { seasonId: input.seasonId }, create: { seasonId: input.seasonId, userId: input.userId }, update: { userId: input.userId } });
      await createNotification({ userId: input.userId, type: 'league_champion', title: '🏆 Season Champion!', body: 'You have been crowned season champion!', link: `/leagues/${season.leagueId}` });
      return champ;
    }),

  myLeagues: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.leagueMember.findMany({
      where: { userId: ctx.session.user.id },
      include: { league: { include: { _count: { select: { members: true } }, organizer: { select: { id: true, name: true, image: true } } } } },
    });
  }),
});

async function recalcLeagueStandings(seasonId: string, db: any) {
  const matches = await db.leagueMatch.findMany({ where: { seasonId, status: { in: ['confirmed', 'pending'] } } });
  const map = new Map<string, { wins: number; losses: number; draws: number; gw: number; gl: number; mp: number }>();
  const ensure = (id: string) => { if (!map.has(id)) map.set(id, { wins: 0, losses: 0, draws: 0, gw: 0, gl: 0, mp: 0 }); return map.get(id)!; };
  for (const m of matches) {
    const p1 = ensure(m.player1Id);
    const p2 = m.player2Id ? ensure(m.player2Id) : null;
    p1.gw += m.player1Wins; p1.gl += m.player2Wins;
    if (p2) { p2.gw += m.player2Wins; p2.gl += m.player1Wins; }
    if (m.winnerId === m.player1Id) { p1.wins++; p1.mp += 3; if (p2) p2.losses++; }
    else if (m.winnerId === m.player2Id) { if (p2) { p2.wins++; p2.mp += 3; } p1.losses++; }
    else { p1.draws++; p1.mp += 1; if (p2) { p2.draws++; p2.mp += 1; } }
  }
  for (const [userId, s] of map.entries()) {
    const totalG = s.gw + s.gl, totalM = s.wins + s.losses + s.draws;
    await db.leagueStanding.upsert({
      where: { seasonId_userId: { seasonId, userId } },
      create: { seasonId, userId, matchPoints: s.mp, wins: s.wins, losses: s.losses, draws: s.draws, gameWins: s.gw, gameLosses: s.gl, gwp: totalG > 0 ? s.gw / totalG : 0, mwp: totalM > 0 ? s.wins / totalM : 0 },
      update: { matchPoints: s.mp, wins: s.wins, losses: s.losses, draws: s.draws, gameWins: s.gw, gameLosses: s.gl, gwp: totalG > 0 ? s.gw / totalG : 0, mwp: totalM > 0 ? s.wins / totalM : 0 },
    });
  }
}
