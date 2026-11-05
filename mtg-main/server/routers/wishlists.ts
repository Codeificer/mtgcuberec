import { z } from 'zod';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';

const itemSchema = z.object({
  scryfallId: z.string(),
  cardName: z.string().min(1),
  imageUrl: z.string().url().optional(),
  priority: z.number().int().min(1).max(5).default(3),
  desiredQty: z.number().int().min(1).max(99).default(1),
  preferredSet: z.string().optional(),
  foilPreference: z.enum(['foil', 'nonfoil', 'either']).default('either'),
  conditionPreference: z.enum(['nm', 'lp', 'mp', 'hp', 'damaged', 'any']).default('any'),
  preferredTreatment: z.string().optional(),
  priceTarget: z.number().positive().optional(),
  notes: z.string().max(500).optional(),
});

export const wishlistsRouter = createTRPCRouter({
  myWishlists: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.wishlist.findMany({ where: { userId: ctx.session.user.id }, include: { _count: { select: { items: true } } }, orderBy: { updatedAt: 'desc' } });
  }),

  get: publicProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const wl = await ctx.db.wishlist.findUnique({ where: { id: input.id }, include: { items: { orderBy: [{ priority: 'desc' }, { addedAt: 'desc' }] } } });
      if (!wl) throw new TRPCError({ code: 'NOT_FOUND' });
      if (!wl.isPublic && wl.userId !== ctx.session?.user?.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return wl;
    }),

  create: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(100), description: z.string().max(1000).optional(), isPublic: z.boolean().default(false), isGiftList: z.boolean().default(false), cubeId: z.string().cuid().optional() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.wishlist.create({ data: { ...input, userId: ctx.session.user.id } });
    }),

  update: protectedProcedure
    .input(z.object({ id: z.string().cuid(), name: z.string().min(1).max(100).optional(), description: z.string().max(1000).optional(), isPublic: z.boolean().optional(), isGiftList: z.boolean().optional() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const wl = await ctx.db.wishlist.findUnique({ where: { id }, select: { userId: true } });
      if (!wl || wl.userId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.wishlist.update({ where: { id }, data });
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const wl = await ctx.db.wishlist.findUnique({ where: { id: input.id }, select: { userId: true } });
      if (!wl || wl.userId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      await ctx.db.wishlist.delete({ where: { id: input.id } });
      return { success: true };
    }),

  addItem: protectedProcedure
    .input(itemSchema.extend({ wishlistId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const { wishlistId, priceTarget, ...rest } = input;
      const wl = await ctx.db.wishlist.findUnique({ where: { id: wishlistId }, select: { userId: true } });
      if (!wl || wl.userId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.wishlistItem.upsert({
        where: { wishlistId_scryfallId: { wishlistId, scryfallId: input.scryfallId } },
        create: { wishlistId, ...rest, priceTarget: priceTarget as any },
        update: { ...rest, priceTarget: priceTarget as any },
      });
    }),

  updateItem: protectedProcedure
    .input(itemSchema.partial().extend({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const { id, priceTarget, ...data } = input;
      const item = await ctx.db.wishlistItem.findUnique({ where: { id }, include: { wishlist: { select: { userId: true } } } });
      if (!item || item.wishlist.userId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.wishlistItem.update({ where: { id }, data: { ...data, priceTarget: priceTarget as any } });
    }),

  removeItem: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.db.wishlistItem.findUnique({ where: { id: input.id }, include: { wishlist: { select: { userId: true } } } });
      if (!item || item.wishlist.userId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      await ctx.db.wishlistItem.delete({ where: { id: input.id } });
      return { success: true };
    }),

  markAcquired: protectedProcedure
    .input(z.object({ id: z.string().cuid(), acquired: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.db.wishlistItem.findUnique({ where: { id: input.id }, include: { wishlist: { select: { userId: true } } } });
      if (!item || item.wishlist.userId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.wishlistItem.update({ where: { id: input.id }, data: { acquired: input.acquired } });
    }),

  publicByUser: publicProcedure
    .input(z.object({ userId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.wishlist.findMany({ where: { userId: input.userId, isPublic: true }, include: { _count: { select: { items: true } } }, orderBy: { updatedAt: 'desc' } });
    }),

  /**
   * Add a single wishlist item to one of the current user's cubes.
   *
   * Rules:
   *  - destination "mainboard": the cube must belong to the session user.
   *  - destination "maybeboard": the cube must belong to the session user.
   *    (Any authenticated user can read a public wishlist and add cards they
   *    want to their *own* cubes — they just can't add to someone else's cube.)
   *
   * Card data is taken directly from the WishlistItem row — no Scryfall
   * re-fetch required.
   */
  addToCube: protectedProcedure
    .input(z.object({
      wishlistItemId: z.string().cuid(),
      cubeId: z.string().cuid(),
      destination: z.enum(['mainboard', 'maybeboard']),
    }))
    .mutation(async ({ ctx, input }) => {
      // Load the wishlist item (and its parent wishlist for visibility check)
      const item = await ctx.db.wishlistItem.findUnique({
        where: { id: input.wishlistItemId },
        include: { wishlist: { select: { userId: true, isPublic: true } } },
      });
      if (!item) throw new TRPCError({ code: 'NOT_FOUND', message: 'Wishlist item not found' });

      // The wishlist must be public OR owned by the session user
      const isWishlistOwner = item.wishlist.userId === ctx.session.user.id;
      if (!item.wishlist.isPublic && !isWishlistOwner) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'This wishlist is private' });
      }

      // The cube must belong to the session user (they can only add to their own cube)
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });
      if (cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'You can only add cards to your own cubes' });
      }

      // Build card fields from the wishlist item (already fetched from Scryfall when added)
      // WishlistItem has: scryfallId, cardName, imageUrl — we look up the rest from CardCache
      const cached = await ctx.db.cardCache.findUnique({
        where: { scryfallId: item.scryfallId },
        select: {
          name: true, manaCost: true, cmc: true, colors: true, colorIdentity: true,
          type: true, oracleText: true, rarity: true, set: true, collectorNumber: true,
          imageUrl: true,
        },
      });

      // Fall back to minimal data from the wishlist item itself if not cached
      const cardName = cached?.name ?? item.cardName;
      const imageUrl = cached?.imageUrl ?? item.imageUrl ?? null;

      if (input.destination === 'mainboard') {
        // Upsert into CubeCard (skip if already present)
        const existing = await ctx.db.cubeCard.findUnique({
          where: { cubeId_scryfallId: { cubeId: input.cubeId, scryfallId: item.scryfallId } },
          select: { id: true },
        });
        if (existing) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: `${cardName} is already in this cube` });
        }

        await ctx.db.cubeCard.create({
          data: {
            cubeId: input.cubeId,
            scryfallId: item.scryfallId,
            name: cardName,
            manaCost: cached?.manaCost ?? null,
            cmc: cached?.cmc ?? 0,
            colors: cached?.colors ?? [],
            colorIdentity: cached?.colorIdentity ?? [],
            type: cached?.type ?? '',
            oracleText: cached?.oracleText ?? null,
            rarity: cached?.rarity ?? '',
            set: cached?.set ?? '',
            collectorNumber: cached?.collectorNumber ?? '',
            imageUrl,
          },
        });
        return { destination: 'mainboard' as const, cardName };
      } else {
        // Upsert into MaybeboardCard
        await ctx.db.maybeboardCard.upsert({
          where: { cubeId_scryfallId: { cubeId: input.cubeId, scryfallId: item.scryfallId } },
          create: {
            cubeId: input.cubeId,
            scryfallId: item.scryfallId,
            name: cardName,
            manaCost: cached?.manaCost ?? null,
            cmc: cached?.cmc ?? 0,
            colors: cached?.colors ?? [],
            colorIdentity: cached?.colorIdentity ?? [],
            type: cached?.type ?? '',
            oracleText: cached?.oracleText ?? null,
            rarity: cached?.rarity ?? '',
            set: cached?.set ?? '',
            collectorNumber: cached?.collectorNumber ?? '',
            imageUrl,
            priority: 0,
            reason: item.notes ?? null,
          },
          update: {},
        });
        return { destination: 'maybeboard' as const, cardName };
      }
    }),

  /**
   * Lightweight list of the current user's cubes — used to populate the
   * "add to cube" destination picker without fetching full cube data.
   */
  myCubesForPicker: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.cube.findMany({
      where: { ownerId: ctx.session.user.id, archivedAt: null },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, name: true, slug: true },
    });
  }),
});
