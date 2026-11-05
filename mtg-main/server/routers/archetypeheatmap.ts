import { z } from 'zod';
import { createTRPCRouter, publicProcedure, protectedProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';

/** Normalise a color array to a canonical sorted pair key, e.g. ["W","B"] → "BW" */
function colorKey(colors: string[]): string {
  return [...new Set(colors)].sort().join('');
}

export const archetypeHeatmapRouter = createTRPCRouter({
  /** Get the pre-computed heatmap for a cube. */
  get: publicProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.archetypeHeatmap.findUnique({ where: { cubeId: input.cubeId } });
    }),

  /** Recompute the heatmap from all completed drafts. Only the cube owner may trigger. */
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

      // Pull all completed draft sessions + their participants (decks) for this cube
      const sessions = await ctx.db.draftSession.findMany({
        where: { cubeId: input.cubeId, status: 'COMPLETED' },
        include: {
          participants: {
            where: { isAI: false },
            include: { deck: true },
          },
        },
      });

      const totalDrafts = sessions.length;

      // ── Color-pair stats ────────────────────────────────────────────────────
      const colorPairMap: Record<string, { draftCount: number; wins: number; totalWithRecord: number }> = {};

      // ── Archetype stats ─────────────────────────────────────────────────────
      const archetypeMap: Record<string, { draftCount: number; wins: number; totalWithRecord: number }> = {};

      // ── Archetype-card co-pick map ───────────────────────────────────────────
      const archetypeCardMap: Record<string, Record<string, number>> = {};

      for (const session of sessions) {
        for (const participant of session.participants) {
          const deck = participant.deck;
          if (!deck) continue;

          // Derive color identity of the deck from mainboard
          let deckColors: string[] = Array.isArray(deck.colors) ? deck.colors : [];
          const key = colorKey(deckColors);
          if (key) {
            colorPairMap[key] ??= { draftCount: 0, wins: 0, totalWithRecord: 0 };
            colorPairMap[key].draftCount++;
            if (participant.wins + participant.losses + participant.draws > 0) {
              colorPairMap[key].totalWithRecord++;
              if (participant.wins > participant.losses) colorPairMap[key].wins++;
            }
          }

          // Archetype
          const archetype = deck.archetype ?? 'Unknown';
          archetypeMap[archetype] ??= { draftCount: 0, wins: 0, totalWithRecord: 0 };
          archetypeMap[archetype].draftCount++;
          if (participant.wins + participant.losses + participant.draws > 0) {
            archetypeMap[archetype].totalWithRecord++;
            if (participant.wins > participant.losses) archetypeMap[archetype].wins++;
          }

          // Cards per archetype
          const mainboard = Array.isArray(deck.mainboard) ? deck.mainboard : [];
          archetypeCardMap[archetype] ??= {};
          for (const entry of mainboard as Array<{ name?: string; cardName?: string }>) {
            const name = entry.name ?? entry.cardName;
            if (name) {
              archetypeCardMap[archetype][name] = (archetypeCardMap[archetype][name] ?? 0) + 1;
            }
          }
        }
      }

      // Convert to final shape
      const colorPairs: Record<string, { draftCount: number; winRate: number | null }> = {};
      for (const [k, v] of Object.entries(colorPairMap)) {
        colorPairs[k] = { draftCount: v.draftCount, winRate: v.totalWithRecord > 0 ? v.wins / v.totalWithRecord : null };
      }

      const archetypeStats: Record<string, { draftCount: number; winRate: number | null }> = {};
      for (const [k, v] of Object.entries(archetypeMap)) {
        archetypeStats[k] = { draftCount: v.draftCount, winRate: v.totalWithRecord > 0 ? v.wins / v.totalWithRecord : null };
      }

      // Trim to top-20 cards per archetype to avoid bloating the JSON
      const archetypeCards: Record<string, Record<string, number>> = {};
      for (const [arch, cards] of Object.entries(archetypeCardMap)) {
        const sorted = Object.entries(cards).sort((a, b) => b[1] - a[1]).slice(0, 20);
        archetypeCards[arch] = Object.fromEntries(sorted);
      }

      // Card→archetype reverse map (top archetypes per card)
      const cardArchetypeMap: Record<string, { archetypes: string[] }> = {};
      for (const [arch, cards] of Object.entries(archetypeCardMap)) {
        for (const cardName of Object.keys(cards)) {
          cardArchetypeMap[cardName] ??= { archetypes: [] };
          if (!cardArchetypeMap[cardName].archetypes.includes(arch)) {
            cardArchetypeMap[cardName].archetypes.push(arch);
          }
        }
      }

      const result = await ctx.db.archetypeHeatmap.upsert({
        where: { cubeId: input.cubeId },
        create: { cubeId: input.cubeId, colorPairs, archetypeStats, archetypeCards, cardArchetypeMap, totalDrafts },
        update: { colorPairs, archetypeStats, archetypeCards, cardArchetypeMap, totalDrafts, computedAt: new Date() },
      });

      return result;
    }),

  /** List which archetypes a specific card appears in (across a cube's drafts). */
  cardArchetypes: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), cardName: z.string() }))
    .query(async ({ ctx, input }) => {
      const hm = await ctx.db.archetypeHeatmap.findUnique({ where: { cubeId: input.cubeId } });
      if (!hm) return { archetypes: [] };
      const map = (hm.cardArchetypeMap as Record<string, { archetypes: string[] }>) ?? {};
      return map[input.cardName] ?? { archetypes: [] };
    }),
});
