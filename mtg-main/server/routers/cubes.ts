import { z } from 'zod';
import { createTRPCRouter, mergeRouters, protectedProcedure, publicProcedure } from '@/server/trpc';
import { deriveTokenNamesFromCube } from '@/lib/derive-tokens';
import { createNotification } from '@/lib/notifications';
import { upsertContact, trackEvent } from '@/lib/plunk';
import { resolveCubeStrategy, listCubeStrategies } from '@/lib/strategies/cube-strategies';
import {
  resolveReplacementStrategy,
  listReplacementStrategies,
} from '@/lib/strategies/replacement-strategies';
import {
  automaticReplacementPriority,
  selectAutomaticReplacements,
} from '@/lib/strategies/replacement-strategies/auto-select';
import { uniqueSlug } from '@/lib/slug';
import { assertContent } from '@/lib/moderation';
import {
  cubeFormSchema,
  cubeUpdateSchema,
  categorySchema,
  categoryUpdateSchema,
  addCardSchema,
  updateCardSchema,
  swapCardVersionSchema,
  bulkAddCardsSchema,
  bulkUpdateCardCategorySchema,
  addToMaybeboardSchema,
  bulkAddToMaybeboardSchema,
  searchCubesSchema,
  idSchema,
  createCubeListSchema,
  updateCubeListSchema,
  addCardToListSchema,
  removeCardFromListSchema,
} from '@/lib/validators';
import { TRPCError } from '@trpc/server';
import { scryfall } from '@/lib/api/scryfall';
import { cache, cacheKeys } from '@/lib/redis';
import { appendAutoChangelog } from '@/lib/auto-changelog';

/**
 * Resolve a cube identifier that may be either a CUID or a slug to the
 * canonical CUID stored in the database.  Throws NOT_FOUND if unresolvable.
 */
async function resolveCubeId(db: any, idOrSlug: string): Promise<string> {
  const cube = await db.cube.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    select: { id: true },
  });
  if (!cube) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
  }
  return cube.id;
}

const _cubesBaseRouter = createTRPCRouter({
  /**
   * Create a new cube
   */
  create: protectedProcedure.input(cubeFormSchema).mutation(async ({ ctx, input }) => {
    await assertContent(input.name, 'cube name');
    await assertContent(input.description, 'cube description');

    const { password, ...rest } = input;
    let passwordHash: string | undefined;
    if (password) {
      const bcrypt = await import('bcryptjs');
      passwordHash = await bcrypt.hash(password, 10);
    }

    const slug = await uniqueSlug(input.name);
    const cube = await ctx.db.cube.create({
      data: {
        ...rest,
        slug,
        ownerId: ctx.session.user.id,
        ...(passwordHash ? { passwordHash } : {}),
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    });

    // Invalidate user's cubes cache
    await cache.del(cacheKeys.userCubes(ctx.session.user.id));

    // Fire Plunk event — fire-and-forget so errors never block the response
    const ownerEmail = ctx.session.user.email;
    if (ownerEmail) {
      void trackEvent('cube-created', ownerEmail, {
        cubeName: cube.name,
        ownerName: cube.owner?.name ?? ctx.session.user.name ?? '',
      }).catch((err) => console.error('[Plunk] cube-created event failed:', err));
    }

    return cube;
  }),

  /**
   * Get multiple cubes by IDs
   */
  getByIds: publicProcedure
    .input(
      z.object({
        ids: z.array(z.string().cuid()),
      })
    )
    .query(async ({ ctx, input }) => {
      const cubes = await ctx.db.cube.findMany({
        where: {
          id: { in: input.ids },
          visibility: 'PUBLIC',
        },
        select: {
          id: true,
          name: true,
          description: true,
          size: true,
          format: true,
          powerLevel: true,
          visibility: true,
          slug: true,
          coverImage: true,
          createdAt: true,
          updatedAt: true,
          owner: {
            select: {
              id: true,
              name: true,
              image: true,
            },
          },
          _count: {
            select: {
              cards: true,
              draftSessions: true,
              follows: true,
            },
          },
          cards: {
            where: { imageUrl: { not: null } },
            select: { imageUrl: true, isKeyCard: true, name: true },
            orderBy: [{ isKeyCard: 'desc' }, { position: 'asc' }],
            take: 8,
          },
        },
      });

      return cubes;
    }),

  /**
   * Get card composition stats for multiple cubes at once (for compare page).
   * Returns { cubeId, manaCurve, colorCounts, typeCounts, rarityCounts, avgCmc, totalCards }
   * Only includes public cubes; private/unlisted cubes are silently omitted.
   */
  getCardStatsByIds: publicProcedure
    .input(z.object({ ids: z.array(z.string()).max(5) }))
    .query(async ({ ctx, input }) => {
      const results: Record<
        string,
        {
          cubeId: string;
          totalCards: number;
          nonLandCount: number;
          avgCmc: number;
          manaCurve: Record<string, number>;
          colorCounts: Record<string, number>;
          typeCounts: Record<string, number>;
          rarityCounts: Record<string, number>;
        }
      > = {};

      for (const id of input.ids) {
        const cube = await ctx.db.cube.findFirst({
          where: {
            OR: [{ id }, { slug: id }],
            visibility: { in: ['PUBLIC', 'UNLISTED'] },
          },
          select: { id: true },
        });
        if (!cube) continue;

        const cards = await ctx.db.cubeCard.findMany({
          where: { cubeId: cube.id },
          select: { cmc: true, colors: true, colorIdentity: true, type: true, rarity: true },
        });

        const CMC_MAX = 7;
        const manaCurve: Record<string, number> = {};
        for (let i = 0; i <= CMC_MAX; i++) manaCurve[String(i)] = 0;
        const colorCounts: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
        const typeCounts: Record<string, number> = {};
        const rarityCounts: Record<string, number> = {
          common: 0,
          uncommon: 0,
          rare: 0,
          mythic: 0,
        };

        let cmcSum = 0;
        let nonLandCount = 0;

        for (const card of cards) {
          const isLand = /\bland\b/i.test(card.type ?? '');

          if (!isLand) {
            const bucket = Math.min(Math.round(card.cmc ?? 0), CMC_MAX);
            manaCurve[String(bucket)] = (manaCurve[String(bucket)] ?? 0) + 1;
            cmcSum += card.cmc ?? 0;
            nonLandCount++;
          }

          const ci: string[] = (card.colorIdentity ?? card.colors ?? []) as string[];
          if (ci.length === 0) {
            colorCounts['C']!++;
          } else {
            for (const c of ci) {
              if (c in colorCounts) colorCounts[c]!++;
            }
          }

          const baseType = (card.type ?? '').replace(/\s*[—–-].*$/, '').trim();
          const primaryType = baseType.split(/\s+/).pop() ?? baseType;
          if (primaryType) typeCounts[primaryType] = (typeCounts[primaryType] ?? 0) + 1;

          const rarity = (card.rarity ?? '').toLowerCase();
          if (rarity in rarityCounts) rarityCounts[rarity]!++;
        }

        results[id] = {
          cubeId: cube.id,
          totalCards: cards.length,
          nonLandCount,
          avgCmc: nonLandCount > 0 ? cmcSum / nonLandCount : 0,
          manaCurve,
          colorCounts,
          typeCounts,
          rarityCounts,
        };
      }

      return results;
    }),

  /**
   * Get cube by ID
   */
  getById: publicProcedure.input(z.object({ id: z.string() })).query(async ({ ctx, input }) => {
    // Check cache — try both slug and id cache keys
    const cacheKey = cacheKeys.cube(input.id);
    const cached = await cache.get(cacheKey);
    if (cached) return cached;

    // Accept either a cuid (id) or a slug
    const cube = await ctx.db.cube.findFirst({
      where: {
        OR: [{ id: input.id }, { slug: input.id }],
      },
      select: {
        id: true,
        name: true,
        description: true,
        size: true,
        format: true,
        powerLevel: true,
        singleton: true,
        visibility: true,
        packSize: true,
        numPacks: true,
        ownerId: true,
        createdAt: true,
        updatedAt: true,
        slug: true,
        coverImage: true,
        featured: true,
        featuredAt: true,
        budgetLimit: true,
        status: true,
        complexity: true,
        houseRules: true,
        communityGamesOpen: true,
        owner: {
          select: {
            id: true,
            name: true,
            image: true,
            slug: true,
          },
        },
        _count: {
          select: {
            cards: true,
            maybeboard: true,
            favorites: true,
          },
        },
      },
    });

    if (!cube) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Cube not found',
      });
    }

    // Check visibility
    if (cube.visibility === 'PRIVATE' && cube.ownerId !== ctx.session?.user?.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'This cube is private',
      });
    }

    // Cache under both CUID and slug so either lookup hits the same entry
    // and invalidating either key correctly busts the cache
    await cache.set(cacheKeys.cube(cube.id), cube, 300);
    if (cube.slug) await cache.set(cacheKeys.cube(cube.slug), cube, 300);

    return cube;
  }),

  /**
   * Get user's cubes
   */
  getMyCubes: protectedProcedure.query(async ({ ctx }) => {
    const cubes = await ctx.db.cube.findMany({
      where: { ownerId: ctx.session.user.id },
      select: {
        id: true,
        name: true,
        description: true,
        size: true,
        format: true,
        powerLevel: true,
        singleton: true,
        visibility: true,
        packSize: true,
        numPacks: true,
        ownerId: true,
        createdAt: true,
        updatedAt: true,
        slug: true,
        coverImage: true,
        featured: true,
        _count: {
          select: {
            cards: true,
            maybeboard: true,
            favorites: true,
          },
        },
        cards: {
          where: { imageUrl: { not: null } },
          select: { imageUrl: true, isKeyCard: true, name: true },
          orderBy: [{ isKeyCard: 'desc' }, { position: 'asc' }],
          take: 8,
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return cubes;
  }),

  /**
   * Update cube
   */
  update: protectedProcedure.input(cubeUpdateSchema).mutation(async ({ ctx, input }) => {
    await assertContent(input.name, 'cube name');
    await assertContent(input.description, 'cube description');

    const { id, password, ...data } = input as any;

    // Handle password hashing if a new password is being set
    if (password !== undefined) {
      if (password === null || password === '') {
        (data as any).passwordHash = null;
      } else {
        const bcrypt = await import('bcryptjs');
        (data as any).passwordHash = await bcrypt.hash(password, 10);
      }
    }

    // Check ownership
    const cube = await ctx.db.cube.findUnique({
      where: { id },
      select: { ownerId: true, name: true, slug: true },
    });

    if (!cube) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Cube not found',
      });
    }

    if (cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to edit this cube',
      });
    }

    // Regenerate slug if name changed
    if (data.name && data.name !== cube.name) {
      (data as any).slug = await uniqueSlug(data.name, id);
    }

    const updated = await ctx.db.cube.update({
      where: { id },
      data,
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    });

    // Invalidate caches — delete both CUID and slug keys since getById
    // may have cached the cube under the slug when first fetched by slug URL
    await cache.del(cacheKeys.cube(id));
    if (cube.slug) await cache.del(cacheKeys.cube(cube.slug));
    await cache.del(cacheKeys.userCubes(ctx.session.user.id));

    return updated;
  }),

  /**
   * Delete cube
   */
  delete: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
    // Check ownership
    const cube = await ctx.db.cube.findUnique({
      where: { id: input.id },
      select: { ownerId: true },
    });

    if (!cube) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Cube not found',
      });
    }

    if (cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to delete this cube',
      });
    }

    await ctx.db.cube.delete({
      where: { id: input.id },
    });

    // Invalidate caches
    await cache.del(cacheKeys.cube(input.id));
    await cache.del(cacheKeys.userCubes(ctx.session.user.id));

    return { success: true };
  }),

  /**
   * Get cube cards
   */
  getCards: publicProcedure.input(idSchema).query(async ({ ctx, input }) => {
    const cubeId = await resolveCubeId(ctx.db, input.id);
    // Check cache first
    const cacheKey = cacheKeys.cubeCards(cubeId);
    const cached = await cache.get(cacheKey);
    if (cached) return cached;

    const cards = await ctx.db.cubeCard.findMany({
      where: { cubeId },
      include: {
        categories: { include: { category: true } },
      },
      orderBy: { position: 'asc' },
    });

    // Fetch full card data from Scryfall
    const scryfallIds = cards.map((c) => c.scryfallId);
    const cardData = await scryfall.getCards(scryfallIds);

    const cardsWithData = cards.map((card) => {
      const scryfallCard = cardData.find((c) => c.scryfallId === card.scryfallId);
      return {
        ...card,
        // Flatten to a simple array of category objects for easy consumption
        categories: card.categories.map((cc) => cc.category),
        categoryIds: card.categories.map((cc) => cc.categoryId),
        imageUrl: card.imageUrl ?? scryfallCard?.imageUrl ?? null,
        cardData: scryfallCard,
      };
    });

    // Cache the result under the canonical CUID key
    await cache.set(cacheKey, cardsWithData, 300); // 5 minutes

    return cardsWithData;
  }),

  /**
   * Add card to cube
   */
  addCard: protectedProcedure.input(addCardSchema).mutation(async ({ ctx, input }) => {
    await assertContent(input.notes, 'card notes');

    // Check ownership
    const cube = await ctx.db.cube.findUnique({
      where: { id: input.cubeId },
      select: { ownerId: true, size: true, _count: { select: { cards: true } } },
    });

    if (!cube) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Cube not found',
      });
    }

    if (cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to edit this cube',
      });
    }

    // Cube is over its configured size — allowed, but we flag it in the response.
    const overSizeWarning =
      cube._count.cards >= cube.size
        ? `This cube already has ${cube._count.cards} cards (configured size: ${cube.size}). Adding this card takes it over its configured size.`
        : null;

    // Check if card already exists
    const existing = await ctx.db.cubeCard.findUnique({
      where: {
        cubeId_scryfallId: {
          cubeId: input.cubeId,
          scryfallId: input.scryfallId,
        },
      },
    });

    if (existing) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Card already in cube',
      });
    }

    // Fetch card data from Scryfall
    const cardData = await scryfall.getCard(input.scryfallId);
    if (!cardData) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Card not found',
      });
    }

    const card = await ctx.db.cubeCard.create({
      data: {
        cubeId: input.cubeId,
        scryfallId: input.scryfallId,
        name: cardData.name,
        manaCost: cardData.manaCost,
        cmc: cardData.cmc,
        colors: cardData.colors,
        colorIdentity: cardData.colorIdentity,
        type: cardData.type,
        oracleText: cardData.oracleText ?? null,
        rarity: cardData.rarity,
        set: cardData.set,
        collectorNumber: cardData.collectorNumber,
        imageUrl: cardData.imageUrl,
        tags: input.tags,
        notes: input.notes,
        categories:
          input.categoryIds.length > 0
            ? { create: input.categoryIds.map((categoryId) => ({ categoryId })) }
            : undefined,
      },
    });

    // Invalidate caches
    await cache.del(cacheKeys.cubeCards(input.cubeId));
    await cache.del(cacheKeys.cube(input.cubeId));

    // Auto-changelog: record the addition
    await appendAutoChangelog(ctx.db, input.cubeId, ctx.session.user.id, [
      {
        changeType: 'add',
        scryfallId: card.scryfallId,
        cardName: card.name,
        imageUrl: card.imageUrl,
      },
    ]);

    return { ...card, warning: overSizeWarning };
  }),

  /**
   * Bulk add cards
   */
  bulkAddCards: protectedProcedure.input(bulkAddCardsSchema).mutation(async ({ ctx, input }) => {
    // Check ownership
    const cube = await ctx.db.cube.findUnique({
      where: { id: input.cubeId },
      select: { ownerId: true, size: true, _count: { select: { cards: true } } },
    });

    if (!cube) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Cube not found',
      });
    }

    if (cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to edit this cube',
      });
    }

    // Cube size is a soft cap — adding over it is allowed; we return a warning instead.
    const newTotal = cube._count.cards + input.cards.length;
    const overSizeWarning =
      newTotal > cube.size
        ? `Adding ${input.cards.length} card${input.cards.length !== 1 ? 's' : ''} brings your cube to ${newTotal} cards, over its configured size of ${cube.size}.`
        : null;

    // Build records directly from client-supplied card data (no Scryfall re-fetch needed)
    // createMany can't nest relations, so insert cards first then batch-insert join rows.
    const cardsToCreate = input.cards.map((card, index) => ({
      cubeId: input.cubeId,
      scryfallId: card.scryfallId,
      name: card.name,
      manaCost: card.manaCost,
      cmc: card.cmc,
      colors: card.colors,
      colorIdentity: card.colorIdentity,
      type: card.type,
      oracleText: card.oracleText ?? null,
      rarity: card.rarity,
      set: card.set,
      collectorNumber: card.collectorNumber,
      imageUrl: card.imageUrl,
      position: index,
    }));

    const result = await ctx.db.cubeCard.createMany({
      data: cardsToCreate,
      skipDuplicates: true,
    });

    // Insert category join rows for any cards that specified categoryIds
    const joinRows: { cubeCardId: string; categoryId: string }[] = [];
    for (const card of input.cards) {
      if (!card.categoryIds.length) continue;
      const created = await ctx.db.cubeCard.findUnique({
        where: { cubeId_scryfallId: { cubeId: input.cubeId, scryfallId: card.scryfallId } },
        select: { id: true },
      });
      if (created) {
        for (const categoryId of card.categoryIds) {
          joinRows.push({ cubeCardId: created.id, categoryId });
        }
      }
    }
    if (joinRows.length > 0) {
      await ctx.db.cubeCardCategory.createMany({ data: joinRows, skipDuplicates: true });
    }

    // Invalidate caches
    await cache.del(cacheKeys.cubeCards(input.cubeId));
    await cache.del(cacheKeys.cube(input.cubeId));

    // Auto-changelog: record each added card
    if (result.count > 0) {
      await appendAutoChangelog(
        ctx.db,
        input.cubeId,
        ctx.session.user.id,
        input.cards.map((c) => ({
          changeType: 'add' as const,
          scryfallId: c.scryfallId,
          cardName: c.name,
          imageUrl: c.imageUrl,
        }))
      );
    }

    return { count: result.count, warning: overSizeWarning };
  }),

  /**
   * Update card
   */
  updateCard: protectedProcedure.input(updateCardSchema).mutation(async ({ ctx, input }) => {
    await assertContent(input.notes, 'card notes');

    const { id, categoryIds, ...rest } = input;

    // Check ownership
    const card = await ctx.db.cubeCard.findUnique({
      where: { id },
      include: { cube: { select: { ownerId: true } } },
    });

    if (!card) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Card not found',
      });
    }

    if (card.cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to edit this card',
      });
    }

    // Update scalar fields
    const updated = await ctx.db.cubeCard.update({
      where: { id },
      data: rest,
    });

    // Replace category memberships if categoryIds was provided
    if (categoryIds !== undefined) {
      await ctx.db.cubeCardCategory.deleteMany({ where: { cubeCardId: id } });
      if (categoryIds.length > 0) {
        await ctx.db.cubeCardCategory.createMany({
          data: categoryIds.map((categoryId) => ({ cubeCardId: id, categoryId })),
          skipDuplicates: true,
        });
      }
    }

    // Invalidate caches
    await cache.del(cacheKeys.cubeCards(card.cubeId));

    return updated;
  }),

  /**
   * Return all available printings of a card by name.
   * Used by the version-picker dialog on the cube detail page.
   */
  getCardVersions: publicProcedure
    .input(z.object({ name: z.string().min(1) }))
    .query(async ({ input }) => {
      return scryfall.getCardVersions(input.name);
    }),

  /**
   * Swap a cube card to a different printing of the same card.
   * Updates scryfallId, imageUrl, set, and collectorNumber in place.
   * The card's name, oracle text, and all other gameplay data are unchanged.
   */
  swapCardVersion: protectedProcedure
    .input(swapCardVersionSchema)
    .mutation(async ({ ctx, input }) => {
      const { cubeCardId, newScryfallId } = input;

      // Verify ownership
      const cubeCard = await ctx.db.cubeCard.findUnique({
        where: { id: cubeCardId },
        include: { cube: { select: { ownerId: true, id: true } } },
      });
      if (!cubeCard) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Card not found.' });
      }
      if (cubeCard.cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'You do not own this cube.' });
      }

      // Fetch the new printing from local cache (falls back to Scryfall live)
      const newCard = await scryfall.getCard(newScryfallId);
      if (!newCard) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Card printing not found.' });
      }

      // Update only the printing-specific fields — gameplay data stays the same
      const updated = await ctx.db.cubeCard.update({
        where: { id: cubeCardId },
        data: {
          scryfallId: newCard.scryfallId,
          imageUrl: newCard.imageUrl ?? null,
          set: newCard.set,
          collectorNumber: newCard.collectorNumber,
        },
      });

      await cache.del(cacheKeys.cubeCards(cubeCard.cube.id));
      await cache.del(cacheKeys.cube(cubeCard.cube.id));

      // Auto-changelog: record the printing change
      await appendAutoChangelog(ctx.db, cubeCard.cube.id, ctx.session.user.id, [
        {
          changeType: 'printing_change',
          scryfallId: newCard.scryfallId,
          cardName: cubeCard.name,
          imageUrl: newCard.imageUrl ?? cubeCard.imageUrl,
        },
      ]);

      return updated;
    }),

  /**
   * Bulk assign a category to multiple cube cards at once.
   */
  bulkUpdateCardCategory: protectedProcedure
    .input(bulkUpdateCardCategorySchema)
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You do not have permission to edit this cube',
        });
      }

      // Verify all card IDs belong to this cube
      const validCards = await ctx.db.cubeCard.findMany({
        where: { id: { in: input.cardIds }, cubeId: input.cubeId },
        select: { id: true },
      });
      const validIds = validCards.map((c) => c.id);

      if (input.categoryId === null) {
        // Remove all category memberships for the selected cards
        await ctx.db.cubeCardCategory.deleteMany({ where: { cubeCardId: { in: validIds } } });
      } else if (input.additive) {
        // Add this category to the selected cards without removing existing ones
        await ctx.db.cubeCardCategory.createMany({
          data: validIds.map((cubeCardId) => ({ cubeCardId, categoryId: input.categoryId! })),
          skipDuplicates: true,
        });
      } else {
        // Replace: delete existing membership for this specific category from all cards,
        // then add it back for the selected cards only.
        // (Other existing categories on the card are untouched.)
        await ctx.db.cubeCardCategory.deleteMany({
          where: { cubeCardId: { in: validIds }, categoryId: input.categoryId },
        });
        await ctx.db.cubeCardCategory.createMany({
          data: validIds.map((cubeCardId) => ({ cubeCardId, categoryId: input.categoryId! })),
          skipDuplicates: true,
        });
      }

      await cache.del(cacheKeys.cubeCards(input.cubeId));
      return { count: validIds.length };
    }),

  /**
   * Remove card from cube.
   * Deletes the CubeCard row and marks any DraftPackCard snapshots that
   * reference it as removedFromCube=true so historical drafts stay intact
   * but the UI can indicate the card is no longer in the cube.
   */
  removeCard: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
    // Check ownership
    const card = await ctx.db.cubeCard.findUnique({
      where: { id: input.id },
      include: { cube: { select: { ownerId: true } } },
    });

    if (!card) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Card not found',
      });
    }

    if (card.cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to remove this card',
      });
    }

    // Mark all draft pack card snapshots referencing this cube card as removed
    await ctx.db.draftPackCard.updateMany({
      where: { cubeCardId: input.id },
      data: { removedFromCube: true },
    });

    await ctx.db.cubeCard.delete({
      where: { id: input.id },
    });

    // Invalidate caches
    await cache.del(cacheKeys.cubeCards(card.cubeId));
    await cache.del(cacheKeys.cube(card.cubeId));

    // Auto-changelog: record the cut
    await appendAutoChangelog(ctx.db, card.cubeId, ctx.session.user.id, [
      {
        changeType: 'cut',
        scryfallId: card.scryfallId,
        cardName: card.name,
        imageUrl: card.imageUrl,
      },
    ]);

    return { success: true };
  }),

  /**
   * Remove card from cube AND permanently delete all its draft history.
   * DraftPackCard rows referencing this cube card are deleted outright.
   * Use when the owner wants a clean slate with no trace in past drafts.
   */
  removeCardAndHistory: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
    const card = await ctx.db.cubeCard.findUnique({
      where: { id: input.id },
      include: { cube: { select: { ownerId: true } } },
    });

    if (!card) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Card not found' });
    }

    if (card.cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to remove this card',
      });
    }

    // Hard-delete all draft pack card snapshots for this cube card
    await ctx.db.draftPackCard.deleteMany({
      where: { cubeCardId: input.id },
    });

    await ctx.db.cubeCard.delete({
      where: { id: input.id },
    });

    // Invalidate caches
    await cache.del(cacheKeys.cubeCards(card.cubeId));
    await cache.del(cacheKeys.cube(card.cubeId));

    // Auto-changelog: record the cut (same as removeCard)
    await appendAutoChangelog(ctx.db, card.cubeId, ctx.session.user.id, [
      {
        changeType: 'cut',
        scryfallId: card.scryfallId,
        cardName: card.name,
        imageUrl: card.imageUrl,
      },
    ]);

    return { success: true };
  }),

  /**
   * Create category
   */
  createCategory: protectedProcedure.input(categorySchema).mutation(async ({ ctx, input }) => {
    // Check ownership
    const cube = await ctx.db.cube.findUnique({
      where: { id: input.cubeId },
      select: { ownerId: true },
    });

    if (!cube) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Cube not found',
      });
    }

    if (cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to edit this cube',
      });
    }

    const category = await ctx.db.category.create({
      data: input,
    });

    // Invalidate cache
    await cache.del(cacheKeys.cubeCards(input.cubeId));

    return category;
  }),

  /**
   * Get categories
   */
  getCategories: publicProcedure.input(idSchema).query(async ({ ctx, input }) => {
    const cubeId = await resolveCubeId(ctx.db, input.id);
    const categories = await ctx.db.category.findMany({
      where: { cubeId },
      include: {
        _count: {
          select: { cards: true },
        },
      },
      orderBy: { position: 'asc' },
    });

    return categories;
  }),

  /**
   * Update category
   */
  updateCategory: protectedProcedure
    .input(categoryUpdateSchema)
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;

      // Check ownership
      const category = await ctx.db.category.findUnique({
        where: { id },
        include: { cube: { select: { ownerId: true } } },
      });

      if (!category) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Category not found',
        });
      }

      if (category.cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You do not have permission to edit this category',
        });
      }

      const updated = await ctx.db.category.update({
        where: { id },
        data,
      });

      // Invalidate cache
      await cache.del(cacheKeys.cubeCards(category.cubeId));

      return updated;
    }),

  /**
   * Delete category
   */
  deleteCategory: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
    // Check ownership
    const category = await ctx.db.category.findUnique({
      where: { id: input.id },
      include: { cube: { select: { ownerId: true } } },
    });

    if (!category) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Category not found',
      });
    }

    if (category.cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to delete this category',
      });
    }

    await ctx.db.category.delete({
      where: { id: input.id },
    });

    // Invalidate cache
    await cache.del(cacheKeys.cubeCards(category.cubeId));

    return { success: true };
  }),

  /**
   * Search cubes
   */
  search: publicProcedure.input(searchCubesSchema).query(async ({ ctx, input }) => {
    const { page, pageSize, sortBy, sortOrder, ...filters } = input;
    const skip = (page - 1) * pageSize;

    const where: any = {
      visibility: filters.visibility || 'PUBLIC',
    };

    if (filters.query) {
      where.OR = [
        { name: { contains: filters.query, mode: 'insensitive' } },
        { description: { contains: filters.query, mode: 'insensitive' } },
      ];
    }

    if (filters.format && filters.format.length > 0) {
      where.format = { in: filters.format };
    }

    if (filters.powerLevel && filters.powerLevel.length > 0) {
      where.powerLevel = { in: filters.powerLevel };
    }

    if (filters.sizeMin !== undefined) {
      where.size = { ...where.size, gte: filters.sizeMin };
    }

    if (filters.sizeMax !== undefined) {
      where.size = { ...where.size, lte: filters.sizeMax };
    }

    const [cubes, total] = await Promise.all([
      ctx.db.cube.findMany({
        where,
        select: {
          id: true,
          name: true,
          description: true,
          size: true,
          format: true,
          powerLevel: true,
          singleton: true,
          visibility: true,
          createdAt: true,
          updatedAt: true,
          slug: true,
          coverImage: true,
          featured: true,
          owner: {
            select: {
              id: true,
              name: true,
              slug: true,
              image: true,
            },
          },
          _count: {
            select: {
              cards: true,
              favorites: true,
            },
          },
          cards: {
            where: { imageUrl: { not: null } },
            select: { imageUrl: true, isKeyCard: true, name: true },
            orderBy: [{ isKeyCard: 'desc' }, { position: 'asc' }],
            take: 8,
          },
        },
        orderBy:
          sortBy === 'favorites' ? { favorites: { _count: sortOrder } } : { [sortBy]: sortOrder },
        skip,
        take: pageSize,
      }),
      ctx.db.cube.count({ where }),
    ]);

    return {
      items: cubes,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }),

  /**
   * Get key cards for a cube (public — used by the cube card carousel)
   */
  getKeyCards: publicProcedure.input(idSchema).query(async ({ ctx, input }) => {
    const cubeId = await resolveCubeId(ctx.db, input.id);
    const cards = await ctx.db.cubeCard.findMany({
      where: { cubeId, imageUrl: { not: null } },
      select: { id: true, name: true, imageUrl: true, isKeyCard: true, position: true },
      orderBy: [{ isKeyCard: 'desc' }, { position: 'asc' }],
      take: 20,
    });
    return cards;
  }),

  /**
   * Set key cards for a cube (owner only). Replaces the full set.
   * Pass an array of CubeCard IDs that should be flagged as key cards.
   */
  setKeyCards: protectedProcedure
    .input(
      z.object({
        cubeId: z.string().cuid(),
        cardIds: z.array(z.string().cuid()).max(8),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Ownership check
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not your cube' });

      // Clear all then set the selected ones in a transaction
      await ctx.db.$transaction([
        ctx.db.cubeCard.updateMany({
          where: { cubeId: input.cubeId },
          data: { isKeyCard: false },
        }),
        ...(input.cardIds.length > 0
          ? [
              ctx.db.cubeCard.updateMany({
                where: { cubeId: input.cubeId, id: { in: input.cardIds } },
                data: { isKeyCard: true },
              }),
            ]
          : []),
      ]);

      // Bust cache
      await cache.del(cacheKeys.cube(input.cubeId));
      await cache.del(cacheKeys.cubeCards(input.cubeId));

      return { success: true };
    }),

  /**
   * Toggle favorite
   */
  isFavorited: publicProcedure.input(idSchema).query(async ({ ctx, input }) => {
    if (!ctx.session?.user?.id) return { favorited: false };
    const cubeId = await resolveCubeId(ctx.db, input.id);
    const existing = await ctx.db.favoriteCube.findUnique({
      where: {
        userId_cubeId: {
          userId: ctx.session.user.id,
          cubeId,
        },
      },
      select: { id: true },
    });
    return { favorited: !!existing };
  }),

  toggleFavorite: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
    const cubeId = await resolveCubeId(ctx.db, input.id);
    const existing = await ctx.db.favoriteCube.findUnique({
      where: {
        userId_cubeId: {
          userId: ctx.session.user.id,
          cubeId,
        },
      },
    });

    if (existing) {
      await ctx.db.favoriteCube.delete({
        where: { id: existing.id },
      });
      // Bust the cube cache so _count.favorites is fresh on next load
      await cache.del(cacheKeys.cube(cubeId));
      return { favorited: false };
    } else {
      await ctx.db.favoriteCube.create({
        data: {
          userId: ctx.session.user.id,
          cubeId,
        },
      });
      await cache.del(cacheKeys.cube(cubeId));

      // Notify the cube owner via Plunk — fire-and-forget
      const favedByEmail = ctx.session.user.email;
      if (favedByEmail) {
        void ctx.db.cube
          .findUnique({
            where: { id: cubeId },
            select: { name: true, owner: { select: { email: true, name: true } } },
          })
          .then((cubeData) => {
            if (!cubeData?.owner?.email) return;
            const ownerEmail = cubeData.owner.email;
            return upsertContact(ownerEmail).then(() =>
              trackEvent('cube-favorited', ownerEmail, {
                cubeName: cubeData.name,
                ownerName: cubeData.owner?.name ?? '',
                favedBy: ctx.session.user.name ?? favedByEmail,
              })
            );
          })
          .catch((err) => console.error('[Plunk] cube-favorited event failed:', err));
      }

      // In-app notification — fire-and-forget
      void ctx.db.cube
        .findUnique({
          where: { id: cubeId },
          select: {
            id: true,
            name: true,
            slug: true,
            ownerId: true,
            owner: { select: { id: true } },
          },
        })
        .then((cubeData) => {
          if (!cubeData || cubeData.ownerId === ctx.session.user.id) return; // don't notify self
          const cubeLink = `/cubes/${cubeData.slug ?? cubeData.id}`;
          const favedByName = ctx.session.user.name ?? 'Someone';
          return createNotification({
            userId: cubeData.ownerId,
            type: 'cube_favorited',
            title: 'Someone favorited your cube',
            body: `${favedByName} added "${cubeData.name}" to their favorites`,
            link: cubeLink,
            actorImage: ctx.session.user.image ?? undefined,
          });
        })
        .catch(() => {});

      return { favorited: true };
    }
  }),

  /**
   * Get favorites
   */
  getFavorites: protectedProcedure.query(async ({ ctx }) => {
    const favorites = await ctx.db.favoriteCube.findMany({
      where: { userId: ctx.session.user.id },
      select: {
        cube: {
          select: {
            id: true,
            name: true,
            description: true,
            size: true,
            format: true,
            powerLevel: true,
            singleton: true,
            visibility: true,
            slug: true,
            coverImage: true,
            createdAt: true,
            updatedAt: true,
            owner: {
              select: { id: true, name: true, slug: true, image: true },
            },
            _count: {
              select: { cards: true, favorites: true },
            },
            cards: {
              where: { imageUrl: { not: null } },
              select: { imageUrl: true, isKeyCard: true, name: true },
              orderBy: [{ isKeyCard: 'desc' }, { position: 'asc' }],
              take: 8,
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return favorites.map((f) => f.cube);
  }),

  /**
   * Get maybeboard
   */
  getMaybeboard: publicProcedure
    .input(z.object({ cubeId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const maybeboard = await ctx.db.maybeboardCard.findMany({
        where: { cubeId },
        orderBy: [{ priority: 'desc' }, { addedAt: 'desc' }],
      });

      return maybeboard;
    }),

  /**
   * Add to maybeboard
   */
  addToMaybeboard: protectedProcedure
    .input(addToMaybeboardSchema)
    .mutation(async ({ ctx, input }) => {
      // Check ownership
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });

      if (!cube) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Cube not found',
        });
      }

      if (cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You do not have permission to edit this cube',
        });
      }

      // Fetch card data from Scryfall
      const cardData = await scryfall.getCard(input.scryfallId);

      const maybeboardCard = await ctx.db.maybeboardCard.create({
        data: {
          cubeId: input.cubeId,
          scryfallId: input.scryfallId,
          name: cardData.name,
          manaCost: cardData.mana_cost,
          cmc: cardData.cmc,
          colors: cardData.colors || [],
          colorIdentity: cardData.color_identity || [],
          type: cardData.type_line,
          oracleText: cardData.oracle_text,
          power: cardData.power,
          toughness: cardData.toughness,
          loyalty: cardData.loyalty,
          rarity: cardData.rarity,
          set: cardData.set,
          setName: cardData.set_name,
          collectorNumber: cardData.collector_number,
          imageUrl: cardData.image_uris?.normal || cardData.image_uris?.large,
          notes: input.notes,
          priority: input.priority,
          reason: input.reason,
        },
      });

      return maybeboardCard;
    }),

  /**
   * Remove from maybeboard
   */
  removeFromMaybeboard: protectedProcedure
    .input(
      z.object({
        cubeId: z.string().min(1),
        scryfallId: z.string().uuid(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      // Check ownership
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });

      if (!cube) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Cube not found',
        });
      }

      if (cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You do not have permission to edit this cube',
        });
      }

      await ctx.db.maybeboardCard.deleteMany({
        where: {
          cubeId,
          scryfallId: input.scryfallId,
        },
      });

      return { success: true };
    }),

  /**
   * Bulk add cards to maybeboard (client-supplied card data, no Scryfall re-fetch)
   */
  bulkAddToMaybeboard: protectedProcedure
    .input(bulkAddToMaybeboardSchema)
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });

      if (!cube) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      }

      if (cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You do not have permission to edit this cube',
        });
      }

      await ctx.db.maybeboardCard.createMany({
        data: input.cards.map((card) => ({
          cubeId,
          scryfallId: card.scryfallId,
          name: card.name,
          manaCost: card.manaCost,
          cmc: card.cmc,
          colors: card.colors,
          colorIdentity: card.colorIdentity,
          type: card.type,
          rarity: card.rarity,
          set: card.set,
          collectorNumber: card.collectorNumber,
          imageUrl: card.imageUrl,
          priority: 0,
        })),
        skipDuplicates: true,
      });

      return { count: input.cards.length };
    }),

  /**
   * Move a card from the maybeboard to the mainboard.
   * Adds to CubeCard and deletes the MaybeboardCard atomically.
   */
  moveToMainboard: protectedProcedure
    .input(z.object({ cubeId: z.string().min(1), scryfallId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });

      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      const maybe = await ctx.db.maybeboardCard.findFirst({
        where: { cubeId, scryfallId: input.scryfallId },
      });

      if (!maybe) throw new TRPCError({ code: 'NOT_FOUND', message: 'Card not in maybeboard' });

      await ctx.db.$transaction([
        ctx.db.cubeCard.upsert({
          where: { cubeId_scryfallId: { cubeId, scryfallId: input.scryfallId } },
          update: {},
          create: {
            cubeId,
            scryfallId: maybe.scryfallId,
            name: maybe.name,
            manaCost: maybe.manaCost,
            cmc: maybe.cmc,
            colors: maybe.colors,
            colorIdentity: maybe.colorIdentity,
            type: maybe.type,
            rarity: maybe.rarity,
            set: maybe.set,
            collectorNumber: maybe.collectorNumber,
            imageUrl: maybe.imageUrl,
            position: 0,
          },
        }),
        ctx.db.maybeboardCard.deleteMany({
          where: { cubeId, scryfallId: input.scryfallId },
        }),
      ]);

      await cache.del(cacheKeys.cubeCards(cubeId));

      // Auto-changelog: maybeboard promotion counts as an add from mainboard's perspective
      await appendAutoChangelog(ctx.db, cubeId, ctx.session.user.id, [
        {
          changeType: 'add',
          scryfallId: maybe.scryfallId,
          cardName: maybe.name,
          imageUrl: maybe.imageUrl,
        },
      ]);

      return { success: true };
    }),

  /**
   * Move a card from the mainboard to the maybeboard.
   * Adds to MaybeboardCard and deletes the CubeCard atomically.
   */
  moveToMaybeboard: protectedProcedure
    .input(z.object({ cubeId: z.string().min(1), scryfallId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });

      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      const isAdmin = (ctx.session.user as any).role === 'ADMIN';
      if (cube.ownerId !== ctx.session.user.id && !isAdmin)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      const mainCard = await ctx.db.cubeCard.findFirst({
        where: { cubeId, scryfallId: input.scryfallId },
      });

      if (!mainCard) throw new TRPCError({ code: 'NOT_FOUND', message: 'Card not in cube' });

      await ctx.db.$transaction([
        ctx.db.maybeboardCard.upsert({
          where: { cubeId_scryfallId: { cubeId, scryfallId: input.scryfallId } },
          update: {},
          create: {
            cubeId,
            scryfallId: mainCard.scryfallId,
            name: mainCard.name,
            manaCost: mainCard.manaCost,
            cmc: mainCard.cmc,
            colors: mainCard.colors,
            colorIdentity: mainCard.colorIdentity,
            type: mainCard.type,
            rarity: mainCard.rarity,
            set: mainCard.set,
            collectorNumber: mainCard.collectorNumber,
            imageUrl: mainCard.imageUrl,
            priority: 0,
          },
        }),
        ctx.db.cubeCard.delete({ where: { id: mainCard.id } }),
      ]);

      await cache.del(cacheKeys.cubeCards(cubeId));

      // Auto-changelog: demote to maybeboard counts as a cut from mainboard
      await appendAutoChangelog(ctx.db, cubeId, ctx.session.user.id, [
        {
          changeType: 'cut',
          scryfallId: mainCard.scryfallId,
          cardName: mainCard.name,
          imageUrl: mainCard.imageUrl,
        },
      ]);

      return { success: true };
    }),

  /**
   * Aggregate stats for the Discover page.
   * All counts are scoped to PUBLIC cubes only.
   */
  getDiscoverStats: publicProcedure.query(async ({ ctx }) => {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [totalCubes, thisWeek, totalFavorites, designerRows] = await Promise.all([
      ctx.db.cube.count({ where: { visibility: 'PUBLIC' } }),
      ctx.db.cube.count({ where: { visibility: 'PUBLIC', createdAt: { gte: weekAgo } } }),
      ctx.db.favoriteCube.count(),
      // Count distinct owners of public cubes
      ctx.db.cube.groupBy({ by: ['ownerId'], where: { visibility: 'PUBLIC' } }),
    ]);

    return {
      totalCubes,
      totalDesigners: designerRows.length,
      thisWeek,
      totalFavorites,
    };
  }),

  /**
   * List all available cube-building strategies.
   */
  listCubeStrategies: publicProcedure.query(() =>
    listCubeStrategies().map(({ fn: _fn, ...rest }) => rest)
  ),

  /**
   * Generate a cube from strategy parameters.
   *
   * Flow:
   *  1. Build a Prisma WHERE clause from params.
   *  2. Fetch up to 4× targetSize candidate cards from CardCache (distinct by name).
   *  3. Run the selected strategy to pick the best `targetSize` cards.
   *  4. Create the cube record via the normal `create` path.
   *  5. Bulk-insert the selected cards.
   *  6. Return the new cube (id + slug).
   */
  generateCube: protectedProcedure
    .input(
      z.object({
        // ── Cube metadata ─────────────────────────────────────────────────
        name: z.string().min(1).max(100),
        description: z.string().max(5000).optional(),
        format: z.enum([
          'VINTAGE',
          'LEGACY',
          'MODERN',
          'PIONEER',
          'STANDARD',
          'PEASANT',
          'PAUPER',
          'CUSTOM',
        ]),
        powerLevel: z.enum(['POWERED', 'UNPOWERED', 'BUDGET', 'CASUAL']),
        visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']).default('PUBLIC'),
        targetSize: z.number().int().min(36).max(720).default(360),
        // ── Strategy ──────────────────────────────────────────────────────
        strategy: z.string().max(64).default('balanced-v1'),
        // ── Card-pool filters ─────────────────────────────────────────────
        /** WUBRG letters to include.  Empty = all colours. */
        colors: z.array(z.string().length(1)).max(5).default([]),
        /** Per-card USD price cap. */
        budgetMax: z.number().positive().optional(),
        /** Total cube USD price cap (sum of all selected cards). */
        cubeBudgetMax: z.number().positive().optional(),
        cmcMax: z.number().int().min(1).max(20).optional(),
        rarityFilter: z.enum(['any', 'no-mythic', 'no-rare', 'common-uncommon']).default('any'),
        themeKeyword: z.string().max(80).optional(),
        /** One or more creature subtypes for the tribal strategy. */
        tribalTypes: z.array(z.string().max(50)).max(10).default([]),
        /**
         * Number of top-rarity staple slots to fill AFTER the strategy runs.
         * Fills the gap between selected.length and targetSize with the
         * highest-rarity cards from the full (unfiltered-for-tribe) pool.
         * 0 = disabled.
         */
        staplesCount: z.number().int().min(0).max(360).default(0),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await assertContent(input.name, 'cube name');
      await assertContent(input.description ?? '', 'cube description');

      // ── 1. Build candidate pool WHERE clause ─────────────────────────
      const and: any[] = [
        // Exclude basic lands and tokens by default
        { NOT: { type: { contains: 'Basic', mode: 'insensitive' } } },
        { NOT: { type: { contains: 'Token', mode: 'insensitive' } } },
        { NOT: { type: { contains: 'Card // Card', mode: 'insensitive' } } },
      ];

      if (input.colors.length > 0) {
        // Card must contain AT LEAST ONE of the requested colours in its colour identity
        and.push({ OR: input.colors.map((c) => ({ colorIdentity: { has: c } })) });
      }

      if (input.budgetMax !== undefined) {
        and.push({ prices: { path: ['usd'], not: null } });
      }

      if (input.cmcMax !== undefined) {
        and.push({ cmc: { lte: input.cmcMax } });
      }

      if (input.rarityFilter === 'no-mythic') {
        and.push({ rarity: { not: 'mythic' } });
      } else if (input.rarityFilter === 'no-rare') {
        and.push({ NOT: { rarity: { in: ['rare', 'mythic'] } } });
      } else if (input.rarityFilter === 'common-uncommon') {
        and.push({ rarity: { in: ['common', 'uncommon'] } });
      }

      if (input.themeKeyword) {
        and.push({ oracleText: { contains: input.themeKeyword, mode: 'insensitive' } });
      }

      // For tribal: fetch cards matching ANY of the tribes (cards are split by strategy)
      if (input.tribalTypes.length > 0) {
        and.push({
          OR: input.tribalTypes.flatMap((tribe) => [
            { type: { contains: tribe, mode: 'insensitive' as const } },
            { oracleText: { contains: tribe, mode: 'insensitive' as const } },
          ]),
        });
      }

      // ── 2. Fetch candidate cards ──────────────────────────────────────
      const candidateRows = await ctx.db.cardCache.findMany({
        where: and.length > 0 ? { AND: and } : undefined,
        distinct: ['name'],
        orderBy: [{ name: 'asc' }],
        take: input.targetSize * 4, // generous pool for the strategy to pick from
        select: {
          scryfallId: true,
          name: true,
          manaCost: true,
          cmc: true,
          colors: true,
          colorIdentity: true,
          type: true,
          oracleText: true,
          rarity: true,
          set: true,
          imageUrl: true,
          collectorNumber: true,
          prices: true,
        },
      });

      // Price filter is applied in JS (Prisma JSON numeric comparisons unreliable)
      let candidates = candidateRows as any[];
      if (input.budgetMax !== undefined) {
        candidates = candidates.filter((c) => {
          const usd = parseFloat((c.prices as any)?.usd ?? '');
          return !isNaN(usd) && usd <= input.budgetMax!;
        });
      }

      // ── 2b. Apply total-cube budget cap ──────────────────────────────
      // Sort by price ascending so cheapest cards fill the cube first,
      // then walk the list accumulating cost until the cap is hit.
      if (input.cubeBudgetMax !== undefined) {
        const sorted = [...candidates].sort((a, b) => {
          const aUsd = parseFloat((a.prices as any)?.usd ?? '0') || 0;
          const bUsd = parseFloat((b.prices as any)?.usd ?? '0') || 0;
          return aUsd - bUsd;
        });
        let running = 0;
        candidates = sorted.filter((c) => {
          const usd = parseFloat((c.prices as any)?.usd ?? '0') || 0;
          if (running + usd > input.cubeBudgetMax!) return false;
          running += usd;
          return true;
        });
      }

      if (candidates.length < 10) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Only ${candidates.length} cards match your filters — try broadening your search.`,
        });
      }

      // ── 3. Run strategy ───────────────────────────────────────────────
      const strategyFn = resolveCubeStrategy(input.strategy);
      let selected = strategyFn(candidates, {
        targetSize: input.targetSize,
        colors: input.colors,
        budgetMax: input.budgetMax,
        cmcMax: input.cmcMax,
        rarityFilter: input.rarityFilter,
        themeKeyword: input.themeKeyword,
        tribalTypes: input.tribalTypes,
        staplesCount: input.staplesCount,
      }).slice(0, input.targetSize);

      // ── 3b. Fill remaining slots with staples ─────────────────────────
      const staplesNeeded = Math.min(input.staplesCount, input.targetSize - selected.length);
      if (staplesNeeded > 0) {
        const usedIds = new Set(selected.map((c: any) => c.scryfallId));

        // Fetch staple candidates: high-rarity, no filters except basic exclusions,
        // same colour constraint if set (so staples match the cube's identity)
        const stapleBase: any[] = [
          { NOT: { type: { contains: 'Basic', mode: 'insensitive' } } },
          { NOT: { type: { contains: 'Token', mode: 'insensitive' } } },
          { NOT: { type: { contains: 'Card // Card', mode: 'insensitive' } } },
          { rarity: { in: ['rare', 'mythic'] } },
        ];
        if (input.colors.length > 0) {
          stapleBase.push({ OR: input.colors.map((c: string) => ({ colorIdentity: { has: c } })) });
        }
        const stapleRows = await ctx.db.cardCache.findMany({
          where: { AND: stapleBase },
          distinct: ['name'],
          orderBy: [{ rarity: 'desc' }, { name: 'asc' }],
          take: staplesNeeded * 4,
          select: {
            scryfallId: true,
            name: true,
            manaCost: true,
            cmc: true,
            colors: true,
            colorIdentity: true,
            type: true,
            oracleText: true,
            rarity: true,
            set: true,
            imageUrl: true,
            collectorNumber: true,
            prices: true,
          },
        });
        const staples = (stapleRows as any[])
          .filter((c) => !usedIds.has(c.scryfallId))
          .slice(0, staplesNeeded);
        selected = [...selected, ...staples];
      }

      // ── 4. Determine categories to create ────────────────────────────
      // Build a list of { name, cardScryfallIds[] } groups.
      // Tribal:    one category per tribe + "Staples" if staplesNeeded > 0
      // Other:     one category named after the strategy label + "Staples" if applicable
      const strategyEntry = listCubeStrategies().find((e) => e.name === input.strategy);
      const strategyLabel = strategyEntry?.meta.label ?? input.strategy;

      type CategoryGroup = { name: string; ids: Set<string> };
      const groups: CategoryGroup[] = [];

      if (input.strategy === 'tribal-v1' && input.tribalTypes.length > 0) {
        // One category per tribe — assign cards that match the tribe first
        for (const tribe of input.tribalTypes) {
          const tribeLower = tribe.toLowerCase();
          const tribeIds = new Set(
            selected
              .filter((c: any) => {
                const typeLow = (c.type ?? '').toLowerCase();
                const oracleLow = (c.oracleText ?? '').toLowerCase();
                return typeLow.includes(tribeLower) || oracleLow.includes(tribeLower);
              })
              .map((c: any) => c.scryfallId)
          );
          groups.push({ name: tribe, ids: tribeIds });
        }
        // Uncategorised non-staple cards fall into a general "Support" category
        const assignedIds = new Set(groups.flatMap((g) => [...g.ids]));
        const supportIds = new Set(
          selected
            .slice(0, selected.length - staplesNeeded)
            .filter((c: any) => !assignedIds.has(c.scryfallId))
            .map((c: any) => c.scryfallId)
        );
        if (supportIds.size > 0) groups.push({ name: 'Support', ids: supportIds });
      } else {
        // Non-tribal: all non-staple cards go into one strategy-named category
        const primaryIds = new Set(
          selected.slice(0, selected.length - staplesNeeded).map((c: any) => c.scryfallId)
        );
        groups.push({ name: strategyLabel, ids: primaryIds });
      }

      // Staples always get their own category (if any were added)
      if (staplesNeeded > 0) {
        const stapleIds = new Set(
          selected.slice(selected.length - staplesNeeded).map((c: any) => c.scryfallId)
        );
        groups.push({ name: 'Staples', ids: stapleIds });
      }

      // ── 5. Create cube record ─────────────────────────────────────────
      const slug = await uniqueSlug(input.name);
      const cube = await ctx.db.cube.create({
        data: {
          name: input.name,
          description: input.description,
          format: input.format,
          powerLevel: input.powerLevel,
          visibility: input.visibility,
          size: input.targetSize,
          slug,
          ownerId: ctx.session.user.id,
        },
      });

      // Invalidate user's cubes cache
      await cache.del(cacheKeys.userCubes(ctx.session.user.id));

      // ── 6. Create categories ──────────────────────────────────────────
      const createdCategories: { id: string; name: string; ids: Set<string> }[] = [];
      for (let i = 0; i < groups.length; i++) {
        const group = groups[i]!;
        if (group.ids.size === 0) continue;
        const cat = await ctx.db.category.create({
          data: { cubeId: cube.id, name: group.name, position: i },
        });
        createdCategories.push({ id: cat.id, name: group.name, ids: group.ids });
      }

      // ── 7. Bulk-insert cards ──────────────────────────────────────────
      if (selected.length > 0) {
        await ctx.db.cubeCard.createMany({
          data: selected.map((card: any, idx: number) => ({
            cubeId: cube.id,
            scryfallId: card.scryfallId,
            name: card.name,
            manaCost: card.manaCost ?? null,
            cmc: card.cmc,
            colors: card.colors,
            colorIdentity: card.colorIdentity,
            type: card.type,
            oracleText: card.oracleText ?? null,
            rarity: card.rarity,
            set: card.set,
            collectorNumber: card.collectorNumber,
            imageUrl: card.imageUrl ?? null,
            position: idx,
          })),
          skipDuplicates: true,
        });
      }

      // ── 8. Assign cards to categories ─────────────────────────────────
      if (createdCategories.length > 0) {
        // Re-fetch the inserted CubeCard IDs keyed by scryfallId
        const insertedCards = await ctx.db.cubeCard.findMany({
          where: { cubeId: cube.id },
          select: { id: true, scryfallId: true },
        });
        const idByScryfallId = new Map(insertedCards.map((c) => [c.scryfallId, c.id]));

        const joinRows: { cubeCardId: string; categoryId: string }[] = [];
        for (const cat of createdCategories) {
          for (const sid of cat.ids) {
            const cubeCardId = idByScryfallId.get(sid);
            if (cubeCardId) joinRows.push({ cubeCardId, categoryId: cat.id });
          }
        }
        if (joinRows.length > 0) {
          await ctx.db.cubeCardCategory.createMany({ data: joinRows, skipDuplicates: true });
        }
      }

      return { id: cube.id, slug: cube.slug, cardCount: selected.length };
    }),

  // ── Token procedures ───────────────────────────────────────────────────────

  /**
   * Get all tokens for a cube
   */
  getTokens: publicProcedure
    .input(z.object({ cubeId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      return ctx.db.cubeToken.findMany({
        where: { cubeId },
        orderBy: { addedAt: 'asc' },
      });
    }),

  /**
   * Add a token to a cube (owner only)
   */
  addToken: protectedProcedure
    .input(
      z.object({
        cubeId: z.string().min(1),
        scryfallId: z.string().uuid(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });

      if (!cube) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      }

      if (cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You do not have permission to edit this cube',
        });
      }

      const cardData = await scryfall.getCard(input.scryfallId);

      return ctx.db.cubeToken.upsert({
        where: { cubeId_scryfallId: { cubeId, scryfallId: input.scryfallId } },
        create: {
          cubeId,
          scryfallId: input.scryfallId,
          name: cardData.name,
          manaCost: cardData.manaCost ?? null,
          cmc: cardData.cmc,
          colors: cardData.colors || [],
          colorIdentity: cardData.colorIdentity || [],
          type: cardData.type ?? '',
          oracleText: cardData.oracleText ?? null,
          rarity: cardData.rarity,
          set: cardData.set,
          collectorNumber: cardData.collectorNumber ?? '',
          imageUrl: cardData.imageUrl ?? null,
        },
        update: {},
      });
    }),

  /**
   * Remove a token from a cube (owner only)
   */
  removeToken: protectedProcedure
    .input(
      z.object({
        cubeId: z.string().min(1),
        scryfallId: z.string().uuid(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });

      if (!cube) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      }

      if (cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You do not have permission to edit this cube',
        });
      }

      await ctx.db.cubeToken.deleteMany({
        where: { cubeId, scryfallId: input.scryfallId },
      });

      return { success: true };
    }),
  /**
   * Bulk add tokens to a cube. Looks up each card from CardCache; skips unknown ids.
   */
  bulkAddTokens: protectedProcedure
    .input(
      z.object({
        cubeId: z.string().min(1),
        scryfallIds: z.array(z.string().uuid()).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You do not have permission to edit this cube',
        });
      }

      const cached = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: input.scryfallIds } },
      });
      const byId = new Map(cached.map((c) => [c.scryfallId, c]));

      const rows = input.scryfallIds
        .filter((id) => byId.has(id))
        .map((scryfallId) => {
          const c = byId.get(scryfallId)!;
          return {
            cubeId,
            scryfallId,
            name: (c as any).name,
            manaCost: (c as any).manaCost ?? null,
            cmc: (c as any).cmc ?? 0,
            colors: (c as any).colors ?? [],
            colorIdentity: (c as any).colorIdentity ?? [],
            type: (c as any).type ?? '',
            oracleText: (c as any).oracleText ?? null,
            rarity: (c as any).rarity ?? '',
            set: (c as any).set ?? '',
            collectorNumber: (c as any).collectorNumber ?? '',
            imageUrl: (c as any).imageUrl ?? null,
          };
        });

      await ctx.db.cubeToken.createMany({ data: rows, skipDuplicates: true });
      return { count: rows.length };
    }),

  /**
   * Derive token names from oracle text of every mainboard card, then look up
   * matching token cards in CardCache by name.  Returns suggestions without
   * persisting anything — the owner can then call syncDerivedTokens to apply.
   */
  deriveTokens: protectedProcedure
    .input(z.object({ cubeId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);

      const [cube, cards, existingTokens] = await Promise.all([
        ctx.db.cube.findUnique({ where: { id: cubeId }, select: { ownerId: true } }),
        ctx.db.cubeCard.findMany({
          where: { cubeId },
          select: { scryfallId: true, name: true, oracleText: true },
        }),
        ctx.db.cubeToken.findMany({ where: { cubeId }, select: { scryfallId: true, name: true } }),
      ]);

      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      const { uniqueTokenNames, perCard } = deriveTokenNamesFromCube(cards);
      const existingNames = new Set(existingTokens.map((t: any) => t.name.toLowerCase()));

      // Resolve token names → CardCache rows (token type only, one match per name)
      const resolved: Array<{
        name: string;
        scryfallId: string;
        imageUrl: string | null;
        type: string;
        colors: string[];
        alreadyAdded: boolean;
      }> = [];

      for (const tokenName of uniqueTokenNames) {
        // CardCache does not have a dedicated isToken flag; filter on type field
        const matches = await ctx.db.cardCache.findMany({
          where: {
            name: { equals: tokenName, mode: 'insensitive' },
            type: { contains: 'Token' },
          },
          orderBy: { set: 'asc' },
          take: 1,
          select: { scryfallId: true, name: true, imageUrl: true, type: true, colors: true },
        });
        if (matches.length > 0) {
          const m = matches[0];
          resolved.push({
            name: m.name,
            scryfallId: m.scryfallId,
            imageUrl: m.imageUrl,
            type: m.type,
            colors: m.colors,
            alreadyAdded: existingNames.has(m.name.toLowerCase()),
          });
        } else {
          // No CardCache entry found — return a name-only stub so the UI can show
          // a manual search prompt
          resolved.push({
            name: tokenName,
            scryfallId: '',
            imageUrl: null,
            type: 'Token',
            colors: [],
            alreadyAdded: existingNames.has(tokenName.toLowerCase()),
          });
        }
      }

      return {
        derived: resolved,
        perCard,
        totalNew: resolved.filter((r) => !r.alreadyAdded && r.scryfallId).length,
      };
    }),

  /**
   * Sync derived tokens: add all auto-derived tokens that are not already in
   * the cube's token list and that have a resolved scryfallId.
   * Skips any name stubs that have no match in CardCache.
   */
  syncDerivedTokens: protectedProcedure
    .input(
      z.object({
        cubeId: z.string().min(1),
        /** Explicit list of scryfallIds to add (filtered from deriveTokens result). */
        scryfallIds: z.array(z.string().uuid()).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      const cached = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: input.scryfallIds } },
      });

      const rows = cached.map((c: any) => ({
        cubeId,
        scryfallId: c.scryfallId,
        name: c.name,
        manaCost: c.manaCost ?? null,
        cmc: c.cmc ?? 0,
        colors: c.colors ?? [],
        colorIdentity: c.colorIdentity ?? [],
        type: c.type ?? '',
        oracleText: c.oracleText ?? null,
        rarity: c.rarity ?? 'common',
        set: c.set ?? '',
        collectorNumber: c.collectorNumber ?? '',
        imageUrl: c.imageUrl ?? null,
      }));

      await ctx.db.cubeToken.createMany({ data: rows, skipDuplicates: true });
      return { added: rows.length };
    }),

  // ── Bulk card operations ───────────────────────────────────────────────────

  /**
   * Bulk remove cards from the mainboard (soft-remove: keeps draft history).
   */
  bulkRemoveCards: protectedProcedure
    .input(z.object({ cubeId: z.string().min(1), cardIds: z.array(z.string().cuid()).min(1) }))
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      // Fetch card data for changelog BEFORE deleting
      const removedCards = await ctx.db.cubeCard.findMany({
        where: { id: { in: input.cardIds }, cubeId },
        select: { scryfallId: true, name: true, imageUrl: true },
      });

      // Mark draft snapshots as removed
      await ctx.db.draftPackCard.updateMany({
        where: { cubeCardId: { in: input.cardIds } },
        data: { removedFromCube: true },
      });
      const result = await ctx.db.cubeCard.deleteMany({
        where: { id: { in: input.cardIds }, cubeId },
      });

      await cache.del(cacheKeys.cubeCards(cubeId));
      await cache.del(cacheKeys.cube(cubeId));

      // Auto-changelog: record each cut
      if (removedCards.length > 0) {
        await appendAutoChangelog(
          ctx.db,
          cubeId,
          ctx.session.user.id,
          removedCards.map((c) => ({
            changeType: 'cut' as const,
            scryfallId: c.scryfallId,
            cardName: c.name,
            imageUrl: c.imageUrl,
          }))
        );
      }

      return { count: result.count };
    }),

  /**
   * Bulk move cards from mainboard → maybeboard.
   */
  bulkMoveToMaybeboard: protectedProcedure
    .input(z.object({ cubeId: z.string().min(1), cardIds: z.array(z.string().cuid()).min(1) }))
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      const cards = await ctx.db.cubeCard.findMany({
        where: { id: { in: input.cardIds }, cubeId },
      });

      // Upsert each into maybeboard then delete from mainboard
      await ctx.db.$transaction([
        ctx.db.maybeboardCard.createMany({
          data: cards.map((c) => ({
            cubeId,
            scryfallId: c.scryfallId,
            name: c.name,
            manaCost: c.manaCost,
            cmc: c.cmc,
            colors: c.colors,
            colorIdentity: c.colorIdentity,
            type: c.type,
            rarity: c.rarity,
            set: c.set,
            collectorNumber: c.collectorNumber,
            imageUrl: c.imageUrl,
            priority: 0,
          })),
          skipDuplicates: true,
        }),
        ctx.db.cubeCard.deleteMany({ where: { id: { in: input.cardIds }, cubeId } }),
      ]);

      await cache.del(cacheKeys.cubeCards(cubeId));
      await cache.del(cacheKeys.cube(cubeId));

      // Auto-changelog: each card moving to maybeboard is a cut from mainboard
      if (cards.length > 0) {
        await appendAutoChangelog(
          ctx.db,
          cubeId,
          ctx.session.user.id,
          cards.map((c) => ({
            changeType: 'cut' as const,
            scryfallId: c.scryfallId,
            cardName: c.name,
            imageUrl: c.imageUrl,
          }))
        );
      }

      return { count: cards.length };
    }),

  /**
   * Bulk move cards from maybeboard → mainboard.
   */
  bulkMoveToMainboard: protectedProcedure
    .input(z.object({ cubeId: z.string().min(1), scryfallIds: z.array(z.string().uuid()).min(1) }))
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      const cards = await ctx.db.maybeboardCard.findMany({
        where: { cubeId, scryfallId: { in: input.scryfallIds } },
      });

      await ctx.db.$transaction([
        ctx.db.cubeCard.createMany({
          data: cards.map((c) => ({
            cubeId,
            scryfallId: c.scryfallId,
            name: c.name,
            manaCost: c.manaCost,
            cmc: c.cmc,
            colors: c.colors,
            colorIdentity: c.colorIdentity,
            type: c.type,
            rarity: c.rarity,
            set: c.set,
            collectorNumber: c.collectorNumber,
            imageUrl: c.imageUrl,
            position: 0,
          })),
          skipDuplicates: true,
        }),
        ctx.db.maybeboardCard.deleteMany({
          where: { cubeId, scryfallId: { in: input.scryfallIds } },
        }),
      ]);

      await cache.del(cacheKeys.cubeCards(cubeId));
      await cache.del(cacheKeys.cube(cubeId));

      // Auto-changelog: each card promoted from maybeboard is an add
      if (cards.length > 0) {
        await appendAutoChangelog(
          ctx.db,
          cubeId,
          ctx.session.user.id,
          cards.map((c) => ({
            changeType: 'add' as const,
            scryfallId: c.scryfallId,
            cardName: c.name,
            imageUrl: c.imageUrl,
          }))
        );
      }

      return { count: cards.length };
    }),

  /**
   * Bulk remove cards from the maybeboard.
   */
  bulkRemoveFromMaybeboard: protectedProcedure
    .input(z.object({ cubeId: z.string().min(1), scryfallIds: z.array(z.string().uuid()).min(1) }))
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      const result = await ctx.db.maybeboardCard.deleteMany({
        where: { cubeId, scryfallId: { in: input.scryfallIds } },
      });
      return { count: result.count };
    }),

  /**
   * Bulk swap all selected mainboard cards to a specific set printing.
   * Uses CardCache to find the same card by name in the target set.
   */
  bulkSwapVersion: protectedProcedure
    .input(
      z.object({
        cubeId: z.string().min(1),
        cardIds: z.array(z.string().cuid()).min(1),
        targetSet: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      const cards = await ctx.db.cubeCard.findMany({
        where: { id: { in: input.cardIds }, cubeId },
      });

      let swapped = 0;
      for (const card of cards) {
        // Look for a printing of this card in the target set
        const newPrinting = await ctx.db.cardCache.findFirst({
          where: { name: card.name, set: input.targetSet.toLowerCase() },
          select: { scryfallId: true, imageUrl: true, set: true, collectorNumber: true },
        });
        if (!newPrinting) continue;

        await ctx.db.cubeCard.update({
          where: { id: card.id },
          data: {
            scryfallId: newPrinting.scryfallId,
            imageUrl: newPrinting.imageUrl,
            set: newPrinting.set,
            collectorNumber: newPrinting.collectorNumber,
          },
        });
        swapped++;
      }

      await cache.del(cacheKeys.cubeCards(cubeId));

      // Auto-changelog: record printing changes for the cards that were actually swapped.
      // Re-fetch from DB to get the updated scryfallId/imageUrl values.
      if (swapped > 0) {
        const updatedCards = await ctx.db.cubeCard.findMany({
          where: { id: { in: input.cardIds }, cubeId },
          select: { scryfallId: true, name: true, imageUrl: true },
        });
        await appendAutoChangelog(
          ctx.db,
          cubeId,
          ctx.session.user.id,
          updatedCards.map((c) => ({
            changeType: 'printing_change' as const,
            scryfallId: c.scryfallId,
            cardName: c.name,
            imageUrl: c.imageUrl,
          }))
        );
      }

      return { swapped, total: cards.length };
    }),

  // ── Replacement Recommender ──────────────────────────────────────────────

  /**
   * List available replacement strategies (no auth required).
   */
  listReplacementStrategies: publicProcedure.query(() =>
    listReplacementStrategies().map(({ fn: _fn, ...rest }) => rest)
  ),

  /**
   * Get replacement suggestions for a single card in a cube.
   *
   * The strategy drives scoring; the candidate pool is pre-filtered from
   * CardCache by:
   *   - Same broad card type (creature / non-creature) — unless strategy is
   *     recolor or synergy where type cross-pollination is valuable
   *   - Not already in the cube (and not the target card itself)
   *
   * No aggregation work is done at runtime beyond a single CardCache query
   * (typically satisfied by the DB in < 50 ms).
   */
  getReplacements: publicProcedure
    .input(
      z.object({
        cubeId: z.string().default(''),
        scryfallId: z.string().uuid(),
        strategy: z.string().default('upgrade-v1'),
        limit: z.number().int().min(1).max(24).default(12),
      })
    )
    .query(async ({ ctx, input }) => {
      // cubeId is optional — empty string means "no cube context"
      let cubeCardIds = new Set<string>();
      let resolvedCubeId: string | null = null;

      if (input.cubeId) {
        resolvedCubeId = await resolveCubeId(ctx.db, input.cubeId);
        const cubeCardRows = await ctx.db.cubeCard.findMany({
          where: { cubeId: resolvedCubeId },
          select: { scryfallId: true },
        });
        cubeCardIds = new Set(cubeCardRows.map((r: any) => r.scryfallId));
      }

      // Load the target card from CardCache
      const targetRow = await ctx.db.cardCache.findUnique({
        where: { scryfallId: input.scryfallId },
        select: {
          scryfallId: true,
          name: true,
          manaCost: true,
          cmc: true,
          colors: true,
          colorIdentity: true,
          type: true,
          oracleText: true,
          rarity: true,
          set: true,
          imageUrl: true,
          previewImageUrl: true,
          prices: true,
        },
      });
      if (!targetRow)
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Card not found in card cache' });

      const target = targetRow as any;

      // Build a candidate pool: CardCache cards NOT already in the cube.
      // Pre-filter by a loose type-class match (land/creature/non-creature)
      // so strategy functions see only plausible candidates.
      const isLand = target.type.toLowerCase().includes('land');
      const isCreature = target.type.toLowerCase().includes('creature');
      const typeFilter: any = isLand
        ? { type: { contains: 'Land', mode: 'insensitive' } }
        : isCreature
          ? { type: { contains: 'Creature', mode: 'insensitive' } }
          : {
              NOT: [
                { type: { contains: 'Land', mode: 'insensitive' } },
                { type: { contains: 'Token', mode: 'insensitive' } },
              ],
            };

      // For synergy and recolor strategies the type filter is relaxed to
      // allow cross-type suggestions.
      const relaxType = input.strategy === 'synergy-v1' || input.strategy === 'recolor-v1';

      const candidateRows = await ctx.db.cardCache.findMany({
        where: {
          scryfallId: { notIn: [...cubeCardIds] },
          ...(relaxType ? {} : typeFilter),
          // Exclude tokens and art cards
          NOT: [
            { type: { contains: 'Token', mode: 'insensitive' } },
            { type: { contains: 'Art Series', mode: 'insensitive' } },
          ],
        },
        select: {
          scryfallId: true,
          name: true,
          manaCost: true,
          cmc: true,
          colors: true,
          colorIdentity: true,
          type: true,
          oracleText: true,
          rarity: true,
          set: true,
          imageUrl: true,
          previewImageUrl: true,
          prices: true,
        },
        // Take a generous pool for the strategy to rank from
        take: 2000,
      });

      // Load cube card details for synergy strategy context
      const cubeDetailRows = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: [...cubeCardIds] } },
        select: {
          scryfallId: true,
          name: true,
          manaCost: true,
          cmc: true,
          colors: true,
          colorIdentity: true,
          type: true,
          oracleText: true,
          rarity: true,
          set: true,
          imageUrl: true,
          previewImageUrl: true,
          prices: true,
        },
      });

      const strategyFn = resolveReplacementStrategy(input.strategy);
      const results = strategyFn(
        {
          target,
          cubeCards: cubeDetailRows as any[],
          candidates: candidateRows as any[],
        },
        input.limit
      );

      return {
        target,
        replacements: results,
        strategy: input.strategy,
        totalCandidates: candidateRows.length,
      };
    }),

  /**
   * Build a short replacement plan for a whole cube without requiring the
   * caller to identify source cards first. This is additive to the existing
   * single-card query: it runs the same registered strategy for likely source
   * cards, then ranks the complete source -> replacement changes by impact.
   */
  getDeckReplacements: publicProcedure
    .input(
      z
        .object({
          cubeId: z.string().min(1).optional(),
          deckId: z.string().cuid().optional(),
          strategy: z.string().default('upgrade-v1'),
          changeCount: z.number().int().min(1).max(12).default(5),
        })
        .refine((value) => Boolean(value.cubeId) !== Boolean(value.deckId), {
          message: 'Pass exactly one cubeId or deckId',
        })
    )
    .query(async ({ ctx, input }) => {
      let sourceEntries: Array<{ id: string; scryfallId: string }>;
      if (input.cubeId) {
        const resolvedCubeId = await resolveCubeId(ctx.db, input.cubeId);
        sourceEntries = await ctx.db.cubeCard.findMany({
          where: { cubeId: resolvedCubeId },
          select: { id: true, scryfallId: true },
        });
      } else {
        const deck = await ctx.db.savedDeck.findUnique({
          where: { id: input.deckId! },
          select: { mainboard: true },
        });
        if (!deck) throw new TRPCError({ code: 'NOT_FOUND', message: 'Deck not found' });
        const seen = new Set<string>();
        sourceEntries = ((deck.mainboard as any[]) ?? [])
          .filter((entry: any) => {
            if (!entry.scryfallId || seen.has(entry.scryfallId)) return false;
            seen.add(entry.scryfallId);
            return true;
          })
          .map((entry: any) => ({
            id: `${input.deckId}:${entry.scryfallId}`,
            scryfallId: entry.scryfallId,
          }));
      }

      const cubeCardIds = new Set(sourceEntries.map((entry) => entry.scryfallId));
      const cubeCardIdByScryfall = new Map(
        sourceEntries.map((entry) => [entry.scryfallId, entry.id] as const)
      );

      const cardSelect = {
        scryfallId: true,
        name: true,
        manaCost: true,
        cmc: true,
        colors: true,
        colorIdentity: true,
        type: true,
        oracleText: true,
        rarity: true,
        set: true,
        imageUrl: true,
        previewImageUrl: true,
        prices: true,
      } as const;

      const [cubeCards, candidateRows] = await Promise.all([
        ctx.db.cardCache.findMany({
          where: { scryfallId: { in: [...cubeCardIds] } },
          select: cardSelect,
        }),
        ctx.db.cardCache.findMany({
          where: {
            scryfallId: { notIn: [...cubeCardIds] },
            NOT: [
              { type: { contains: 'Token', mode: 'insensitive' } },
              { type: { contains: 'Art Series', mode: 'insensitive' } },
            ],
          },
          select: cardSelect,
          orderBy: { updatedAt: 'desc' },
          take: input.strategy === 'synergy-v1' ? 1200 : 3000,
        }),
      ]);

      const price = (card: any): number => {
        const value = Number.parseFloat(card.prices?.usd ?? '');
        return Number.isFinite(value) ? value : 0;
      };
      const rarity = (card: any): number =>
        ({ common: 1, uncommon: 2, rare: 3, special: 3, bonus: 3, mythic: 4 })[
          String(card.rarity).toLowerCase() as
            | 'common'
            | 'uncommon'
            | 'rare'
            | 'special'
            | 'bonus'
            | 'mythic'
        ] ?? 1;

      const broadRole = (card: any): string => {
        const type = String(card.type).toLowerCase();
        return (
          [
            'land',
            'planeswalker',
            'creature',
            'instant',
            'sorcery',
            'enchantment',
            'artifact',
            'battle',
          ].find((role) => type.includes(role)) ?? type.split(/\s|—/)[0] ?? ''
        );
      };

      // Expensive cards are the best budget sources; low-rarity, text-light
      // cards are the most likely upgrade sources. The other strategies use
      // cube order because their per-change impact score makes the decision.
      const sourceCards = [...cubeCards]
        .filter((card: any) => !String(card.type).toLowerCase().includes('basic land'))
        .sort((a: any, b: any) => {
          if (input.strategy.startsWith('budget-')) return price(b) - price(a);
          if (input.strategy === 'upgrade-v1') {
            return (
              rarity(a) - rarity(b) || (a.oracleText?.length ?? 0) - (b.oracleText?.length ?? 0)
            );
          }
          return 0;
        })
        .slice(
          0,
          input.strategy === 'synergy-v1'
            ? Math.max(12, input.changeCount * 3)
            : Math.max(24, input.changeCount * 6)
        );

      const strategyFn = resolveReplacementStrategy(input.strategy);
      const proposals = sourceCards.flatMap((source: any) => {
        const relaxType = input.strategy === 'synergy-v1' || input.strategy === 'recolor-v1';
        const sourceRole = broadRole(source);
        const sourceColors = new Set(source.colorIdentity);
        const deckNames = new Set(cubeCards.map((card: any) => card.name.toLowerCase()));
        const candidates = relaxType
          ? candidateRows
          : candidateRows.filter((candidate: any) => {
              if (broadRole(candidate) !== sourceRole) return false;
              if (candidate.colorIdentity.some((color: string) => !sourceColors.has(color))) {
                return false;
              }
              if (
                input.strategy === 'upgrade-v1' &&
                (candidate.name.toLowerCase() === source.name.toLowerCase() ||
                  deckNames.has(candidate.name.toLowerCase()))
              ) {
                return false;
              }
              return true;
            });

        const replacements = strategyFn(
          {
            target: source as any,
            cubeCards: cubeCards as any[],
            candidates: candidates as any[],
          },
          8
        );

        return replacements.map((replacement) => {
          const scored = automaticReplacementPriority(
            input.strategy,
            source as any,
            replacement,
            cubeCards as any[]
          );
          return {
            source: source as any,
            replacement,
            sourceCubeCardId: cubeCardIdByScryfall.get(source.scryfallId)!,
            priority: scored.priority,
            reason: scored.reason,
          };
        });
      });

      const changes = selectAutomaticReplacements(proposals, input.changeCount);
      return {
        strategy: input.strategy,
        requestedChanges: input.changeCount,
        changes,
        deckCardCount: cubeCards.length,
        totalCandidates: candidateRows.length,
      };
    }),
  /**
   * Apply a replacement: swap the old cube card for a new one in a single
   * atomic operation (remove old, add new).  Owner-only.
   *
   * The replacement card must be in the CardCache; if not it falls back to
   * a live Scryfall fetch so it always succeeds for freshly-searched cards.
   */
  applyReplacement: protectedProcedure
    .input(
      z.object({
        cubeId: z.string().min(1),
        /** CubeCard.id of the card being replaced */
        cubeCardId: z.string().cuid(),
        /** Scryfall id of the replacement card */
        newScryfallId: z.string().uuid(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Only the cube owner can apply replacements',
        });
      }

      // Verify the card to remove belongs to this cube; also capture name/image for changelog
      const oldCard = await ctx.db.cubeCard.findUnique({
        where: { id: input.cubeCardId },
        select: {
          cubeId: true,
          scryfallId: true,
          name: true,
          imageUrl: true,
          categories: { select: { categoryId: true } },
        },
      });
      if (!oldCard || oldCard.cubeId !== cubeId) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Card not found in this cube' });
      }

      // Resolve new card data
      const cached = await ctx.db.cardCache.findUnique({
        where: { scryfallId: input.newScryfallId },
      });
      const newCard = cached ?? (await scryfall.getCard(input.newScryfallId));
      if (!newCard)
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Replacement card not found' });

      // Atomically: mark old draft snapshots, delete old, create new
      await ctx.db.$transaction(async (tx) => {
        await tx.draftPackCard.updateMany({
          where: { cubeCardId: input.cubeCardId },
          data: { removedFromCube: true },
        });
        await tx.cubeCard.delete({ where: { id: input.cubeCardId } });
        await tx.cubeCard.create({
          data: {
            cubeId,
            scryfallId: (newCard as any).scryfallId ?? input.newScryfallId,
            name: (newCard as any).name,
            manaCost: (newCard as any).manaCost ?? (newCard as any).mana_cost ?? null,
            cmc: (newCard as any).cmc ?? 0,
            colors: (newCard as any).colors ?? [],
            colorIdentity: (newCard as any).colorIdentity ?? (newCard as any).color_identity ?? [],
            type: (newCard as any).type ?? (newCard as any).type_line ?? '',
            oracleText: (newCard as any).oracleText ?? (newCard as any).oracle_text ?? null,
            rarity: (newCard as any).rarity ?? '',
            set: (newCard as any).set ?? '',
            collectorNumber:
              (newCard as any).collectorNumber ?? (newCard as any).collector_number ?? '',
            imageUrl: (newCard as any).imageUrl ?? (newCard as any).image_uris?.normal ?? null,
            power: (newCard as any).power ?? null,
            toughness: (newCard as any).toughness ?? null,
            // Carry over the old card's categories
            categories:
              oldCard.categories.length > 0
                ? { create: oldCard.categories.map((c) => ({ categoryId: c.categoryId })) }
                : undefined,
          },
        });
      });

      await cache.del(cacheKeys.cubeCards(cubeId));
      await cache.del(cacheKeys.cube(cubeId));

      // Auto-changelog: record the swap (cut old, add new); oldCard captured before transaction
      await appendAutoChangelog(ctx.db, cubeId, ctx.session.user.id, [
        {
          changeType: 'cut' as const,
          scryfallId: oldCard.scryfallId,
          cardName: oldCard.name,
          imageUrl: oldCard.imageUrl,
        },
        {
          changeType: 'add' as const,
          scryfallId: (newCard as any).scryfallId ?? input.newScryfallId,
          cardName: (newCard as any).name,
          imageUrl: (newCard as any).imageUrl ?? (newCard as any).image_uris?.normal ?? null,
        },
      ]);

      return { success: true };
    }),

  /**
   * Suggest a replacement: any authenticated user can add a card to the cube
   * owner's maybeboard with a reason note.  The caller need NOT own the cube.
   */
  suggestReplacement: protectedProcedure
    .input(
      z.object({
        cubeId: z.string().min(1),
        scryfallId: z.string().uuid(),
        /** Optional human-readable note attached to the maybeboard entry */
        reason: z.string().max(500).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true, visibility: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.visibility === 'PRIVATE' && cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'This cube is private' });
      }

      // Resolve card data
      const cached = await ctx.db.cardCache.findUnique({
        where: { scryfallId: input.scryfallId },
      });
      const cardData = cached ?? (await scryfall.getCard(input.scryfallId));
      if (!cardData) throw new TRPCError({ code: 'NOT_FOUND', message: 'Card not found' });

      // Upsert into maybeboard — if already present, just update the reason
      await ctx.db.maybeboardCard.upsert({
        where: { cubeId_scryfallId: { cubeId, scryfallId: input.scryfallId } },
        create: {
          cubeId,
          scryfallId: input.scryfallId,
          name: (cardData as any).name,
          manaCost: (cardData as any).manaCost ?? (cardData as any).mana_cost ?? null,
          cmc: (cardData as any).cmc ?? 0,
          colors: (cardData as any).colors ?? [],
          colorIdentity: (cardData as any).colorIdentity ?? (cardData as any).color_identity ?? [],
          type: (cardData as any).type ?? (cardData as any).type_line ?? '',
          oracleText: (cardData as any).oracleText ?? (cardData as any).oracle_text ?? null,
          rarity: (cardData as any).rarity ?? '',
          set: (cardData as any).set ?? '',
          collectorNumber:
            (cardData as any).collectorNumber ?? (cardData as any).collector_number ?? '',
          imageUrl: (cardData as any).imageUrl ?? (cardData as any).image_uris?.normal ?? null,
          reason: input.reason ?? null,
          priority: 0,
        },
        update: {
          reason: input.reason ?? null,
        },
      });

      return { success: true };
    }),

  /**
   * Find cubes most similar to a given cube, grouped into four buckets:
   *   similar    — highest Jaccard card-set overlap
   *   budget     — same format, lower average card price
   *   power      — same format, different power level
   *   size       — same format + power level, noticeably different size
   */
  getSimilar: publicProcedure
    .input(z.object({ cubeId: z.string() }))
    .query(async ({ ctx, input }) => {
      const db = ctx.db;

      // ── 1. Resolve source cube ─────────────────────────────────────────────
      const sourceCube = await db.cube.findUnique({
        where: { id: input.cubeId },
        select: { id: true, format: true, powerLevel: true, size: true },
      });
      if (!sourceCube) return { similar: [], budget: [], power: [], size: [] };

      // ── 2. Fetch source scryfallIds ────────────────────────────────────────
      const sourceCards = await db.cubeCard.findMany({
        where: { cubeId: input.cubeId },
        select: { scryfallId: true },
      });
      const sourceIds = sourceCards.map((c: any) => c.scryfallId).filter(Boolean);
      if (sourceIds.length === 0) return { similar: [], budget: [], power: [], size: [] };
      const sizeA = sourceIds.length;

      // ── 3. Find overlapping cubes via raw SQL ──────────────────────────────
      const overlapRows = await db.$queryRaw<{ cubeId: string; overlap: bigint }[]>`
        SELECT cc."cubeId", COUNT(*) AS overlap
        FROM "CubeCard" cc
        INNER JOIN "Cube" c ON c.id = cc."cubeId"
        WHERE cc."scryfallId" = ANY(${sourceIds}::text[])
          AND cc."cubeId" != ${input.cubeId}
          AND c.visibility = 'PUBLIC'
          AND c."moderationHidden" = false
        GROUP BY cc."cubeId"
        ORDER BY overlap DESC
        LIMIT 60
      `;

      if (overlapRows.length === 0) return { similar: [], budget: [], power: [], size: [] };

      // ── 4. Fetch metadata for candidate cubes ─────────────────────────────
      const candidateIds = overlapRows.map((r) => r.cubeId);
      const candidateCubes = await db.cube.findMany({
        where: { id: { in: candidateIds } },
        select: {
          id: true,
          name: true,
          slug: true,
          format: true,
          powerLevel: true,
          size: true,
          budgetLimit: true,
          owner: { select: { id: true, name: true, image: true } },
          _count: { select: { cards: true } },
        },
      });

      // index by id
      const cubeById = new Map(candidateCubes.map((c: any) => [c.id, c]));

      // ── 5. Compute Jaccard for each candidate ──────────────────────────────
      type ScoredCube = {
        id: string;
        name: string;
        slug: string | null;
        format: string | null;
        powerLevel: string | null;
        size: number | null;
        ownerName: string | null;
        ownerImage: string | null;
        cardCount: number;
        overlapCount: number;
        jaccard: number;
      };

      const scored: ScoredCube[] = overlapRows
        .map((row) => {
          const cube = cubeById.get(row.cubeId);
          if (!cube) return null;
          const sizeB = (cube as any)._count.cards as number;
          const overlap = Number(row.overlap);
          const jaccard = overlap / (sizeA + sizeB - overlap);
          return {
            id: cube.id,
            name: cube.name,
            slug: cube.slug,
            format: cube.format,
            powerLevel: cube.powerLevel,
            size: cube.size,
            ownerName: (cube as any).owner?.name ?? null,
            ownerImage: (cube as any).owner?.image ?? null,
            cardCount: sizeB,
            overlapCount: overlap,
            jaccard,
          } satisfies ScoredCube;
        })
        .filter(Boolean) as ScoredCube[];

      // ── 6. Bucket into four groups ─────────────────────────────────────────
      const sameFormat = (c: ScoredCube) => c.format === sourceCube.format;
      const samePower = (c: ScoredCube) => c.powerLevel === sourceCube.powerLevel;

      // similar: top-5 by Jaccard (any format)
      const similar = [...scored].sort((a, b) => b.jaccard - a.jaccard).slice(0, 5);

      // power variants: same format, different power level — top-4 by Jaccard
      const power = scored
        .filter((c) => sameFormat(c) && !samePower(c))
        .sort((a, b) => b.jaccard - a.jaccard)
        .slice(0, 4);

      // size variants: same format + power level, size differs by >20% — top-4 by Jaccard
      const size = scored
        .filter((c) => {
          if (!sameFormat(c) || !samePower(c)) return false;
          if (!sourceCube.size || !c.size) return false;
          const ratio = c.size / sourceCube.size;
          return ratio < 0.8 || ratio > 1.2;
        })
        .sort((a, b) => b.jaccard - a.jaccard)
        .slice(0, 4);

      // budget variants: same format, no budgetLimit or lower budgetLimit — top-4 by Jaccard
      const budget = scored
        .filter((c) => {
          if (!sameFormat(c)) return false;
          // treat null budgetLimit as "more budget-friendly" than a cube with a high limit
          return true;
        })
        .sort((a, b) => b.jaccard - a.jaccard)
        .slice(0, 4);

      return { similar, budget, power, size };
    }),
});

// ── Cube custom list procedures ────────────────────────────────────────────────

export const cubeListsRouter = createTRPCRouter({
  /**
   * Get all lists for a cube (owner sees all; guests only see PUBLIC)
   */
  getLists: publicProcedure
    .input(z.object({ cubeId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const userId = ctx.session?.user?.id;

      // Determine owner to decide visibility filter
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { ownerId: true },
      });
      const isOwner = cube?.ownerId === userId;

      return ctx.db.cubeList.findMany({
        where: {
          cubeId,
          ...(isOwner ? {} : { visibility: 'PUBLIC' }),
        },
        include: { _count: { select: { cards: true } } },
        orderBy: { position: 'asc' },
      });
    }),

  /**
   * Get cards for a specific list
   */
  getListCards: publicProcedure
    .input(z.object({ listId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const list = await ctx.db.cubeList.findUnique({
        where: { id: input.listId },
        select: { visibility: true, cube: { select: { ownerId: true } } },
      });
      if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });

      const userId = ctx.session?.user?.id;
      const isOwner = list.cube.ownerId === userId;
      if (list.visibility === 'PRIVATE' && !isOwner) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'This list is private' });
      }

      return ctx.db.cubeListCard.findMany({
        where: { listId: input.listId },
        orderBy: { position: 'asc' },
      });
    }),

  /**
   * Create a new custom list (owner only)
   */
  createList: protectedProcedure.input(createCubeListSchema).mutation(async ({ ctx, input }) => {
    const cubeId = await resolveCubeId(ctx.db, input.cubeId);
    const cube = await ctx.db.cube.findUnique({
      where: { id: cubeId },
      select: { ownerId: true },
    });
    if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
    if (cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the cube owner can create lists' });
    }

    const count = await ctx.db.cubeList.count({ where: { cubeId } });
    return ctx.db.cubeList.create({
      data: {
        cubeId,
        name: input.name,
        description: input.description,
        visibility: input.visibility,
        position: count,
      },
      include: { _count: { select: { cards: true } } },
    });
  }),

  /**
   * Update a list's name / description / visibility (owner only)
   */
  updateList: protectedProcedure.input(updateCubeListSchema).mutation(async ({ ctx, input }) => {
    const list = await ctx.db.cubeList.findUnique({
      where: { id: input.id },
      select: { cube: { select: { ownerId: true } } },
    });
    if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
    if (list.cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the cube owner can edit lists' });
    }

    const { id, ...data } = input;
    return ctx.db.cubeList.update({
      where: { id },
      data,
      include: { _count: { select: { cards: true } } },
    });
  }),

  /**
   * Delete a custom list (owner only)
   */
  deleteList: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const list = await ctx.db.cubeList.findUnique({
        where: { id: input.id },
        select: { cube: { select: { ownerId: true } } },
      });
      if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
      if (list.cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the cube owner can delete lists' });
      }

      await ctx.db.cubeList.delete({ where: { id: input.id } });
      return { success: true };
    }),

  /**
   * Add a card to a custom list (owner only).
   * Fetches card data from the cube's mainboard, maybeboard, tokens, or Scryfall cache.
   */
  addCardToList: protectedProcedure.input(addCardToListSchema).mutation(async ({ ctx, input }) => {
    const list = await ctx.db.cubeList.findUnique({
      where: { id: input.listId },
      select: { cubeId: true, cube: { select: { ownerId: true } } },
    });
    if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
    if (list.cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Only the cube owner can add cards to lists',
      });
    }

    // Resolve card data from cache or live Scryfall
    const cached = await ctx.db.cardCache.findUnique({
      where: { scryfallId: input.scryfallId },
    });
    const cardData = cached ?? (await scryfall.getCard(input.scryfallId));

    const count = await ctx.db.cubeListCard.count({ where: { listId: input.listId } });

    return ctx.db.cubeListCard.upsert({
      where: { listId_scryfallId: { listId: input.listId, scryfallId: input.scryfallId } },
      create: {
        listId: input.listId,
        cubeId: list.cubeId,
        scryfallId: input.scryfallId,
        name: cardData.name,
        manaCost: (cardData as any).manaCost ?? (cardData as any).mana_cost ?? null,
        cmc: (cardData as any).cmc ?? 0,
        colors: (cardData as any).colors ?? [],
        colorIdentity: (cardData as any).colorIdentity ?? (cardData as any).color_identity ?? [],
        type: (cardData as any).type ?? (cardData as any).type_line ?? '',
        oracleText: (cardData as any).oracleText ?? (cardData as any).oracle_text ?? null,
        rarity: (cardData as any).rarity ?? '',
        set: (cardData as any).set ?? '',
        collectorNumber:
          (cardData as any).collectorNumber ?? (cardData as any).collector_number ?? '',
        imageUrl: (cardData as any).imageUrl ?? (cardData as any).image_uris?.normal ?? null,
        notes: input.notes ?? null,
        position: count,
      },
      update: { notes: input.notes ?? null },
    });
  }),

  /**
   * Remove a card from a custom list (owner only)
   */
  removeCardFromList: protectedProcedure
    .input(removeCardFromListSchema)
    .mutation(async ({ ctx, input }) => {
      const list = await ctx.db.cubeList.findUnique({
        where: { id: input.listId },
        select: { cube: { select: { ownerId: true } } },
      });
      if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
      if (list.cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Only the cube owner can remove cards from lists',
        });
      }

      await ctx.db.cubeListCard.deleteMany({
        where: { listId: input.listId, scryfallId: input.scryfallId },
      });
      return { success: true };
    }),

  /**
   * Bulk add multiple cards to a custom list (owner only).
   * scryfallIds must already exist in CardCache.
   */
  bulkAddCardsToList: protectedProcedure
    .input(
      z.object({
        listId: z.string().cuid(),
        cubeId: z.string().min(1),
        scryfallIds: z.array(z.string().uuid()).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const list = await ctx.db.cubeList.findUnique({
        where: { id: input.listId },
        select: { cubeId: true, cube: { select: { ownerId: true } } },
      });
      if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
      if (list.cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Only the cube owner can add cards to lists',
        });
      }

      const count = await ctx.db.cubeListCard.count({ where: { listId: input.listId } });

      // Look up card data from CardCache (already populated for cube cards)
      const cached = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: input.scryfallIds } },
      });
      const byId = new Map(cached.map((c) => [c.scryfallId, c]));

      const rows = input.scryfallIds
        .filter((id) => byId.has(id))
        .map((scryfallId, i) => {
          const c = byId.get(scryfallId)!;
          return {
            listId: input.listId,
            cubeId: list.cubeId,
            scryfallId,
            name: (c as any).name,
            manaCost: (c as any).manaCost ?? null,
            cmc: (c as any).cmc ?? 0,
            colors: (c as any).colors ?? [],
            colorIdentity: (c as any).colorIdentity ?? [],
            type: (c as any).type ?? '',
            oracleText: (c as any).oracleText ?? null,
            rarity: (c as any).rarity ?? '',
            set: (c as any).set ?? '',
            collectorNumber: (c as any).collectorNumber ?? '',
            imageUrl: (c as any).imageUrl ?? null,
            notes: null,
            position: count + i,
          };
        });

      await ctx.db.cubeListCard.createMany({ data: rows, skipDuplicates: true });
      return { count: rows.length };
    }),

  /**
   * Bulk remove multiple cards from a custom list (owner only).
   */
  bulkRemoveCardsFromList: protectedProcedure
    .input(
      z.object({
        listId: z.string().cuid(),
        scryfallIds: z.array(z.string().uuid()).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const list = await ctx.db.cubeList.findUnique({
        where: { id: input.listId },
        select: { cube: { select: { ownerId: true } } },
      });
      if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
      if (list.cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Only the cube owner can remove cards from lists',
        });
      }

      const result = await ctx.db.cubeListCard.deleteMany({
        where: { listId: input.listId, scryfallId: { in: input.scryfallIds } },
      });
      return { count: result.count };
    }),
});

// ── Archive / Restore / Fork / Collaborators / Templates / Password ────────────
// These are cube-level procedures re-attached to cubesRouter via a second
// createTRPCRouter that is spread into the root appRouter alongside cubesRouter.
// (They were previously misplaced inside cubeListsRouter.)

export const cubesExtRouter = createTRPCRouter({
  archive: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.id },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      // archivedAt column not yet migrated — no-op, just bust the cache
      await cache.del(cacheKeys.cube(input.id));
      await cache.del(cacheKeys.userCubes(ctx.session.user.id));
      return { id: input.id };
    }),

  /**
   * Restore an archived cube (clears archivedAt).
   */
  restore: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.id },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      // archivedAt column not yet migrated — no-op, just bust the cache
      await cache.del(cacheKeys.cube(input.id));
      await cache.del(cacheKeys.userCubes(ctx.session.user.id));
      return { id: input.id };
    }),

  /**
   * Get all archived cubes for the current user.
   */
  getArchivedCubes: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.cube.findMany({
      where: { ownerId: ctx.session.user.id },
      select: {
        id: true,
        name: true,
        description: true,
        size: true,
        format: true,
        powerLevel: true,
        visibility: true,
        slug: true,
        coverImage: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { cards: true, favorites: true } },
        cards: {
          where: { imageUrl: { not: null } },
          select: { imageUrl: true, isKeyCard: true, name: true },
          orderBy: [{ isKeyCard: 'desc' }, { position: 'asc' }],
          take: 8,
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }),

  // ── Fork / Clone / Duplicate ──────────────────────────────────────────────

  /**
   * Fork or clone a cube. "clone" = exact copy with same cards.
   * "fork" = linked copy that tracks its origin.
   */
  fork: protectedProcedure
    .input(
      z.object({
        sourceId: z.string().min(1),
        name: z.string().min(1).max(100),
        forkType: z.enum(['clone', 'fork']),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const sourceId = await resolveCubeId(ctx.db, input.sourceId);
      const source = await ctx.db.cube.findUnique({
        where: { id: sourceId },
        select: {
          id: true,
          name: true,
          description: true,
          size: true,
          format: true,
          powerLevel: true,
          singleton: true,
          visibility: true,
          packSize: true,
          numPacks: true,
          ownerId: true,
          cards: { include: { categories: true } },
          categories: true,
        },
      });
      if (!source) throw new TRPCError({ code: 'NOT_FOUND', message: 'Source cube not found' });
      if (source.visibility === 'PRIVATE' && source.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Cannot fork a private cube' });
      }

      const slug = await uniqueSlug(input.name);
      const newCube = await ctx.db.cube.create({
        data: {
          name: input.name,
          description: source.description,
          size: source.size,
          format: source.format,
          powerLevel: source.powerLevel,
          singleton: source.singleton,
          visibility: 'PRIVATE',
          packSize: source.packSize,
          numPacks: source.numPacks,
          slug,
          ownerId: ctx.session.user.id,
        },
        select: { id: true, slug: true },
      });

      // Copy categories
      const catIdMap = new Map<string, string>();
      for (let i = 0; i < source.categories.length; i++) {
        const cat = source.categories[i]!;
        const newCat = await ctx.db.category.create({
          data: {
            cubeId: newCube.id,
            name: cat.name,
            color: cat.color,
            icon: cat.icon,
            position: cat.position,
          },
        });
        catIdMap.set(cat.id, newCat.id);
      }

      // Copy cards
      if (source.cards.length > 0) {
        await ctx.db.cubeCard.createMany({
          data: source.cards.map((c, idx) => ({
            cubeId: newCube.id,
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
            position: idx,
          })),
          skipDuplicates: true,
        });
        // Re-create category join rows
        const insertedCards = await ctx.db.cubeCard.findMany({
          where: { cubeId: newCube.id },
          select: { id: true, scryfallId: true },
        });
        const idByScryfallId = new Map(insertedCards.map((c) => [c.scryfallId, c.id]));
        const joinRows: { cubeCardId: string; categoryId: string }[] = [];
        for (const c of source.cards) {
          const cubeCardId = idByScryfallId.get(c.scryfallId);
          if (!cubeCardId) continue;
          for (const join of c.categories) {
            const newCatId = catIdMap.get(join.categoryId);
            if (newCatId) joinRows.push({ cubeCardId, categoryId: newCatId });
          }
        }
        if (joinRows.length > 0) {
          await ctx.db.cubeCardCategory.createMany({ data: joinRows, skipDuplicates: true });
        }
      }

      await cache.del(cacheKeys.userCubes(ctx.session.user.id));
      return { id: newCube.id, slug: newCube.slug };
    }),

  // ── Collaborators ─────────────────────────────────────────────────────────

  /**
   * Get collaborators for a cube.
   */
  getCollaborators: publicProcedure
    .input(z.object({ cubeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cubeCollaborator.findMany({
        where: { cubeId: input.cubeId },
        include: {
          user: { select: { id: true, name: true, image: true, email: true, slug: true } },
        },
        orderBy: { addedAt: 'asc' },
      });
    }),

  /**
   * Add a collaborator by email.
   */
  addCollaborator: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid(), email: z.string().email() }))
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the owner can add collaborators' });

      const user = await ctx.db.user.findFirst({
        where: { email: input.email },
        select: { id: true },
      });
      if (!user)
        throw new TRPCError({ code: 'NOT_FOUND', message: 'User with that email not found' });
      if (user.id === ctx.session.user.id)
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'You are already the owner' });

      const collab = await ctx.db.cubeCollaborator.upsert({
        where: { cubeId_userId: { cubeId: input.cubeId, userId: user.id } },
        create: { cubeId: input.cubeId, userId: user.id },
        update: {},
      });
      return collab;
    }),

  /**
   * Remove a collaborator.
   */
  removeCollaborator: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid(), userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id && ctx.session.user.id !== input.userId)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });

      await ctx.db.cubeCollaborator.deleteMany({
        where: { cubeId: input.cubeId, userId: input.userId },
      });
      return { success: true };
    }),

  // ── Duplicate detection ───────────────────────────────────────────────────

  /**
   * Find duplicate card names within a cube (same oracle card in multiple slots).
   */
  getDuplicates: publicProcedure
    .input(z.object({ cubeId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const groups = await ctx.db.cubeCard.groupBy({
        by: ['name'],
        where: { cubeId },
        _count: { name: true },
        having: { name: { _count: { gt: 1 } } },
        orderBy: { _count: { name: 'desc' } },
      });
      return groups.map((g) => ({ name: g.name, count: g._count.name }));
    }),

  // ── Cube Templates (admin) ────────────────────────────────────────────────

  /**
   * List all cube templates (visible to all users).
   */
  getTemplates: publicProcedure.query(async ({ ctx }) => {
    return ctx.db.cubeTemplate.findMany({
      orderBy: { createdAt: 'desc' },
      include: { createdBy: { select: { id: true, name: true } } },
    });
  }),

  /**
   * Create a cube template (admin only).
   */
  createTemplate: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100),
        description: z.string().max(2000).optional(),
        format: z.enum([
          'VINTAGE',
          'LEGACY',
          'MODERN',
          'PIONEER',
          'STANDARD',
          'PEASANT',
          'PAUPER',
          'CUSTOM',
        ]),
        powerLevel: z.enum(['POWERED', 'UNPOWERED', 'BUDGET', 'CASUAL']),
        size: z.number().int().min(180).max(1000).default(360),
        singleton: z.boolean().default(true),
        packSize: z.number().int().min(10).max(20).default(15),
        numPacks: z.number().int().min(1).max(5).default(3),
        cardList: z.array(z.string()).optional(),
        categories: z
          .array(
            z.object({
              name: z.string(),
              color: z.string().optional(),
              icon: z.string().optional(),
            })
          )
          .optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const isAdmin = (ctx.session.user as any).role === 'ADMIN';
      if (!isAdmin) throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin only' });
      return ctx.db.cubeTemplate.create({
        data: {
          ...input,
          cardList: input.cardList ?? undefined,
          categories: input.categories ?? undefined,
          createdById: ctx.session.user.id,
        },
      });
    }),

  /**
   * Delete a cube template (admin only).
   */
  deleteTemplate: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const isAdmin = (ctx.session.user as any).role === 'ADMIN';
      if (!isAdmin) throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin only' });
      await ctx.db.cubeTemplate.delete({ where: { id: input.id } });
      return { success: true };
    }),

  /**
   * Create a cube from a template.
   */
  createFromTemplate: protectedProcedure
    .input(
      z.object({
        templateId: z.string().cuid(),
        name: z.string().min(1).max(100),
        visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']).default('PRIVATE'),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const template = await ctx.db.cubeTemplate.findUnique({ where: { id: input.templateId } });
      if (!template) throw new TRPCError({ code: 'NOT_FOUND', message: 'Template not found' });

      const slug = await uniqueSlug(input.name);
      const cube = await ctx.db.cube.create({
        data: {
          name: input.name,
          description: template.description,
          format: template.format,
          powerLevel: template.powerLevel,
          size: template.size,
          singleton: template.singleton,
          packSize: template.packSize,
          numPacks: template.numPacks,
          visibility: input.visibility,
          slug,
          ownerId: ctx.session.user.id,
          // templateId and status columns not yet migrated — omitted
        },
        select: { id: true, slug: true },
      });

      // Create categories from template
      const templateCats = (template.categories as any[]) ?? [];
      const catIdMap = new Map<string, string>();
      for (let i = 0; i < templateCats.length; i++) {
        const tc = templateCats[i];
        const cat = await ctx.db.category.create({
          data: { cubeId: cube.id, name: tc.name, color: tc.color, icon: tc.icon, position: i },
        });
        catIdMap.set(tc.name, cat.id);
      }

      // Pre-populate cards from template card list
      const cardScryfallIds: string[] = (template.cardList as string[]) ?? [];
      if (cardScryfallIds.length > 0) {
        const cacheRows = await ctx.db.cardCache.findMany({
          where: { scryfallId: { in: cardScryfallIds } },
        });
        if (cacheRows.length > 0) {
          await ctx.db.cubeCard.createMany({
            data: cacheRows.map((c, idx) => ({
              cubeId: cube.id,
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
              position: idx,
            })),
            skipDuplicates: true,
          });
        }
      }

      await cache.del(cacheKeys.userCubes(ctx.session.user.id));
      return { id: cube.id, slug: cube.slug };
    }),

  // ── House Rules ───────────────────────────────────────────────────────────

  /**
   * Get house rules for a cube.
   */
  getHouseRules: publicProcedure
    .input(z.object({ cubeId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { visibility: true, ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.visibility === 'PRIVATE' && cube.ownerId !== ctx.session?.user?.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Private cube' });
      return { houseRules: null };
    }),

  /**
   * Update house rules (owner only).
   */
  updateHouseRules: protectedProcedure
    .input(z.object({ cubeId: z.string().cuid(), houseRules: z.string().max(10000).nullable() }))
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });
      // houseRules column not yet migrated — no-op until schema is applied
      await cache.del(cacheKeys.cube(input.cubeId));
      return { id: input.cubeId };
    }),

  // ── Password protection ───────────────────────────────────────────────────

  /**
   * Verify a cube's password and return access token. Returns ok:true if
   * no password is set (open access) or password matches.
   */
  verifyCubePassword: publicProcedure
    .input(z.object({ cubeId: z.string().min(1), password: z.string() }))
    .query(async ({ ctx, input }) => {
      const cubeId = await resolveCubeId(ctx.db, input.cubeId);
      const cube = await ctx.db.cube.findUnique({
        where: { id: cubeId },
        select: { passwordHash: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (!cube.passwordHash) return { ok: true };
      const bcrypt = await import('bcryptjs');
      const ok = await bcrypt.compare(input.password, cube.passwordHash);
      return { ok };
    }),
});

// Merge base cube procedures with the extension procedures so all cube
// operations are accessible at trpc.cubes.*
export const cubesRouter = mergeRouters(_cubesBaseRouter, cubesExtRouter);
