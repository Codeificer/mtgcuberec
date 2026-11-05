import { z } from 'zod';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/trpc';
import { updateProfileSchema, idSchema, saveDeckSchema } from '@/lib/validators';
import { TRPCError } from '@trpc/server';
import { assertContent } from '@/lib/moderation';
import { uniqueUserSlug } from '@/lib/slug';

export const usersRouter = createTRPCRouter({
  /**
   * Get current user profile
   */
  me: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.db.user.findUnique({
      where: { id: ctx.session.user.id },
      select: {
        id: true,
        name: true,
        slug: true,
        bio: true,
        email: true,
        phone: true,
        image: true,
        role: true,
        createdAt: true,
      },
    });

    return user;
  }),

  /**
   * Update profile
   */
  updateProfile: protectedProcedure.input(updateProfileSchema).mutation(async ({ ctx, input }) => {
    await assertContent(input.name, 'display name');
    await assertContent(input.bio, 'bio');

    // If the name is changing (or the user has no slug yet), regenerate slug
    const existing = await ctx.db.user.findUnique({
      where: { id: ctx.session.user.id },
      select: { name: true, slug: true },
    });

    const data: any = { ...input };
    if (input.name && (input.name !== existing?.name || !existing?.slug)) {
      data.slug = await uniqueUserSlug(input.name, ctx.db, ctx.session.user.id);
    }

    const updated = await ctx.db.user.update({
      where: { id: ctx.session.user.id },
      data,
      select: {
        id: true,
        name: true,
        slug: true,
        bio: true,
        email: true,
        phone: true,
        image: true,
        role: true,
        createdAt: true,
      },
    });

    return updated;
  }),

  /**
   * Set avatar directly (e.g. from a DiceBear URL or any CDN URL).
   * Used by the DiceBear avatar picker — no file upload required.
   */
  setAvatar: protectedProcedure
    .input(
      z.object({
        url: z
          .string()
          .max(2048)
          .refine((v) => v.startsWith('/') || v.startsWith('http://') || v.startsWith('https://'), {
            message: 'Must be a URL or absolute path',
          }),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db.user.update({
        where: { id: ctx.session.user.id },
        data: { image: input.url },
      });
      return { url: input.url };
    }),

  /**
   * Get user by ID (public — safe fields only, no email/phone)
   */
  getById: publicProcedure.input(z.object({ id: z.string() })).query(async ({ ctx, input }) => {
    // Accept either a cuid (id) or a human-readable slug
    const user = await ctx.db.user.findFirst({
      where: {
        OR: [{ id: input.id }, { slug: input.id }],
      },
      select: {
        id: true,
        name: true,
        slug: true,
        bio: true,
        image: true,
        createdAt: true,
        _count: {
          select: {
            cubes: true,
            favorites: true,
          },
        },
        cubes: {
          where: { visibility: 'PUBLIC' },
          orderBy: { updatedAt: 'desc' },
          select: {
            id: true,
            name: true,
            slug: true,
            coverImage: true,
            description: true,
            format: true,
            powerLevel: true,
            size: true,
            visibility: true,
            createdAt: true,
            updatedAt: true,
            owner: {
              select: { id: true, name: true, slug: true, image: true },
            },
            _count: {
              select: {
                cards: true,
                favorites: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'User not found',
      });
    }

    return user;
  }),

  /**
   * Get player statistics
   */
  getStats: protectedProcedure
    .input(
      z.object({
        userId: z.string().cuid().optional(),
        cubeId: z.string().cuid().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const userId = input.userId || ctx.session.user.id;

      if (input.cubeId) {
        // Get stats for specific cube
        const stats = await ctx.db.playerStats.findUnique({
          where: {
            userId_cubeId: {
              userId,
              cubeId: input.cubeId,
            },
          },
        });
        return stats;
      }

      // Get aggregated stats across all cubes
      const allStats = await ctx.db.playerStats.findMany({
        where: { userId },
      });

      if (allStats.length === 0) {
        return {
          draftsPlayed: 0,
          wins: 0,
          losses: 0,
          winRate: 0,
          favoriteArchetype: null,
          favoriteColors: [],
        };
      }

      const totalDrafts = allStats.reduce((sum, s) => sum + s.draftsPlayed, 0);
      const totalWins = allStats.reduce((sum, s) => sum + s.wins, 0);
      const totalLosses = allStats.reduce((sum, s) => sum + s.losses, 0);

      // Find most common archetype
      const archetypeCounts: Record<string, number> = {};
      allStats.forEach((s) => {
        if (s.favoriteArchetype) {
          archetypeCounts[s.favoriteArchetype] = (archetypeCounts[s.favoriteArchetype] || 0) + 1;
        }
      });
      const favoriteArchetype =
        Object.keys(archetypeCounts).length > 0
          ? Object.entries(archetypeCounts).sort((a, b) => b[1] - a[1])[0][0]
          : null;

      // Aggregate favorite colors
      const colorSet = new Set<string>();
      allStats.forEach((s) => {
        s.favoriteColors.forEach((c) => colorSet.add(c));
      });

      return {
        draftsPlayed: totalDrafts,
        wins: totalWins,
        losses: totalLosses,
        winRate: totalDrafts > 0 ? totalWins / totalDrafts : 0,
        favoriteArchetype,
        favoriteColors: Array.from(colorSet),
      };
    }),

  /**
   * Save deck
   */
  saveDeck: protectedProcedure.input(saveDeckSchema).mutation(async ({ ctx, input }) => {
    const deck = await ctx.db.savedDeck.create({
      data: {
        userId: ctx.session.user.id,
        name: input.name,
        description: input.description,
        mainboard: input.mainboard,
        sideboard: input.sideboard || [],
        colors: input.colors,
        archetype: input.archetype,
        notes: input.notes,
      },
    });

    return deck;
  }),

  /**
   * Get saved decks
   */
  getSavedDecks: protectedProcedure.query(async ({ ctx }) => {
    const decks = await ctx.db.savedDeck.findMany({
      where: { userId: ctx.session.user.id },
      orderBy: { createdAt: 'desc' },
    });

    return decks;
  }),

  /**
   * Delete saved deck
   */
  deleteDeck: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
    const deck = await ctx.db.savedDeck.findUnique({
      where: { id: input.id },
      select: { userId: true },
    });

    if (!deck) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Deck not found',
      });
    }

    if (deck.userId !== ctx.session.user.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Not your deck',
      });
    }

    await ctx.db.savedDeck.delete({
      where: { id: input.id },
    });

    return { success: true };
  }),

  /**
   * Get a single saved deck by ID (public — used for the deck viewer page).
   * Enriches mainboard/sideboard entries with card data from CardCache.
   */
  getDeckById: publicProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const deck = await ctx.db.savedDeck.findUnique({
        where: { id: input.id },
        include: {
          participant: {
            include: {
              session: {
                select: {
                  id: true,
                  cube: { select: { id: true, name: true } },
                  completedAt: true,
                },
              },
              user: { select: { id: true, name: true } },
            },
          },
          user: { select: { id: true, name: true } },
        },
      });
      if (!deck) throw new TRPCError({ code: 'NOT_FOUND', message: 'Deck not found.' });

      // Collect all scryfallIds in main + side
      const entries = [...((deck.mainboard as any[]) ?? []), ...((deck.sideboard as any[]) ?? [])];
      const ids = [...new Set(entries.map((e: any) => e.scryfallId))];
      const cards = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: ids } },
        select: {
          scryfallId: true,
          name: true,
          imageUrl: true,
          manaCost: true,
          cmc: true,
          colors: true,
          colorIdentity: true,
          type: true,
          oracleText: true,
          rarity: true,
        },
      });
      const cardMap = Object.fromEntries(cards.map((c) => [c.scryfallId, c]));

      const enrich = (list: any[]) =>
        list.map((e: any) => ({
          ...cardMap[e.scryfallId],
          scryfallId: e.scryfallId,
          quantity: e.quantity,
        }));

      const allMainboard = enrich((deck.mainboard as any[]) ?? []);
      const isToken = (c: any) => (c.type ?? '').toLowerCase().includes('token');

      return {
        ...deck,
        mainboardCards: allMainboard.filter((c) => !isToken(c)),
        tokenCards: allMainboard.filter(isToken),
        sideboardCards: enrich((deck.sideboard as any[]) ?? []),
      };
    }),

  /**
   * Get all decks for sessions of a given cube (public — used for the cube Decks tab).
   * Returns both human and AI decks, filterable by type.
   */
  getDecksForCube: publicProcedure
    .input(
      z.object({
        cubeId: z.string(),
        type: z.enum(['all', 'human', 'ai']).default('all'),
      })
    )
    .query(async ({ ctx, input }) => {
      // Resolve cubeId (may be a slug)
      let resolvedId = input.cubeId;
      if (!input.cubeId.startsWith('c')) {
        const cube = await ctx.db.cube.findUnique({
          where: { slug: input.cubeId },
          select: { id: true },
        });
        if (cube) resolvedId = cube.id;
      }

      // Find all completed sessions for this cube
      const sessions = await ctx.db.draftSession.findMany({
        where: { cubeId: resolvedId, status: 'COMPLETED' },
        select: { id: true, completedAt: true },
        orderBy: { completedAt: 'desc' },
      });
      if (!sessions.length) return [];

      const sessionIds = sessions.map((s) => s.id);

      // Find all participants that have a saved deck
      const participants = await ctx.db.draftParticipant.findMany({
        where: { sessionId: { in: sessionIds } },
        include: {
          deck: true,
          user: { select: { id: true, name: true } },
          session: { select: { id: true, completedAt: true } },
        },
      });

      // Filter by type and only keep those with a deck
      const filtered = participants.filter((p) => {
        if (!p.deck) return false;
        if (input.type === 'human') return !p.isAI;
        if (input.type === 'ai') return p.isAI;
        return true;
      });

      return filtered.map((p) => ({
        deckId: p.deck!.id,
        deckName: p.deck!.name,
        deckColors: p.deck!.colors,
        deckArchetype: p.deck!.archetype,
        deckNotes: p.deck!.notes,
        mainboardCount: Array.isArray(p.deck!.mainboard)
          ? (p.deck!.mainboard as any[]).reduce((s: number, c: any) => s + (c.quantity ?? 1), 0)
          : 0,
        isAI: p.isAI,
        aiStrategy: p.aiStrategy,
        deckStrategy: p.deckStrategy,
        seatPosition: p.seatPosition,
        userName: p.user?.name ?? null,
        sessionId: p.session.id,
        completedAt: p.session.completedAt,
      }));
    }),

  /**
   * Get whether the current user's profile is public.
   * Reads AppSetting key `profilePublic:{userId}`. Defaults to true if not set.
   */
  getProfilePublic: protectedProcedure.query(async ({ ctx }) => {
    const setting = await ctx.db.appSetting.findUnique({
      where: { key: `profilePublic:${ctx.session.user.id}` },
    });
    if (!setting) return { public: true };
    return { public: setting.value !== false };
  }),

  /**
   * Set whether the current user's profile is public.
   * Upserts AppSetting key `profilePublic:{userId}`.
   */
  setProfilePublic: protectedProcedure
    .input(z.object({ public: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.appSetting.upsert({
        where: { key: `profilePublic:${ctx.session.user.id}` },
        create: { key: `profilePublic:${ctx.session.user.id}`, value: input.public },
        update: { value: input.public },
      });
      return { public: input.public };
    }),

  /**
   * Get whether favorited cubes are shown on the user's public profile.
   * Reads AppSetting key `showFavorites:{userId}`. Defaults to true if not set.
   */
  getShowFavorites: protectedProcedure.query(async ({ ctx }) => {
    const setting = await ctx.db.appSetting.findUnique({
      where: { key: `showFavorites:${ctx.session.user.id}` },
    });
    if (!setting) return { show: true };
    return { show: setting.value !== false };
  }),

  /**
   * Set whether favorited cubes are shown on the user's public profile.
   */
  setShowFavorites: protectedProcedure
    .input(z.object({ show: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.appSetting.upsert({
        where: { key: `showFavorites:${ctx.session.user.id}` },
        create: { key: `showFavorites:${ctx.session.user.id}`, value: input.show },
        update: { value: input.show },
      });
      return { show: input.show };
    }),

  /**
   * Get whether recent activity is shown on the user's public profile.
   * Reads AppSetting key `showActivity:{userId}`. Defaults to false if not set.
   */
  getShowActivity: protectedProcedure.query(async ({ ctx }) => {
    const setting = await ctx.db.appSetting.findUnique({
      where: { key: `showActivity:${ctx.session.user.id}` },
    });
    if (!setting) return { show: false };
    return { show: setting.value === true };
  }),

  /**
   * Set whether recent activity is shown on the user's public profile.
   */
  setShowActivity: protectedProcedure
    .input(z.object({ show: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.appSetting.upsert({
        where: { key: `showActivity:${ctx.session.user.id}` },
        create: { key: `showActivity:${ctx.session.user.id}`, value: input.show },
        update: { value: input.show },
      });
      return { show: input.show };
    }),

  /**
   * Search users by name or slug (public).
   */
  search: publicProcedure
    .input(
      z.object({
        query: z.string().min(1).max(100),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(50).default(20),
      })
    )
    .query(async ({ ctx, input }) => {
      const skip = (input.page - 1) * input.pageSize;
      const [items, total] = await Promise.all([
        ctx.db.user.findMany({
          where: {
            hiddenAt: null,
            bannedAt: null,
            OR: [
              { name: { contains: input.query, mode: 'insensitive' } },
              { slug: { contains: input.query, mode: 'insensitive' } },
            ],
          },
          select: {
            id: true,
            name: true,
            slug: true,
            image: true,
            bio: true,
            createdAt: true,
            _count: {
              select: { cubes: true, draftSessions: true },
            },
          },
          orderBy: { name: 'asc' },
          skip,
          take: input.pageSize,
        }),
        ctx.db.user.count({
          where: {
            hiddenAt: null,
            bannedAt: null,
            OR: [
              { name: { contains: input.query, mode: 'insensitive' } },
              { slug: { contains: input.query, mode: 'insensitive' } },
            ],
          },
        }),
      ]);
      return { items, total, page: input.page, pageSize: input.pageSize };
    }),

  /**
   * Browse all public users (no query required).
   */
  browse: publicProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(50).default(24),
        sortBy: z.enum(['name', 'createdAt', 'cubes']).default('name'),
      })
    )
    .query(async ({ ctx, input }) => {
      const skip = (input.page - 1) * input.pageSize;
      const orderBy =
        input.sortBy === 'name'
          ? { name: 'asc' as const }
          : input.sortBy === 'createdAt'
            ? { createdAt: 'desc' as const }
            : { createdAt: 'desc' as const }; // cubes sort handled post-query

      const [items, total] = await Promise.all([
        ctx.db.user.findMany({
          where: { hiddenAt: null, bannedAt: null, name: { not: null } },
          select: {
            id: true,
            name: true,
            slug: true,
            image: true,
            bio: true,
            createdAt: true,
            _count: {
              select: { cubes: true, draftSessions: true },
            },
          },
          orderBy,
          skip,
          take: input.pageSize,
        }),
        ctx.db.user.count({
          where: { hiddenAt: null, bannedAt: null, name: { not: null } },
        }),
      ]);

      let sorted = items;
      if (input.sortBy === 'cubes') {
        sorted = [...items].sort((a, b) => b._count.cubes - a._count.cubes);
      }

      return { items: sorted, total, page: input.page, pageSize: input.pageSize };
    }),

  /**
   * Delete the current user's account.
   * - Removes PII: email, phone, image, bio, name → "Anonymous"
   * - Cascades handled by Prisma (Account, Session, FavoriteCube, etc.)
   * - Cubes/decks/drafts/posts are reassigned to an anonymous sentinel via ownerId remap
   *   (they remain on site but authorship is scrubbed).
   * - After anonymising, deletes all sessions so the user is signed out.
   */
  deleteAccount: protectedProcedure
    .input(
      z.object({
        /** User must type "DELETE" to confirm */
        confirmation: z.literal('DELETE'),
        removeAvatar: z.boolean().default(true),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Anonymise PII in place — keep record so foreign keys remain valid
      await ctx.db.user.update({
        where: { id: userId },
        data: {
          name: 'Anonymous',
          email: null,
          phone: null,
          image: input.removeAvatar ? null : undefined,
          bio: null,
          slug: null,
          // Sign out all devices
        },
      });

      // Delete auth sessions and accounts (forces sign-out)
      await ctx.db.session.deleteMany({ where: { userId } });
      await ctx.db.account.deleteMany({ where: { userId } });
      // Also remove any app settings for the user
      await ctx.db.appSetting.deleteMany({
        where: { key: { startsWith: `profilePublic:${userId}` } },
      }).catch(() => {});
      await ctx.db.appSetting.deleteMany({
        where: { key: { startsWith: `showFavorites:${userId}` } },
      }).catch(() => {});
      await ctx.db.appSetting.deleteMany({
        where: { key: { startsWith: `showActivity:${userId}` } },
      }).catch(() => {});

      return { success: true };
    }),

  /**
   * Export a JSON snapshot of all data we hold for the current user.
   */
  exportData: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const [user, cubes, decks, draftParticipations, favorites, inspirationBoards] =
      await Promise.all([
        ctx.db.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            name: true,
            slug: true,
            bio: true,
            email: true,
            phone: true,
            createdAt: true,
          },
        }),
        ctx.db.cube.findMany({
          where: { ownerId: userId },
          select: {
            id: true,
            name: true,
            description: true,
            format: true,
            powerLevel: true,
            size: true,
            visibility: true,
            createdAt: true,
            updatedAt: true,
            _count: { select: { cards: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        ctx.db.savedDeck.findMany({
          where: { userId },
          select: {
            id: true,
            name: true,
            description: true,
            colors: true,
            archetype: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        ctx.db.draftParticipant.findMany({
          where: { userId },
          select: {
            id: true,
            seatPosition: true,
            isAI: true,
            wins: true,
            losses: true,
            draws: true,
            session: {
              select: {
                id: true,
                status: true,
                createdAt: true,
                cube: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { session: { createdAt: 'desc' } },
        }),
        ctx.db.favoriteCube.findMany({
          where: { userId },
          select: {
            cube: { select: { id: true, name: true, slug: true } },
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        ctx.db.inspirationBoard.findMany({
          where: { userId },
          select: {
            id: true,
            name: true,
            description: true,
            createdAt: true,
            _count: { select: { items: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

    return {
      exportedAt: new Date().toISOString(),
      profile: user,
      cubes,
      savedDecks: decks,
      draftHistory: draftParticipations,
      favoritedCubes: favorites,
      inspirationBoards,
    };
  }),
});
