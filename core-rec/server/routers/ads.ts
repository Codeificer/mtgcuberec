import { z } from 'zod';
import { createTRPCRouter, adminProcedure, publicProcedure } from '@/server/trpc';

const adUnitInput = z.object({
  name: z.string().min(1),
  adType: z.enum(['adsense', 'custom_image', 'custom_html']),
  adClient: z.string().optional().nullable(),
  adSlot: z.string().optional().nullable(),
  adFormat: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  linkUrl: z.string().optional().nullable(),
  altText: z.string().optional().nullable(),
  customHtml: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const adsRouter = createTRPCRouter({
  listAdUnits: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.adUnit.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { placements: true } },
        placements: { orderBy: { position: 'asc' } },
      },
    });
  }),

  createAdUnit: adminProcedure.input(adUnitInput).mutation(async ({ ctx, input }) => {
    return ctx.db.adUnit.create({ data: input });
  }),

  updateAdUnit: adminProcedure
    .input(z.object({ id: z.string() }).merge(adUnitInput.partial()))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      return ctx.db.adUnit.update({ where: { id }, data });
    }),

  deleteAdUnit: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.adUnit.delete({ where: { id: input.id } });
      return { ok: true };
    }),

  createPlacement: adminProcedure
    .input(
      z.object({
        slotKey: z.string().min(1),
        adUnitId: z.string(),
        position: z.number().int().min(0).default(0),
        isActive: z.boolean().default(true),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.adPlacement.upsert({
        where: { slotKey_adUnitId: { slotKey: input.slotKey, adUnitId: input.adUnitId } },
        update: { position: input.position, isActive: input.isActive },
        create: input,
      });
    }),

  deletePlacement: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.adPlacement.delete({ where: { id: input.id } });
      return { ok: true };
    }),

  togglePlacement: adminProcedure
    .input(z.object({ id: z.string(), isActive: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.adPlacement.update({
        where: { id: input.id },
        data: { isActive: input.isActive },
      });
    }),

  getSlotAds: publicProcedure
    .input(z.object({ slotKey: z.string() }))
    .query(async ({ ctx, input }) => {
      const placements = await ctx.db.adPlacement.findMany({
        where: { slotKey: input.slotKey, isActive: true, adUnit: { isActive: true } },
        orderBy: { position: 'asc' },
        include: { adUnit: true },
      });
      return placements.map((p) => p.adUnit);
    }),
});
