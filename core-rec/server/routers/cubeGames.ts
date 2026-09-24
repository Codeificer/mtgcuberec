import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, publicProcedure, protectedProcedure } from '@/server/trpc';

/**
 * Resolve a cube id-or-slug to the canonical CUID.
 * Mirrors the same helper in cubes.ts (which is not exported).
 */
async function resolveCubeId(db: any, idOrSlug: string): Promise<string> {
  const cube = await db.cube.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    select: { id: true },
  });
  if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
  return cube.id;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Pull a random sample of cards from the cube's card pool */
async function sampleCubeCards(db: any, cubeId: string, count: number) {
  const all = await db.cubeCard.findMany({
    where: { cubeId },
    select: {
      scryfallId: true,
      name: true,
      manaCost: true,
      cmc: true,
      colors: true,
      type: true,
      rarity: true,
      imageUrl: true,
      oracleText: true,
    },
  });
  if (all.length < count) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: `Cube needs at least ${count} cards for this game.`,
    });
  }
  return [...all].sort(() => 0.5 - Math.random()).slice(0, count);
}

function formatGame(game: any, viewerIsOwner = false) {
  // For MYSTERY_CARD the answer lives in revealData (set at creation).
  // Hide it from non-owners while the game is still ACTIVE.
  const isActiveMystery =
    game.type === 'MYSTERY_CARD' && game.status === 'ACTIVE' && !game.revealedAt;
  const safeRevealData = isActiveMystery && !viewerIsOwner ? null : game.revealData;

  const voteCounts: Record<string, number> = {};
  for (const v of game.votes ?? []) {
    voteCounts[v.value] = (voteCounts[v.value] ?? 0) + 1;
  }
  const totalVotes = game.votes?.length ?? 0;

  return {
    id: game.id,
    cubeId: game.cubeId,
    type: game.type as string,
    status: game.status as string,
    data: game.data,
    revealData: safeRevealData,
    revealedAt: game.revealedAt,
    createdAt: game.createdAt,
    updatedAt: game.updatedAt,
    author: game.author,
    totalVotes,
    voteCounts,
    recentComments: (game.comments ?? []).slice(0, 20),
  };
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const cubeGamesRouter = createTRPCRouter({
  /**
   * List active/recent games for a cube, newest-first.
   */
  list: publicProcedure
    .input(z.object({ cubeId: z.string(), limit: z.number().min(1).max(50).default(20) }))
    .query(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      // Need ownerId to decide whether to expose MYSTERY_CARD answers
      const cube = await ctx.db.cube.findUnique({ where: { id: cubeId }, select: { ownerId: true } });
      const viewerIsOwner = !!ctx.session?.user?.id && cube?.ownerId === ctx.session.user.id;
      const games = await ctx.db.cubeGame.findMany({
        where: { cubeId, status: { not: 'ARCHIVED' } },
        orderBy: { createdAt: 'desc' },
        take: input.limit,
        include: {
          author: { select: { id: true, name: true, image: true, slug: true } },
          votes: { select: { id: true, value: true, userId: true, sessionId: true } },
          comments: {
            orderBy: { createdAt: 'desc' },
            take: 20,
            include: { author: { select: { id: true, name: true, image: true, slug: true } } },
          },
        },
      });
      return games.map((g) => formatGame(g, viewerIsOwner));
    }),

  /**
   * Get one game by id.
   */
  get: publicProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const game = await ctx.db.cubeGame.findUnique({
        where: { id: input.id },
        include: {
          cube: { select: { ownerId: true } },
          author: { select: { id: true, name: true, image: true, slug: true } },
          votes: { select: { id: true, value: true, userId: true, sessionId: true } },
          comments: {
            orderBy: { createdAt: 'asc' },
            include: { author: { select: { id: true, name: true, image: true, slug: true } } },
          },
        },
      });
      if (!game) throw new TRPCError({ code: 'NOT_FOUND' });
      const viewerIsOwner = !!ctx.session?.user?.id && (game as any).cube?.ownerId === ctx.session.user.id;
      return formatGame(game, viewerIsOwner);
    }),

  /**
   * Generate a game — samples cards from the cube for the caller.
   * Returns a pre-populated data object the owner can review/edit before POSTing.
   */
  generate: protectedProcedure
    .input(z.object({
      cubeId: z.string(),
      type: z.enum(['BUILD_AROUND_ME', 'CUT_ONE', 'CUBE_COUNCIL', 'WHATS_THE_DECK', 'MYSTERY_CARD', 'PICK_PASS_CUT', 'NAME_THAT_ARCHETYPE', 'THE_WHEEL', 'ONE_HAS_TO_GO', 'WHATS_MISSING', 'FINISH_THE_PACK', 'WHO_WANTS_THIS_CARD', 'BUILD_THE_P1P1_PACK', 'GUESS_THE_PICK_NUMBER']),
    }))
    .query(async ({ ctx, input }) => {
      const { type } = input;
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      // Verify ownership
      const cube = await ctx.db.cube.findFirst({ where: { id: cubeId }, select: { ownerId: true } });
      if (!cube || cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the cube owner can generate games.' });
      }

      if (type === 'BUILD_AROUND_ME') {
        const cards = await sampleCubeCards(ctx.db, cubeId, 13);
        return { featuredCard: cards[0], supportingCards: cards.slice(1) };
      }
      if (type === 'CUT_ONE') {
        const cards = await sampleCubeCards(ctx.db, cubeId, 24);
        return { poolCards: cards };
      }
      if (type === 'CUBE_COUNCIL') {
        const cards = await sampleCubeCards(ctx.db, cubeId, 3);
        return {
          slotDescription: 'Which card stays in the cube?',
          candidates: cards.map((c) => ({ ...c, id: c.scryfallId })),
        };
      }
      if (type === 'WHATS_THE_DECK') {
        const cards = await sampleCubeCards(ctx.db, cubeId, 6);
        return { revealedCards: cards };
      }
      // MYSTERY_CARD: caller supplies clues manually — return empty scaffold
      return { clues: ['', '', ''] };
    }),

  /**
   * Create (post) a new game.
   *
   * Access rules:
   *   - The cube owner can always post.
   *   - Any signed-in user can post when communityGamesOpen is true (the default).
   *   - When communityGamesOpen is false, only the owner can post.
   */
  create: protectedProcedure
    .input(z.object({
      cubeId: z.string(),
      type: z.enum(['BUILD_AROUND_ME', 'CUT_ONE', 'CUBE_COUNCIL', 'WHATS_THE_DECK', 'MYSTERY_CARD', 'PICK_PASS_CUT', 'NAME_THAT_ARCHETYPE', 'THE_WHEEL', 'ONE_HAS_TO_GO', 'WHATS_MISSING', 'FINISH_THE_PACK', 'WHO_WANTS_THIS_CARD', 'BUILD_THE_P1P1_PACK', 'GUESS_THE_PICK_NUMBER']),
      data: z.record(z.any()),
      /**
       * Optional server-side reveal payload stored in revealData at creation.
       * Used by MYSTERY_CARD (answer/scryfallId/imageUrl) and FINISH_THE_PACK (hiddenCards).
       */
      answer: z.record(z.any()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true, communityGamesOpen: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND' });

      const isOwner = cube.ownerId === ctx.session.user.id;
      // communityGamesOpen defaults to true in the DB; treat null as true
      const isOpen = cube.communityGamesOpen !== false;

      if (!isOwner && !isOpen) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'The owner has restricted game posting to themselves only.',
        });
      }

      const game = await ctx.db.cubeGame.create({
        data: {
          cubeId,
          authorId: ctx.session.user.id,
          type: input.type,
          data: input.data,
          // For MYSTERY_CARD, store the answer in revealData at creation so it
          // is never included in the public game.data payload.
          ...(input.answer ? { revealData: input.answer } : {}),
        },
      });
      return { id: game.id };
    }),

  /**
   * Post a reveal / follow-up for a game.
   */
  reveal: protectedProcedure
    .input(z.object({ id: z.string(), revealData: z.record(z.any()) }))
    .mutation(async ({ ctx, input }) => {
      const game = await ctx.db.cubeGame.findUnique({
        where: { id: input.id },
        include: { cube: { select: { ownerId: true } } },
      });
      if (!game) throw new TRPCError({ code: 'NOT_FOUND' });
      if (game.cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN' });
      }
      await ctx.db.cubeGame.update({
        where: { id: input.id },
        data: {
          revealData: input.revealData,
          revealedAt: new Date(),
          status: 'REVEALED',
        },
      });
      return { ok: true };
    }),

  /**
   * Cast a vote on a game.
   */
  vote: publicProcedure
    .input(z.object({ gameId: z.string(), value: z.string().max(200), sessionId: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session?.user?.id ?? null;
      const sessionId = input.sessionId ?? null;
      if (!userId && !sessionId) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Must be signed in or provide a session token to vote.' });
      }

      // Check for existing vote
      const existing = await ctx.db.cubeGameVote.findFirst({
        where: {
          gameId: input.gameId,
          ...(userId ? { userId } : { sessionId }),
        },
      });
      if (existing) {
        // Update vote value
        await ctx.db.cubeGameVote.update({
          where: { id: existing.id },
          data: { value: input.value },
        });
      } else {
        await ctx.db.cubeGameVote.create({
          data: {
            gameId: input.gameId,
            value: input.value,
            ...(userId ? { userId } : { sessionId }),
          },
        });
      }
      return { ok: true };
    }),

  /**
   * Add a comment to a game.
   */
  addComment: protectedProcedure
    .input(z.object({ gameId: z.string(), body: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.cubeGameComment.create({
        data: {
          gameId: input.gameId,
          authorId: ctx.session.user.id,
          body: input.body,
        },
      });
      return { ok: true };
    }),

  /**
   * Archive (soft-delete) a game. Owner only.
   */
  archive: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const game = await ctx.db.cubeGame.findUnique({
        where: { id: input.id },
        include: { cube: { select: { ownerId: true } } },
      });
      if (!game) throw new TRPCError({ code: 'NOT_FOUND' });
      if (game.cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN' });
      }
      await ctx.db.cubeGame.update({ where: { id: input.id }, data: { status: 'ARCHIVED' } });
      return { ok: true };
    }),
});
