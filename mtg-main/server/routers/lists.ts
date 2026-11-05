import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import {
  createTRPCRouter,
  adminProcedure,
  protectedProcedure,
  publicProcedure,
} from '@/server/trpc';
import { listGenerators, resolveListGenerator, runABTest } from '@/lib/lists';
import { scryfall } from '@/lib/api/scryfall';
import { cache, cacheKeys } from '@/lib/redis';

// ---------------------------------------------------------------------------
// Shared input shapes
// ---------------------------------------------------------------------------

const INTERACTION_CATEGORIES = ['combo', 'synergy', 'infinite', 'lock', 'other'] as const;

const listIdInput = z.object({ id: z.string().cuid() });

const createListInput = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(4000).optional(),
  folder: z.string().max(80).default('shared'),
  /** Package-only: browse-page group label (e.g. "Lands", "Strategies") */
  group: z.string().max(80).optional(),
  visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']).default('PUBLIC'),
  /** 'list' | 'package' | 'interaction' */
  listType: z.enum(['list', 'package', 'interaction']).default('list'),
  /** Interaction-only: category */
  category: z.enum(INTERACTION_CATEGORIES).optional(),
  /** Freeform tags for filtering */
  tags: z.array(z.string().min(1).max(80)).max(20).optional(),
});

const updateListInput = createListInput.partial().extend({
  id: z.string().cuid(),
});

// Card shape submitted by the client when adding cards manually
const listCardInput = z.object({
  scryfallId: z.string().uuid(),
  name: z.string().min(1).max(200),
  meta: z.record(z.unknown()).optional(),
  /** Interaction-only: role label for this card, e.g. "enabler", "payoff" */
  role: z.string().max(80).optional(),
});

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export const listsRouter = createTRPCRouter({
  // ── Public meta stats (pre-baked, Redis-cached) ───────────────────────────

  /**
   * Return the pre-generated "Top Cube Cards" list enriched with CardCache data.
   * Cached in Redis for 6 hours — no aggregation runs at request time.
   * All rows (up to 500) are returned in one payload; pagination is client-side.
   */
  getTopCards: publicProcedure.query(async ({ ctx }) => {
    const CACHE_KEY = 'meta:top-cards:v1';
    const TTL = 60 * 60 * 6; // 6 hours

    const cached = await cache.get<{ items: any[]; updatedAt: Date | null }>(CACHE_KEY);
    if (cached) return cached;

    const list = await ctx.db.cardList.findFirst({
      where: { generatorKey: 'top-cube-cards', visibility: 'PUBLIC' },
      select: { id: true, updatedAt: true },
    });

    if (!list) return { items: [] as any[], updatedAt: null as Date | null };

    const rawItems = await ctx.db.cardListItem.findMany({
      where: { listId: list.id },
      orderBy: { position: 'asc' },
      take: 500,
    });

    const scryfallIds = rawItems.map((i) => i.scryfallId);
    const cardRows = await ctx.db.cardCache.findMany({
      where: { scryfallId: { in: scryfallIds } },
      select: {
        scryfallId: true,
        name: true,
        manaCost: true,
        cmc: true,
        colors: true,
        type: true,
        rarity: true,
        imageUrl: true,
        previewImageUrl: true,
        oracleText: true,
      },
    });
    const cardMap = new Map(cardRows.map((c) => [c.scryfallId, c]));

    const result = {
      items: rawItems.map((item) => ({
        ...item,
        card: cardMap.get(item.scryfallId) ?? null,
      })),
      updatedAt: list.updatedAt,
    };

    await cache.set(CACHE_KEY, result, TTL);
    return result;
  }),

  /**
   * Browse public interaction/combo lists.
   * Optionally filter by category ('combo' | 'synergy' | 'infinite' | 'lock' | 'other').
   * Returns all matching lists sorted by category then name.
   */
  browseInteractions: publicProcedure
    .input(
      z.object({
        category: z.enum(['combo', 'synergy', 'infinite', 'lock', 'other']).optional(),
        limit: z.number().int().min(1).max(200).default(200),
      })
    )
    .query(async ({ ctx, input }) => {
      const where: any = { listType: 'interaction', visibility: 'PUBLIC' };
      if (input.category) where.category = input.category;
      return ctx.db.cardList.findMany({
        where,
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
        take: input.limit,
        include: { _count: { select: { items: true } } },
      });
    }),

  // ── Meta ─────────────────────────────────────────────────────────────────

  /** List all built-in generator definitions (for the create-list UI). */
  listGenerators: adminProcedure.query(() => listGenerators().map(({ fn: _fn, ...rest }) => rest)),

  /**
   * Return all generator definitions plus the active key per family.
   * A "family" is the base key with the version stripped, e.g. "top-cube-cards".
   * The active key is whichever generator key is currently stored in AppSetting;
   * it defaults to the lowest-version entry if nothing is set.
   */
  getGeneratorSettings: adminProcedure.query(async ({ ctx }) => {
    const gens = listGenerators().map(({ fn: _fn, ...rest }) => rest);

    // Derive distinct families (key before the '@' separator, or the whole key)
    const families = [...new Set(gens.map((g) => g.key.split('@')[0]!))];

    const settings = await ctx.db.appSetting.findMany({
      where: { key: { in: families.map((f) => `activeGenerator:${f}`) } },
    });
    const activeMap = new Map(
      settings.map((s) => [s.key.replace('activeGenerator:', ''), s.value as string])
    );

    return families.map((family) => {
      const versions = gens.filter((g) => g.key === family || g.key.startsWith(`${family}@`));
      const activeKey = activeMap.get(family) ?? versions[0]!.key;
      return { family, versions, activeKey };
    });
  }),

  /**
   * Set the active generator for a family.
   * Persists to AppSetting and busts the relevant Redis cache key.
   */
  setActiveGenerator: adminProcedure
    .input(
      z.object({
        family: z.string().max(80),
        generatorKey: z.string().max(80),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const gen = resolveListGenerator(input.generatorKey);
      if (!gen)
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Unknown generator: ${input.generatorKey}`,
        });

      await ctx.db.appSetting.upsert({
        where: { key: `activeGenerator:${input.family}` },
        create: { key: `activeGenerator:${input.family}`, value: input.generatorKey },
        update: { value: input.generatorKey },
      });

      // Bust the cache key so the next public query re-reads the correct list
      await cache.del(cacheKeys.activeGenerator(input.family));

      return { family: input.family, activeKey: input.generatorKey };
    }),

  // ── CRUD ─────────────────────────────────────────────────────────────────

  /**
   * Browse lists — public lists + the caller's own private lists.
   * Optionally filter by folder or listType ('list' | 'package').
   */
  browse: adminProcedure
    .input(
      z.object({
        folder: z.string().optional(),
        listType: z.enum(['list', 'package']).optional(),
        limit: z.number().int().min(1).max(100).default(50),
        cursor: z.string().cuid().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const where: any = {
        OR: [
          { visibility: 'PUBLIC' },
          ...(ctx.session?.user?.id ? [{ ownerId: ctx.session.user.id }] : []),
        ],
      };
      if (input.folder) where.folder = input.folder;
      if (input.listType) where.listType = input.listType;
      if (input.cursor) where.id = { lt: input.cursor };

      const items = await ctx.db.cardList.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: input.limit + 1,
        include: {
          owner: { select: { id: true, name: true, image: true } },
          _count: { select: { items: true } },
        },
      });

      const hasMore = items.length > input.limit;
      return {
        items: items.slice(0, input.limit),
        nextCursor: hasMore ? items[input.limit - 1]!.id : undefined,
      };
    }),

  /** Browse public packages (no auth required). */
  browsePackages: publicProcedure
    .input(
      z.object({
        folder: z.string().optional(),
        /** Filter to packages that belong to this group (e.g. "Lands", "Strategies"). */
        group: z.string().optional(),
        /** Filter to packages that contain this tag. */
        tag: z.string().optional(),
        limit: z.number().int().min(1).max(200).default(200),
        cursor: z.string().cuid().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const where: any = {
        listType: 'package',
        visibility: 'PUBLIC',
      };
      if (input.folder) where.folder = input.folder;
      if (input.group) where.group = input.group;
      if (input.tag) where.tags = { has: input.tag };
      if (input.cursor) where.id = { lt: input.cursor };

      const items = await ctx.db.cardList.findMany({
        where,
        orderBy: { name: 'asc' },
        take: input.limit + 1,
        include: {
          _count: { select: { items: true } },
        },
      });

      const hasMore = items.length > input.limit;
      return {
        items: items.slice(0, input.limit),
        nextCursor: hasMore ? items[input.limit - 1]!.id : undefined,
      };
    }),

  /**
   * Return all distinct groups used by public packages, with package counts.
   * Used by the packages browse page to build the sidebar navigation.
   */
  listPackageGroups: publicProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db.cardList.findMany({
      where: { listType: 'package', visibility: 'PUBLIC' },
      select: { group: true },
    });
    const counts = new Map<string, number>();
    for (const row of rows) {
      if (row.group) {
        counts.set(row.group, (counts.get(row.group) ?? 0) + 1);
      }
    }
    // Sort: known order first, then alpha
    const ORDER = [
      'Lands',
      'Strategies',
      'Size',
      'Creatures',
      'Instants',
      'Sorceries',
      'Enchantments',
      'Artifacts',
      'Planeswalkers',
    ];
    return Array.from(counts.entries())
      .map(([group, count]) => ({ group, count }))
      .sort((a, b) => {
        const ai = ORDER.indexOf(a.group);
        const bi = ORDER.indexOf(b.group);
        if (ai !== -1 && bi !== -1) return ai - bi;
        if (ai !== -1) return -1;
        if (bi !== -1) return 1;
        return a.group.localeCompare(b.group);
      });
  }),

  /**
   * Return all distinct tags used by public packages, merged with a canonical
   * set of well-known tags (colors, types, archetypes) so they always appear
   * in the filter even before any package explicitly uses them.
   */
  listPackageTags: publicProcedure.query(async ({ ctx }) => {
    const WELL_KNOWN_TAGS = [
      // Colors
      'White',
      'Blue',
      'Black',
      'Red',
      'Green',
      'Colorless',
      'Multicolor',
      // Card types
      'Creature',
      'Instant',
      'Sorcery',
      'Enchantment',
      'Artifact',
      'Land',
      'Planeswalker',
      // Archetypes / play-styles
      'Aggro',
      'Control',
      'Midrange',
      'Combo',
      'Ramp',
      'Tempo',
      'Tokens',
      'Tribal',
      'Stompy',
      'Burn',
      'Mill',
      'Reanimator',
      'Spellslinger',
      'Aristocrats',
      'Blink',
      'Graveyard',
      'Voltron',
    ];
    const rows = await ctx.db.cardList.findMany({
      where: { listType: 'package', visibility: 'PUBLIC' },
      select: { tags: true },
    });
    const tagSet = new Set<string>(WELL_KNOWN_TAGS);
    for (const row of rows) {
      for (const t of row.tags) tagSet.add(t);
    }
    return Array.from(tagSet).sort();
  }),

  /** Get a single list by ID (with owner + card count). */
  getById: adminProcedure.input(listIdInput).query(async ({ ctx, input }) => {
    const list = await ctx.db.cardList.findUnique({
      where: { id: input.id },
      include: {
        owner: { select: { id: true, name: true, image: true } },
        _count: { select: { items: true } },
      },
    });
    if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
    if (list.visibility === 'PRIVATE' && list.ownerId !== ctx.session?.user?.id) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'This list is private' });
    }
    return list;
  }),

  /**
   * Get the cards belonging to a list, paginated.
   * Enriches each item with full card data from CardCache.
   */
  getCards: adminProcedure
    .input(
      z.object({
        id: z.string().cuid(),
        limit: z.number().int().min(1).max(200).default(100),
        cursor: z.string().optional(), // CardListItem.id
      })
    )
    .query(async ({ ctx, input }) => {
      // Verify visibility
      const list = await ctx.db.cardList.findUnique({
        where: { id: input.id },
        select: { visibility: true, ownerId: true },
      });
      if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
      if (list.visibility === 'PRIVATE' && list.ownerId !== ctx.session?.user?.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'This list is private' });
      }

      const items = await ctx.db.cardListItem.findMany({
        where: {
          listId: input.id,
          ...(input.cursor ? { id: { gt: input.cursor } } : {}),
        },
        orderBy: { position: 'asc' },
        take: input.limit + 1,
      });

      const hasMore = items.length > input.limit;
      const page = items.slice(0, input.limit);

      // Enrich with CardCache data
      const scryfallIds = page.map((i) => i.scryfallId);
      const cardRows = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: scryfallIds } },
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
      const cardMap = new Map(cardRows.map((c) => [c.scryfallId, c]));

      return {
        items: page.map((item) => ({
          ...item,
          card: cardMap.get(item.scryfallId) ?? null,
        })),
        nextCursor: hasMore ? page[page.length - 1]!.id : undefined,
      };
    }),

  /**
   * Get the cards for a package (public).
   * Any authenticated user can load package cards so the cube-import flow works.
   */
  getPackageCards: protectedProcedure
    .input(
      z.object({
        id: z.string().cuid(),
        limit: z.number().int().min(1).max(200).default(200),
      })
    )
    .query(async ({ ctx, input }) => {
      const list = await ctx.db.cardList.findUnique({
        where: { id: input.id },
        select: { visibility: true, ownerId: true, listType: true },
      });
      if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'Package not found' });
      if (list.listType !== 'package') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Not a package' });
      }
      if (list.visibility === 'PRIVATE' && list.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'This package is private' });
      }

      const items = await ctx.db.cardListItem.findMany({
        where: { listId: input.id },
        orderBy: { position: 'asc' },
        take: input.limit,
      });

      const scryfallIds = items.map((i) => i.scryfallId);
      const cardRows = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: scryfallIds } },
        select: {
          scryfallId: true,
          name: true,
          manaCost: true,
          cmc: true,
          colors: true,
          colorIdentity: true,
          type: true,
          rarity: true,
          imageUrl: true,
          oracleText: true,
          set: true,
          collectorNumber: true,
          power: true,
          toughness: true,
        },
      });
      const cardMap = new Map(cardRows.map((c) => [c.scryfallId, c]));

      return items.map((item) => ({
        ...item,
        card: cardMap.get(item.scryfallId) ?? null,
      }));
    }),

  /** Create a new empty list (manual). */
  create: adminProcedure.input(createListInput).mutation(async ({ ctx, input }) => {
    return ctx.db.cardList.create({
      data: {
        ...input,
        source: 'manual',
        ownerId: ctx.session.user.id,
      },
    });
  }),

  /** Update list metadata. */
  update: adminProcedure.input(updateListInput).mutation(async ({ ctx, input }) => {
    const { id, ...data } = input;
    const list = await ctx.db.cardList.findUnique({ where: { id }, select: { ownerId: true } });
    if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
    const isAdmin = ctx.session.user.role === 'ADMIN';
    if (!isAdmin && list.ownerId !== ctx.session.user.id) {
      throw new TRPCError({ code: 'FORBIDDEN' });
    }
    return ctx.db.cardList.update({ where: { id }, data });
  }),

  /** Delete a list. */
  delete: adminProcedure.input(listIdInput).mutation(async ({ ctx, input }) => {
    const list = await ctx.db.cardList.findUnique({
      where: { id: input.id },
      select: { ownerId: true },
    });
    if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
    const isAdmin = ctx.session.user.role === 'ADMIN';
    if (!isAdmin && list.ownerId !== ctx.session.user.id) {
      throw new TRPCError({ code: 'FORBIDDEN' });
    }
    await ctx.db.cardList.delete({ where: { id: input.id } });
    return { success: true };
  }),

  // ── Card management ───────────────────────────────────────────────────────

  /** Add one or more cards to a manual list. */
  addCards: adminProcedure
    .input(
      z.object({
        listId: z.string().cuid(),
        cards: z.array(listCardInput).min(1).max(500),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const list = await ctx.db.cardList.findUnique({
        where: { id: input.listId },
        select: { ownerId: true, _count: { select: { items: true } } },
      });
      if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
      if (list.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN' });
      }

      const startPos = list._count.items;
      await ctx.db.cardListItem.createMany({
        data: input.cards.map((c, idx) => ({
          listId: input.listId,
          scryfallId: c.scryfallId,
          name: c.name,
          meta: (c.meta ?? {}) as any,
          role: c.role ?? null,
          position: startPos + idx,
        })),
        skipDuplicates: true,
      });
      return { added: input.cards.length };
    }),

  /** Update the role label on a card inside an interaction list. */
  updateCardRole: adminProcedure
    .input(
      z.object({
        listId: z.string().cuid(),
        scryfallId: z.string().uuid(),
        role: z.string().max(80).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const list = await ctx.db.cardList.findUnique({
        where: { id: input.listId },
        select: { ownerId: true },
      });
      if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
      if (list.ownerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      await ctx.db.cardListItem.updateMany({
        where: { listId: input.listId, scryfallId: input.scryfallId },
        data: { role: input.role ?? null },
      });
      return { success: true };
    }),

  /** Remove a single card from a list. */
  removeCard: adminProcedure
    .input(z.object({ listId: z.string().cuid(), scryfallId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const list = await ctx.db.cardList.findUnique({
        where: { id: input.listId },
        select: { ownerId: true },
      });
      if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
      if (list.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN' });
      }
      await ctx.db.cardListItem.deleteMany({
        where: { listId: input.listId, scryfallId: input.scryfallId },
      });
      return { success: true };
    }),

  /**
   * Swap a list card to a different printing of the same card.
   * Updates scryfallId + name in CardListItem; the CardCache entry is used
   * going forward to supply imageUrl / set info.
   */
  swapCardVersion: adminProcedure
    .input(
      z.object({
        listItemId: z.string().cuid(),
        newScryfallId: z.string().uuid(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Verify the item exists and the caller owns the list
      const item = await ctx.db.cardListItem.findUnique({
        where: { id: input.listItemId },
        include: { list: { select: { ownerId: true } } },
      });
      if (!item) throw new TRPCError({ code: 'NOT_FOUND', message: 'List item not found' });
      if (item.list.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN' });
      }

      // Fetch the target printing (local cache first, then Scryfall live)
      const newCard = await scryfall.getCard(input.newScryfallId);
      if (!newCard) throw new TRPCError({ code: 'NOT_FOUND', message: 'Card printing not found' });

      await ctx.db.cardListItem.update({
        where: { id: input.listItemId },
        data: {
          scryfallId: newCard.scryfallId,
          name: newCard.name,
        },
      });

      return { scryfallId: newCard.scryfallId, name: newCard.name };
    }),

  // ── Generation ────────────────────────────────────────────────────────────

  /**
   * Run a built-in generator to create a new list (or refresh an existing one).
   * If `existingListId` is supplied the list's items are fully replaced.
   */
  generate: adminProcedure
    .input(
      z.object({
        generatorKey: z.string().max(80),
        name: z.string().min(1).max(100).optional(),
        description: z.string().max(2000).optional(),
        visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']).default('PUBLIC'),
        existingListId: z.string().cuid().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const gen = resolveListGenerator(input.generatorKey);
      if (!gen)
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Unknown generator: ${input.generatorKey}`,
        });

      // Run the generator
      const result = await gen.fn(ctx.db);

      if (input.existingListId) {
        // Replace existing list items
        const list = await ctx.db.cardList.findUnique({
          where: { id: input.existingListId },
          select: { ownerId: true },
        });
        if (!list) throw new TRPCError({ code: 'NOT_FOUND', message: 'List not found' });
        if (list.ownerId !== ctx.session.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN' });
        }
        await ctx.db.cardListItem.deleteMany({ where: { listId: input.existingListId } });
        await ctx.db.cardListItem.createMany({
          data: result.cards.map((c, idx) => ({
            listId: input.existingListId!,
            scryfallId: c.scryfallId,
            name: c.name,
            meta: (c.meta ?? {}) as any,
            position: idx,
          })),
          skipDuplicates: true,
        });
        await ctx.db.cardList.update({
          where: { id: input.existingListId },
          data: { updatedAt: new Date() },
        });
        return { id: input.existingListId, cardCount: result.cards.length };
      }

      // Create a new list
      const list = await ctx.db.cardList.create({
        data: {
          name: input.name ?? gen.label,
          description: input.description ?? gen.description,
          folder: gen.folder,
          source: 'generated',
          generatorKey: gen.key,
          listType: 'list',
          visibility: input.visibility,
          ownerId: ctx.session.user.id,
        },
      });

      if (result.cards.length > 0) {
        await ctx.db.cardListItem.createMany({
          data: result.cards.map((c, idx) => ({
            listId: list.id,
            scryfallId: c.scryfallId,
            name: c.name,
            meta: (c.meta ?? {}) as any,
            position: idx,
          })),
          skipDuplicates: true,
        });
      }

      return { id: list.id, cardCount: result.cards.length };
    }),

  /**
   * Run two registered generators side-by-side and return a structured diff.
   * Neither generator's output is persisted — this is a pure comparison.
   *
   * Pass `topN` to control how many cards appear in the `a.topCards` /
   * `b.topCards` preview arrays (default 20).
   */
  compareGenerators: adminProcedure
    .input(
      z.object({
        keyA: z.string().max(80),
        keyB: z.string().max(80),
        topN: z.number().int().min(1).max(500).default(20),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const genA = resolveListGenerator(input.keyA);
      if (!genA)
        throw new TRPCError({ code: 'BAD_REQUEST', message: `Unknown generator: ${input.keyA}` });
      const genB = resolveListGenerator(input.keyB);
      if (!genB)
        throw new TRPCError({ code: 'BAD_REQUEST', message: `Unknown generator: ${input.keyB}` });

      return runABTest(ctx.db, genA, genB, { topN: input.topN });
    }),

  // ── Package → Cube import ─────────────────────────────────────────────────

  /**
   * Add all cards from a package to a cube in one action.
   * Requires the caller to own the target cube.
   * Cards already in the cube are skipped (skipDuplicates).
   * Returns the number of cards actually inserted.
   */
  addPackageToCube: protectedProcedure
    .input(
      z.object({
        packageId: z.string().cuid(),
        cubeId: z.string().cuid(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Verify the package exists and is a package
      const pkg = await ctx.db.cardList.findUnique({
        where: { id: input.packageId },
        select: { listType: true, visibility: true, ownerId: true, items: true },
      });
      if (!pkg) throw new TRPCError({ code: 'NOT_FOUND', message: 'Package not found' });
      if (pkg.listType !== 'package') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Requested list is not a package' });
      }
      if (pkg.visibility === 'PRIVATE' && pkg.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'This package is private' });
      }

      // Verify cube ownership
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'You do not own this cube' });
      }

      if (pkg.items.length === 0) return { added: 0 };

      // Enrich package items with full card data from CardCache
      const scryfallIds = pkg.items.map((i) => i.scryfallId);
      const cardRows = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: scryfallIds } },
        select: {
          scryfallId: true,
          name: true,
          manaCost: true,
          cmc: true,
          colors: true,
          colorIdentity: true,
          type: true,
          rarity: true,
          imageUrl: true,
          oracleText: true,
          set: true,
          collectorNumber: true,
          power: true,
          toughness: true,
        },
      });
      const cardMap = new Map(cardRows.map((c) => [c.scryfallId, c]));

      // Build CubeCard rows — skip any item not yet in CardCache
      const cubeCardData = pkg.items
        .map((item) => {
          const card = cardMap.get(item.scryfallId);
          if (!card) return null;
          return {
            cubeId: input.cubeId,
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
            power: card.power ?? null,
            toughness: card.toughness ?? null,
            position: 0,
          };
        })
        .filter((r): r is NonNullable<typeof r> => r !== null);

      if (cubeCardData.length === 0) return { added: 0 };

      const result = await ctx.db.cubeCard.createMany({
        data: cubeCardData,
        skipDuplicates: true,
      });

      return { added: result.count };
    }),
});
