import { z } from 'zod';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';
import {
  createCubeSnapshotSchema,
  restoreCubeSnapshotSchema,
  generateP1P1PackSchema,
  voteP1P1Schema,
} from '@/lib/validators';
import { appendAutoChangelog } from '@/lib/auto-changelog';

export const snapshotsRouter = createTRPCRouter({
  /**
   * List all historical snapshots for a given cube.
   */
  list: publicProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const snapshots = await ctx.db.cubeSnapshot.findMany({
        where: { cubeId: input.cubeId },
        orderBy: { version: 'desc' },
        select: {
          id: true,
          cubeId: true,
          version: true,
          name: true,
          description: true,
          cardCount: true,
          createdAt: true,
        },
      });
      return snapshots;
    }),

  /**
   * Get full details of a specific snapshot, including stored cards.
   */
  get: publicProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const snapshot = await ctx.db.cubeSnapshot.findUnique({
        where: { id: input.id },
        include: {
          cube: {
            select: { id: true, name: true, ownerId: true, slug: true },
          },
        },
      });
      if (!snapshot) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Snapshot not found' });
      }
      return snapshot;
    }),

  /**
   * Create a new point-in-time snapshot of the cube's current cards.
   */
  create: protectedProcedure
    .input(createCubeSnapshotSchema)
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        include: {
          cards: {
            orderBy: { position: 'asc' },
          },
          maybeboard: true,
          tokens: true,
          collaborators: { select: { userId: true } },
        },
      });

      if (!cube) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      }

      const isOwner = cube.ownerId === ctx.session.user.id;
      const isCollab = cube.collaborators.some((c: any) => c.userId === ctx.session.user.id);
      if (!isOwner && !isCollab) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Permission denied' });
      }

      // Determine next version number
      const latest = await ctx.db.cubeSnapshot.findFirst({
        where: { cubeId: input.cubeId },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      const nextVersion = (latest?.version ?? 0) + 1;

      const cardsData = cube.cards.map((c) => ({
        scryfallId: c.scryfallId,
        name: c.name,
        manaCost: c.manaCost,
        cmc: c.cmc,
        colors: c.colors,
        colorIdentity: c.colorIdentity,
        type: c.type,
        oracleText: c.oracleText,
        rarity: c.rarity,
        set: c.set,
        collectorNumber: c.collectorNumber,
        imageUrl: c.imageUrl,
        tags: c.tags,
        notes: c.notes,
        position: c.position,
        power: c.power,
        toughness: c.toughness,
        isKeyCard: c.isKeyCard,
      }));

      const maybeboardData = cube.maybeboard.map((c) => ({
        scryfallId: c.scryfallId,
        name: c.name,
        manaCost: c.manaCost,
        cmc: c.cmc,
        colors: c.colors,
        colorIdentity: c.colorIdentity,
        type: c.type,
        oracleText: c.oracleText,
        rarity: c.rarity,
        set: c.set,
        collectorNumber: c.collectorNumber,
        imageUrl: c.imageUrl,
        notes: c.notes,
        priority: c.priority,
        reason: c.reason,
      }));

      const tokensData = cube.tokens.map((c) => ({
        scryfallId: c.scryfallId,
        name: c.name,
        manaCost: c.manaCost,
        cmc: c.cmc,
        colors: c.colors,
        colorIdentity: c.colorIdentity,
        type: c.type,
        oracleText: c.oracleText,
        rarity: c.rarity,
        set: c.set,
        collectorNumber: c.collectorNumber,
        imageUrl: c.imageUrl,
      }));

      const snapshot = await ctx.db.cubeSnapshot.create({
        data: {
          cubeId: input.cubeId,
          version: nextVersion,
          name: input.name?.trim() || `v${nextVersion}`,
          description: input.description?.trim() || undefined,
          cardCount: cardsData.length,
          cardsJson: cardsData,
          maybeboardJson: maybeboardData.length > 0 ? maybeboardData : undefined,
          tokensJson: tokensData.length > 0 ? tokensData : undefined,
        },
      });

      return snapshot;
    }),

  /**
   * Restore/rollback cube cards to match a historical snapshot.
   */
  restore: protectedProcedure
    .input(restoreCubeSnapshotSchema)
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        include: {
          cards: true,
          collaborators: { select: { userId: true } },
        },
      });

      if (!cube) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      }

      const isOwner = cube.ownerId === ctx.session.user.id;
      const isCollab = cube.collaborators.some((c: any) => c.userId === ctx.session.user.id);
      if (!isOwner && !isCollab) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Permission denied' });
      }

      const snapshot = await ctx.db.cubeSnapshot.findUnique({
        where: { id: input.snapshotId },
      });

      if (!snapshot || snapshot.cubeId !== input.cubeId) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Snapshot not found' });
      }

      const restoredCards = (snapshot.cardsJson as any[]) || [];

      // Calculate diff for changelog before overwriting
      const currentCardsMap = new Map(cube.cards.map((c) => [c.scryfallId, c]));
      const restoredCardsMap = new Map(restoredCards.map((c) => [c.scryfallId, c]));

      const changelogEntries: any[] = [];

      for (const [scryfallId, card] of currentCardsMap.entries()) {
        if (!restoredCardsMap.has(scryfallId)) {
          changelogEntries.push({
            changeType: 'cut',
            scryfallId,
            cardName: card.name,
            imageUrl: card.imageUrl,
            reason: `Restored to snapshot v${snapshot.version}`,
          });
        }
      }

      for (const [scryfallId, card] of restoredCardsMap.entries()) {
        if (!currentCardsMap.has(scryfallId)) {
          changelogEntries.push({
            changeType: 'add',
            scryfallId,
            cardName: card.name,
            imageUrl: card.imageUrl,
            reason: `Restored from snapshot v${snapshot.version}`,
          });
        }
      }

      // Perform rollback in a transaction
      await ctx.db.$transaction(async (tx) => {
        // Delete current cards
        await tx.cubeCard.deleteMany({
          where: { cubeId: input.cubeId },
        });

        // Insert restored cards
        if (restoredCards.length > 0) {
          await tx.cubeCard.createMany({
            data: restoredCards.map((c, idx) => ({
              cubeId: input.cubeId,
              scryfallId: c.scryfallId,
              name: c.name,
              manaCost: c.manaCost ?? null,
              cmc: typeof c.cmc === 'number' ? c.cmc : 0,
              colors: Array.isArray(c.colors) ? c.colors : [],
              colorIdentity: Array.isArray(c.colorIdentity) ? c.colorIdentity : [],
              type: c.type ?? '',
              oracleText: c.oracleText ?? null,
              rarity: c.rarity ?? 'common',
              set: c.set ?? '',
              collectorNumber: c.collectorNumber ?? '',
              imageUrl: c.imageUrl ?? null,
              tags: Array.isArray(c.tags) ? c.tags : [],
              notes: c.notes ?? null,
              position: typeof c.position === 'number' ? c.position : idx,
              power: c.power ?? null,
              toughness: c.toughness ?? null,
              isKeyCard: Boolean(c.isKeyCard),
            })),
          });
        }
      });

      // Append changelog
      if (changelogEntries.length > 0) {
        await appendAutoChangelog(
          ctx.db,
          input.cubeId,
          ctx.session.user.id,
          changelogEntries
        );
      }

      return {
        success: true,
        restoredVersion: snapshot.version,
        cardCount: restoredCards.length,
      };
    }),

  /**
   * Delete a snapshot permanently. Only the cube owner may do this.
   */
  delete: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid(), snapshotId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Permission denied' });

      const snapshot = await ctx.db.cubeSnapshot.findUnique({
        where: { id: input.snapshotId },
        select: { cubeId: true },
      });
      if (!snapshot || snapshot.cubeId !== input.cubeId)
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Snapshot not found' });

      await ctx.db.cubeSnapshot.delete({ where: { id: input.snapshotId } });
      return { success: true };
    }),
});

export const p1p1Router = createTRPCRouter({
  /**
   * Generate a random sample pack for a cube (or reuse existing daily P1P1 pack).
   */
  generatePack: publicProcedure
    .input(generateP1P1PackSchema)
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        include: {
          cards: true,
        },
      });

      if (!cube) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      }

      if (cube.cards.length < input.packSize) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Cube must have at least ${input.packSize} cards to generate a sample pack.`,
        });
      }

      // Shuffle cards randomly
      const shuffled = [...cube.cards].sort(() => 0.5 - Math.random());
      const selectedCards = shuffled.slice(0, input.packSize).map((c) => ({
        scryfallId: c.scryfallId,
        name: c.name,
        manaCost: c.manaCost,
        cmc: c.cmc,
        colors: c.colors,
        colorIdentity: c.colorIdentity,
        type: c.type,
        oracleText: c.oracleText,
        rarity: c.rarity,
        set: c.set,
        collectorNumber: c.collectorNumber,
        imageUrl: c.imageUrl,
      }));

      const pack = await ctx.db.p1P1Pack.create({
        data: {
          cubeId: input.cubeId,
          isDaily: false,
          packSize: input.packSize,
          cardsJson: selectedCards as any,
        },
      });

      return {
        packId: pack.id,
        cubeId: pack.cubeId,
        cubeName: cube.name,
        cards: selectedCards,
        createdAt: pack.createdAt,
      };
    }),

  /**
   * Get or generate today's Daily P1P1 pack.
   */
  getDaily: publicProcedure
    .input(z.object({ cubeId: z.string().cuid().optional() }))
    .query(async ({ ctx, input }) => {
      const todayDateStr = new Date().toISOString().split('T')[0] ?? ''; // YYYY-MM-DD

      // Find existing daily pack for today
      let pack: any = await ctx.db.p1P1Pack.findFirst({
        where: {
          isDaily: true,
          dailyDate: todayDateStr || null,
          ...(input.cubeId ? { cubeId: input.cubeId } : {}),
        },
        include: {
          cube: {
            select: { id: true, name: true, slug: true, coverImage: true, size: true },
          },
          votes: {
            include: {
              user: { select: { id: true, name: true, image: true, slug: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
        },
      });

      if (!pack) {
        // Find a candidate cube: either specified or a popular public featured cube with >= 180 cards
        let targetCube = null;
        if (input.cubeId) {
          targetCube = await ctx.db.cube.findUnique({
            where: { id: input.cubeId },
            include: { cards: true },
          });
        } else {
          // Look for public cubes with cards
          const candidateCubes = await ctx.db.cube.findMany({
            where: {
              visibility: 'PUBLIC',
              moderationHidden: false,
              cards: { some: {} },
            },
            include: { cards: true },
            take: 10,
          });

          // Pick one deterministically based on date or fallback to first
          if (candidateCubes.length > 0) {
            const dayIndex =
              Math.abs(
                todayDateStr.split('-').reduce((acc, part) => acc + parseInt(part, 10), 0)
              ) % candidateCubes.length;
            targetCube = candidateCubes[dayIndex] || candidateCubes[0];
          }
        }

        if (targetCube && targetCube.cards.length >= 15) {
          // Deterministic shuffle for daily pack
          const shuffled = [...targetCube.cards].sort((a, b) => {
            const hashA = (a.name + todayDateStr).split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
            const hashB = (b.name + todayDateStr).split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
            return (hashA % 100) - (hashB % 100);
          });
          const selectedCards = shuffled.slice(0, 15).map((c) => ({
            scryfallId: c.scryfallId,
            name: c.name,
            manaCost: c.manaCost,
            cmc: c.cmc,
            colors: c.colors,
            colorIdentity: c.colorIdentity,
            type: c.type,
            oracleText: c.oracleText,
            rarity: c.rarity,
            set: c.set,
            collectorNumber: c.collectorNumber,
            imageUrl: c.imageUrl,
          }));

          const created = await ctx.db.p1P1Pack.create({
            data: {
              cubeId: targetCube.id,
              isDaily: true,
              dailyDate: todayDateStr,
              packSize: 15,
              cardsJson: selectedCards as any,
            },
            include: {
              cube: {
                select: { id: true, name: true, slug: true, coverImage: true, size: true },
              },
              votes: {
                include: {
                  user: { select: { id: true, name: true, image: true, slug: true } },
                },
                orderBy: { createdAt: 'desc' },
              },
            },
          });
          pack = created;
        }
      }

      if (!pack) {
        return null;
      }

      const cards = (pack.cardsJson as any[]) || [];

      // Calculate vote stats per card
      const voteCounts: Record<string, number> = {};
      for (const vote of pack.votes) {
        voteCounts[vote.scryfallId] = (voteCounts[vote.scryfallId] ?? 0) + 1;
      }

      const totalVotes = pack.votes.length;
      const stats = cards.map((c) => ({
        scryfallId: c.scryfallId,
        name: c.name,
        votes: voteCounts[c.scryfallId] ?? 0,
        percentage: totalVotes > 0 ? Math.round(((voteCounts[c.scryfallId] ?? 0) / totalVotes) * 100) : 0,
      }));

      return {
        id: pack.id,
        cube: pack.cube,
        dailyDate: pack.dailyDate,
        cards,
        totalVotes,
        stats,
        recentVotes: pack.votes.slice(0, 20),
      };
    }),

  /**
   * Get a specific P1P1 pack and its voting results/history.
   */
  getPack: publicProcedure
    .input(z.object({ packId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const pack = await ctx.db.p1P1Pack.findUnique({
        where: { id: input.packId },
        include: {
          cube: {
            select: { id: true, name: true, slug: true, coverImage: true },
          },
          votes: {
            include: {
              user: { select: { id: true, name: true, image: true, slug: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
        },
      });

      if (!pack) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Pack not found' });
      }

      const cards = (pack.cardsJson as any[]) || [];

      // Calculate vote statistics
      const voteCounts: Record<string, number> = {};
      for (const vote of pack.votes) {
        voteCounts[vote.scryfallId] = (voteCounts[vote.scryfallId] ?? 0) + 1;
      }

      const totalVotes = pack.votes.length;
      const stats = cards.map((c) => ({
        scryfallId: c.scryfallId,
        name: c.name,
        votes: voteCounts[c.scryfallId] ?? 0,
        percentage: totalVotes > 0 ? Math.round(((voteCounts[c.scryfallId] ?? 0) / totalVotes) * 100) : 0,
      }));

      return {
        id: pack.id,
        cube: pack.cube,
        isDaily: pack.isDaily,
        dailyDate: pack.dailyDate,
        cards,
        totalVotes,
        stats,
        recentVotes: pack.votes,
      };
    }),

  /**
   * Cast a vote for a card in a P1P1 pack.
   */
  vote: publicProcedure
    .input(voteP1P1Schema)
    .mutation(async ({ ctx, input }) => {
      const pack = await ctx.db.p1P1Pack.findUnique({
        where: { id: input.packId },
      });

      if (!pack) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Pack not found' });
      }

      const cards = (pack.cardsJson as any[]) || [];
      const cardExists = cards.some((c) => c.scryfallId === input.scryfallId);
      if (!cardExists) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Selected card is not in this pack.',
        });
      }

      const userId = ctx.session?.user?.id ?? null;
      const sessionId = input.sessionId ?? null;

      // Prevent duplicate votes if logged in
      if (userId) {
        const existingVote = await ctx.db.p1P1Vote.findFirst({
          where: {
            packId: input.packId,
            userId,
          },
        });
        if (existingVote) {
          // Update vote
          const updated = await ctx.db.p1P1Vote.update({
            where: { id: existingVote.id },
            data: {
              scryfallId: input.scryfallId,
              cardName: input.cardName,
              rationale: input.rationale?.trim() || null,
            },
          });
          return { voteId: updated.id, updated: true };
        }
      }

      const vote = await ctx.db.p1P1Vote.create({
        data: {
          packId: input.packId,
          userId,
          sessionId,
          cardName: input.cardName,
          scryfallId: input.scryfallId,
          rationale: input.rationale?.trim() || null,
        },
      });

      return { voteId: vote.id, updated: false };
    }),

  /**
   * List community P1P1 packs and daily packs.
   */
  listRecent: publicProcedure
    .input(
      z.object({
        cubeId: z.string().cuid().optional(),
        isDailyOnly: z.boolean().optional(),
        limit: z.number().int().min(1).max(50).default(20),
      })
    )
    .query(async ({ ctx, input }) => {
      const packs = await ctx.db.p1P1Pack.findMany({
        where: {
          ...(input.cubeId ? { cubeId: input.cubeId } : {}),
          ...(input.isDailyOnly ? { isDaily: true } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: input.limit,
        include: {
          cube: { select: { id: true, name: true, slug: true, coverImage: true } },
          _count: { select: { votes: true } },
        },
      });

      return packs.map((p: any) => ({
        id: p.id,
        cube: p.cube,
        isDaily: p.isDaily,
        dailyDate: p.dailyDate,
        packSize: p.packSize,
        totalVotes: p._count.votes,
        createdAt: p.createdAt,
      }));
    }),
});
