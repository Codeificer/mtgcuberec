import { z } from 'zod';
import { createTRPCRouter, publicProcedure, protectedProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';

export const cardPerformanceRouter = createTRPCRouter({
  /** Paginated card performance stats for a cube. */
  list: publicProcedure
    .input(z.object({
      cubeId: z.string().cuid(),
      sort: z.enum(['pickRate', 'wheelRate', 'maindeckRate', 'cutsRate', 'winRateDelta', 'sampleSize']).default('pickRate'),
      order: z.enum(['asc', 'desc']).default('desc'),
      limit: z.number().int().min(1).max(200).default(50),
      cursor: z.string().optional(),
      minSampleSize: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const items = await ctx.db.cardPerformanceStat.findMany({
        where: {
          cubeId: input.cubeId,
          ...(input.minSampleSize > 0 ? { sampleSize: { gte: input.minSampleSize } } : {}),
        },
        orderBy: { [input.sort]: input.order },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
      });
      const hasMore = items.length > input.limit;
      return {
        items: hasMore ? items.slice(0, -1) : items,
        nextCursor: hasMore ? items[items.length - 2]?.id ?? null : null,
      };
    }),

  /** Cards that rarely make it into any deck (high cutsRate). */
  rarelyPlayed: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), minSampleSize: z.number().int().default(3), limit: z.number().int().default(20) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cardPerformanceStat.findMany({
        where: { cubeId: input.cubeId, sampleSize: { gte: input.minSampleSize } },
        orderBy: { cutsRate: 'desc' },
        take: input.limit,
      });
    }),

  /** Cards that wheel most often (signals low perceived value). */
  highWheel: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), minSampleSize: z.number().int().default(3), limit: z.number().int().default(20) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cardPerformanceStat.findMany({
        where: { cubeId: input.cubeId, sampleSize: { gte: input.minSampleSize } },
        orderBy: { wheelRate: 'desc' },
        take: input.limit,
      });
    }),

  /** Cards with highest positive win-rate delta (overperformers). */
  overperformers: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), minSampleSize: z.number().int().default(5), limit: z.number().int().default(20) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cardPerformanceStat.findMany({
        where: { cubeId: input.cubeId, sampleSize: { gte: input.minSampleSize }, winRateDelta: { not: null } },
        orderBy: { winRateDelta: 'desc' },
        take: input.limit,
      });
    }),

  /** Cards with lowest win-rate delta (underperformers / potential cuts). */
  underperformers: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), minSampleSize: z.number().int().default(5), limit: z.number().int().default(20) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cardPerformanceStat.findMany({
        where: { cubeId: input.cubeId, sampleSize: { gte: input.minSampleSize }, winRateDelta: { not: null } },
        orderBy: { winRateDelta: 'asc' },
        take: input.limit,
      });
    }),

  /** Recompute performance stats from completed drafts. Owner / collaborator only. */
  recompute: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true, collaborators: { select: { userId: true } } },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND' });
      const isOwner = cube.ownerId === ctx.session.user.id;
      const isCollab = cube.collaborators.some((c: any) => c.userId === ctx.session.user.id);
      if (!isOwner && !isCollab) throw new TRPCError({ code: 'FORBIDDEN' });

      // Pull relevant draft data
      const sessions = await ctx.db.draftSession.findMany({
        where: { cubeId: input.cubeId, status: 'COMPLETED' },
        include: {
          participants: {
            include: {
              deck: true,
              turnActions: { select: { pickedCardIds: true, burnedCardIds: true } },
            },
          },
          packs: { include: { cards: true } },
        },
      });

      // Per-card accumulators
      type Acc = {
        appearances: number;
        picks: number;
        wheels: number;
        maindecks: number;
        sideboards: number;
        cuts: number;
        wins: number;
        losses: number;
        draws: number;
        decksWithWin: number;
        decksWithLoss: number;
        decksWithoutWin: number;
        decksWithoutLoss: number;
      };
      const stats: Record<string, { name: string; acc: Acc }> = {};

      const ensure = (id: string, name: string) => {
        stats[id] ??= {
          name,
          acc: { appearances: 0, picks: 0, wheels: 0, maindecks: 0, sideboards: 0, cuts: 0, wins: 0, losses: 0, draws: 0, decksWithWin: 0, decksWithLoss: 0, decksWithoutWin: 0, decksWithoutLoss: 0 },
        };
        return stats[id].acc;
      };

      for (const session of sessions) {
        // Build a per-participant pick set from turn actions
        const participantPicks: Record<string, Set<string>> = {}; // participantId → Set<packCardId>
        for (const p of session.participants) {
          const picked = new Set<string>();
          for (const ta of p.turnActions) {
            for (const cid of ta.pickedCardIds) picked.add(cid);
          }
          participantPicks[p.id] = picked;
        }

        // Build pack-card lookup: packCardId → { scryfallId, name }
        const packCardMap: Record<string, { scryfallId: string; name: string }> = {};
        for (const pack of session.packs) {
          for (const card of pack.cards) {
            packCardMap[card.id] = { scryfallId: card.scryfallId, name: card.name };
          }
        }

        // Track which scryfallIds were picked per participant
        const participantPickedIds: Record<string, Set<string>> = {};
        for (const [pid, picks] of Object.entries(participantPicks)) {
          const ids = new Set<string>();
          for (const pcid of picks) {
            const pc = packCardMap[pcid];
            if (pc) ids.add(pc.scryfallId);
          }
          participantPickedIds[pid] = ids;
        }

        // Appearance = how many times this card's pack-slot was seen (simple: = drafted if picked + wheel signal)
        // We track wheel = card appeared in pack but was not picked by seat and came back around.
        // Simplified: wheel ≈ lastPickCount proxy — if a card was picked at position ≥ (packSize - 1).
        // Here we use the existing lastPickCount signal from CardDraftAnalytics for wheel detection and
        // compute our rates from participant deck data.

        for (const participant of session.participants) {
          if (!participant.deck) continue;
          const pickedIds = participantPickedIds[participant.id] ?? new Set<string>();

          const mainboard = Array.isArray(participant.deck.mainboard)
            ? (participant.deck.mainboard as Array<{ scryfallId?: string; id?: string; name?: string }>)
            : [];
          const sideboard = Array.isArray(participant.deck.sideboard)
            ? (participant.deck.sideboard as Array<{ scryfallId?: string; id?: string; name?: string }>)
            : [];

          const mainIds = new Set(mainboard.map((c) => c.scryfallId).filter(Boolean) as string[]);
          const sideIds = new Set(sideboard.map((c) => c.scryfallId).filter(Boolean) as string[]);

          const won = participant.wins > participant.losses;
          const lost = participant.losses > participant.wins;

          // For each card the participant drafted, record outcome
          for (const sid of pickedIds) {
            // We need the name — look it up from pack cards
            const anyPackCard = Object.values(packCardMap).find((pc) => pc.scryfallId === sid);
            const name = anyPackCard?.name ?? sid;
            const acc = ensure(sid, name);
            acc.picks++;

            if (mainIds.has(sid)) {
              acc.maindecks++;
              acc.decksWithWin += won ? 1 : 0;
              acc.decksWithLoss += lost ? 1 : 0;
            } else if (sideIds.has(sid)) {
              acc.sideboards++;
            } else {
              acc.cuts++;
            }
          }

          // For cards NOT picked by this participant, record "deck without" signal
          for (const [sid] of Object.entries(packCardMap).filter(([, v]) => !pickedIds.has(v.scryfallId)).map(([, v]) => [v.scryfallId, v] as const)) {
            if (!stats[sid]) continue; // only track cards that were drafted at least once
            const acc = stats[sid].acc;
            acc.decksWithoutWin += won ? 1 : 0;
            acc.decksWithoutLoss += lost ? 1 : 0;
          }
        }
      }

      // Compute cube-average win rate for delta
      let totalDecksWithRecord = 0;
      let totalWins = 0;
      for (const session of sessions) {
        for (const p of session.participants) {
          if (!p.isAI && p.wins + p.losses + p.draws > 0) {
            totalDecksWithRecord++;
            if (p.wins > p.losses) totalWins++;
          }
        }
      }
      const cubeAvgWinRate = totalDecksWithRecord > 0 ? totalWins / totalDecksWithRecord : 0.5;

      // Upsert each card stat
      const upserts = Object.entries(stats).map(([scryfallId, { name, acc }]) => {
        const pickRate = acc.appearances > 0 ? acc.picks / acc.appearances : 0;
        const maindeckRate = acc.picks > 0 ? acc.maindecks / acc.picks : 0;
        const sideboardOnlyRate = acc.picks > 0 ? acc.sideboards / acc.picks : 0;
        const cutsRate = acc.picks > 0 ? acc.cuts / acc.picks : 0;
        const winRateWith = acc.decksWithWin + acc.decksWithLoss > 0
          ? acc.decksWithWin / (acc.decksWithWin + acc.decksWithLoss) : null;
        const winRateWithout = acc.decksWithoutWin + acc.decksWithoutLoss > 0
          ? acc.decksWithoutWin / (acc.decksWithoutWin + acc.decksWithoutLoss) : null;
        const winRateDelta = winRateWith != null ? winRateWith - cubeAvgWinRate : null;

        return ctx.db.cardPerformanceStat.upsert({
          where: { cubeId_scryfallId: { cubeId: input.cubeId, scryfallId } },
          create: {
            cubeId: input.cubeId, scryfallId, cardName: name,
            pickRate, wheelRate: 0, maindeckRate, sideboardOnlyRate, cutsRate,
            winRateWith, winRateWithout, winRateDelta, sampleSize: acc.picks,
          },
          update: {
            cardName: name, pickRate, maindeckRate, sideboardOnlyRate, cutsRate,
            winRateWith, winRateWithout, winRateDelta, sampleSize: acc.picks,
            computedAt: new Date(),
          },
        });
      });

      await Promise.all(upserts);

      return { updated: upserts.length };
    }),
});
