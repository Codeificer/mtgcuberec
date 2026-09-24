import { z } from 'zod';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';

const tournamentCreateSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(2000).optional(),
  cubeId: z.string().cuid().optional(),
  leagueId: z.string().cuid().optional(),
  format: z.enum(['SWISS', 'SINGLE_ELIMINATION', 'DOUBLE_ELIMINATION', 'ROUND_ROBIN', 'TEAM', 'CUSTOM']).default('SWISS'),
  visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']).default('PUBLIC'),
  maxPlayers: z.number().int().positive().optional(),
  playoffCutoff: z.number().int().positive().optional(),
  playoffFormat: z.enum(['top4', 'top8', 'none']).default('top8'),
  pairingMethod: z.enum(['auto_swiss', 'manual', 'random']).default('auto_swiss'),
  startDate: z.string().datetime().optional(),
});

const matchResultSchema = z.object({
  matchId: z.string().cuid(),
  player1Wins: z.number().int().min(0),
  player2Wins: z.number().int().min(0),
  draws: z.number().int().min(0).default(0),
});

export const tournamentsRouter = createTRPCRouter({
  list: publicProcedure
    .input(z.object({ cubeId: z.string().cuid().optional(), limit: z.number().int().default(20), cursor: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const items = await ctx.db.tournament.findMany({
        where: { visibility: 'PUBLIC', ...(input.cubeId ? { cubeId: input.cubeId } : {}) },
        orderBy: { createdAt: 'desc' },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
        include: { organizer: { select: { id: true, name: true, image: true, slug: true } }, _count: { select: { players: true } } },
      });
      const hasMore = items.length > input.limit;
      return { items: hasMore ? items.slice(0, -1) : items, nextCursor: hasMore ? items[items.length - 2]?.id ?? null : null };
    }),

  get: publicProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const t = await ctx.db.tournament.findUnique({
        where: { id: input.id },
        include: {
          organizer: { select: { id: true, name: true, image: true, slug: true } },
          players: true,
          rounds: { include: { matches: true }, orderBy: { roundNumber: 'asc' } },
          standings: { orderBy: [{ matchPoints: 'desc' }, { mwp: 'desc' }] },
        },
      });
      if (!t) throw new TRPCError({ code: 'NOT_FOUND' });
      return t;
    }),

  create: protectedProcedure.input(tournamentCreateSchema).mutation(async ({ ctx, input }) => {
    return ctx.db.tournament.create({
      data: { ...input, organizerId: ctx.session.user.id, startDate: input.startDate ? new Date(input.startDate) : undefined },
    });
  }),

  update: protectedProcedure
    .input(tournamentCreateSchema.partial().extend({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const t = await ctx.db.tournament.findUnique({ where: { id }, select: { organizerId: true } });
      if (!t || t.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.tournament.update({ where: { id }, data: { ...data, startDate: data.startDate ? new Date(data.startDate) : undefined } });
    }),

  register: protectedProcedure
    .input(z.object({ tournamentId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const t = await ctx.db.tournament.findUnique({ where: { id: input.tournamentId }, select: { status: true, maxPlayers: true, _count: { select: { players: true } } } });
      if (!t) throw new TRPCError({ code: 'NOT_FOUND' });
      if (t.status !== 'UPCOMING' && t.status !== 'REGISTRATION') throw new TRPCError({ code: 'BAD_REQUEST', message: 'Registration closed' });
      if (t.maxPlayers && t._count.players >= t.maxPlayers) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Tournament full' });
      return ctx.db.tournamentPlayer.create({ data: { tournamentId: input.tournamentId, userId: ctx.session.user.id } });
    }),

  drop: protectedProcedure
    .input(z.object({ tournamentId: z.string().cuid(), playerId: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const t = await ctx.db.tournament.findUnique({ where: { id: input.tournamentId }, select: { organizerId: true } });
      const targetId = input.playerId ?? ctx.session.user.id;
      if (targetId !== ctx.session.user.id && t?.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      const player = await ctx.db.tournamentPlayer.findFirst({ where: { tournamentId: input.tournamentId, userId: targetId } });
      if (!player) throw new TRPCError({ code: 'NOT_FOUND' });
      return ctx.db.tournamentPlayer.update({ where: { id: player.id }, data: { dropped: true, droppedAt: new Date() } });
    }),

  addGuestPlayer: protectedProcedure
    .input(z.object({ tournamentId: z.string().cuid(), guestName: z.string().min(1).max(80) }))
    .mutation(async ({ ctx, input }) => {
      const t = await ctx.db.tournament.findUnique({ where: { id: input.tournamentId }, select: { organizerId: true } });
      if (!t || t.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.tournamentPlayer.create({ data: { tournamentId: input.tournamentId, guestName: input.guestName } });
    }),

  startRound: protectedProcedure
    .input(z.object({ tournamentId: z.string().cuid(), roundType: z.string().default('swiss') }))
    .mutation(async ({ ctx, input }) => {
      const t = await ctx.db.tournament.findUnique({ where: { id: input.tournamentId }, select: { organizerId: true, pairingMethod: true } });
      if (!t || t.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      const lastRound = await ctx.db.tournamentRound.findFirst({ where: { tournamentId: input.tournamentId }, orderBy: { roundNumber: 'desc' } });
      const roundNumber = (lastRound?.roundNumber ?? 0) + 1;
      const round = await ctx.db.tournamentRound.create({ data: { tournamentId: input.tournamentId, roundNumber, roundType: input.roundType, status: 'ACTIVE', pairingsAt: new Date() } });
      const players = await ctx.db.tournamentPlayer.findMany({ where: { tournamentId: input.tournamentId, dropped: false } });
      const shuffled = [...players].sort(() => Math.random() - 0.5);
      for (let i = 0; i < shuffled.length; i += 2) {
        const p1 = shuffled[i]!.userId;
        const p2 = shuffled[i + 1]?.userId ?? null;
        await ctx.db.tournamentMatch.create({ data: { roundId: round.id, player1Id: p1, player2Id: p2, isBye: !p2, tableNumber: Math.floor(i / 2) + 1 } });
      }
      await ctx.db.tournament.update({ where: { id: input.tournamentId }, data: { status: 'IN_PROGRESS' } });
      return round;
    }),

  reportMatch: protectedProcedure.input(matchResultSchema).mutation(async ({ ctx, input }) => {
    const match = await ctx.db.tournamentMatch.findUnique({ where: { id: input.matchId }, include: { round: { select: { tournamentId: true } } } });
    if (!match) throw new TRPCError({ code: 'NOT_FOUND' });
    const t = await ctx.db.tournament.findUnique({ where: { id: match.round.tournamentId }, select: { organizerId: true } });
    const userId = ctx.session.user.id;
    const isOrganizer = t?.organizerId === userId;
    const isPlayer = match.player1Id === userId || match.player2Id === userId;
    if (!isOrganizer && !isPlayer) throw new TRPCError({ code: 'FORBIDDEN' });
    const winnerId = input.player1Wins > input.player2Wins ? match.player1Id : input.player2Wins > input.player1Wins ? match.player2Id : null;
    const updated = await ctx.db.tournamentMatch.update({ where: { id: input.matchId }, data: { ...input, winnerId: winnerId ?? undefined, status: isOrganizer ? 'confirmed' : 'reported' } });
    await recalcTournamentStandings(match.round.tournamentId, ctx.db);
    return updated;
  }),

  confirmMatch: protectedProcedure
    .input(z.object({ matchId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const match = await ctx.db.tournamentMatch.findUnique({ where: { id: input.matchId }, include: { round: { select: { tournamentId: true } } } });
      if (!match) throw new TRPCError({ code: 'NOT_FOUND' });
      const t = await ctx.db.tournament.findUnique({ where: { id: match.round.tournamentId }, select: { organizerId: true } });
      if (match.player2Id !== ctx.session.user.id && t?.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.tournamentMatch.update({ where: { id: input.matchId }, data: { status: 'confirmed', confirmedAt: new Date() } });
    }),

  completeRound: protectedProcedure
    .input(z.object({ roundId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const round = await ctx.db.tournamentRound.findUnique({ where: { id: input.roundId }, include: { tournament: { select: { organizerId: true } } } });
      if (!round || round.tournament.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.tournamentRound.update({ where: { id: input.roundId }, data: { status: 'COMPLETED', completedAt: new Date() } });
    }),

  completeTournament: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const t = await ctx.db.tournament.findUnique({ where: { id: input.id }, select: { organizerId: true } });
      if (!t || t.organizerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.tournament.update({ where: { id: input.id }, data: { status: 'COMPLETED', endDate: new Date() } });
    }),

  getStandings: publicProcedure
    .input(z.object({ tournamentId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.tournamentStanding.findMany({ where: { tournamentId: input.tournamentId }, orderBy: [{ matchPoints: 'desc' }, { mwp: 'desc' }] });
    }),

  myTournaments: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.tournamentPlayer.findMany({
      where: { userId: ctx.session.user.id },
      include: { tournament: { select: { id: true, name: true, status: true, format: true, startDate: true } } },
      orderBy: { joinedAt: 'desc' },
    });
  }),
});

async function recalcTournamentStandings(tournamentId: string, db: any) {
  const rounds = await db.tournamentRound.findMany({ where: { tournamentId }, include: { matches: true } });
  const map = new Map<string, { wins: number; losses: number; draws: number; gw: number; gl: number; mp: number }>();
  const ensure = (id: string) => { if (!map.has(id)) map.set(id, { wins: 0, losses: 0, draws: 0, gw: 0, gl: 0, mp: 0 }); return map.get(id)!; };
  for (const round of rounds) {
    for (const m of round.matches) {
      if (!m.player1Id) continue;
      const p1 = ensure(m.player1Id);
      const p2 = m.player2Id ? ensure(m.player2Id) : null;
      p1.gw += m.player1Wins; p1.gl += m.player2Wins;
      if (p2) { p2.gw += m.player2Wins; p2.gl += m.player1Wins; }
      if (m.isBye) { p1.wins++; p1.mp += 3; continue; }
      if (m.winnerId === m.player1Id) { p1.wins++; p1.mp += 3; if (p2) p2.losses++; }
      else if (m.winnerId === m.player2Id) { if (p2) { p2.wins++; p2.mp += 3; } p1.losses++; }
      else { p1.draws++; p1.mp += 1; if (p2) { p2.draws++; p2.mp += 1; } }
    }
  }
  for (const [userId, s] of map.entries()) {
    const tG = s.gw + s.gl, tM = s.wins + s.losses + s.draws;
    await db.tournamentStanding.upsert({
      where: { tournamentId_userId: { tournamentId, userId } },
      create: { tournamentId, userId, matchPoints: s.mp, wins: s.wins, losses: s.losses, draws: s.draws, gameWins: s.gw, gameLosses: s.gl, gwp: tG > 0 ? s.gw / tG : 0, mwp: tM > 0 ? s.wins / tM : 0 },
      update: { matchPoints: s.mp, wins: s.wins, losses: s.losses, draws: s.draws, gameWins: s.gw, gameLosses: s.gl, gwp: tG > 0 ? s.gw / tG : 0, mwp: tM > 0 ? s.wins / tM : 0 },
    });
  }
}
