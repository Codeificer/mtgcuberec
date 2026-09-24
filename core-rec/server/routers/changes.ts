import { z } from 'zod';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';

const changeSchema = z.object({
  changeType: z.enum(['add', 'cut', 'swap_in', 'swap_out', 'printing_change', 'tag_change', 'archetype_change']),
  scryfallId: z.string(),
  cardName: z.string().min(1),
  prevScryfallId: z.string().optional(),
  prevCardName: z.string().optional(),
  reason: z.string().max(500).optional(),
  imageUrl: z.string().url().optional(),
  prevImageUrl: z.string().url().optional(),
});

export const changesRouter = createTRPCRouter({
  listForCube: publicProcedure
    .input(z.object({ cubeId: z.string().cuid(), limit: z.number().int().default(20), cursor: z.string().optional(), status: z.string().default('published') }))
    .query(async ({ ctx, input }) => {
      const items = await ctx.db.cubeUpdate.findMany({
        where: { cubeId: input.cubeId, status: input.status },
        orderBy: { createdAt: 'desc' },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
        include: { author: { select: { id: true, name: true, image: true, slug: true } }, changes: true, _count: { select: { votes: true, comments: true } } },
      });
      const hasMore = items.length > input.limit;
      return { items: hasMore ? items.slice(0, -1) : items, nextCursor: hasMore ? items[items.length - 2]?.id ?? null : null };
    }),

  get: publicProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const upd = await ctx.db.cubeUpdate.findUnique({
        where: { id: input.id },
        include: { author: { select: { id: true, name: true, image: true, slug: true } }, changes: true, votes: true, comments: { orderBy: { createdAt: 'asc' } } },
      });
      if (!upd) throw new TRPCError({ code: 'NOT_FOUND' });
      return upd;
    }),

  create: protectedProcedure
    .input(z.object({
      cubeId: z.string().cuid(),
      title: z.string().max(200).optional(),
      description: z.string().max(5000).optional(),
      status: z.enum(['published', 'draft', 'scheduled', 'sandbox']).default('published'),
      scheduledFor: z.string().datetime().optional(),
      changes: z.array(changeSchema).min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.findUnique({ where: { id: input.cubeId }, select: { ownerId: true, collaborators: { select: { userId: true } } } });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND' });
      const isOwner = cube.ownerId === ctx.session.user.id;
      const isCollab = cube.collaborators.some((c: any) => c.userId === ctx.session.user.id);
      if (!isOwner && !isCollab) throw new TRPCError({ code: 'FORBIDDEN' });
      const { changes, scheduledFor, ...updateData } = input;
      return ctx.db.cubeUpdate.create({
        data: {
          ...updateData,
          authorId: ctx.session.user.id,
          scheduledFor: scheduledFor ? new Date(scheduledFor) : undefined,
          publishedAt: updateData.status === 'published' ? new Date() : undefined,
          changes: { create: changes },
        },
        include: { changes: true },
      });
    }),

  update: protectedProcedure
    .input(z.object({ id: z.string().cuid(), title: z.string().max(200).optional(), description: z.string().max(5000).optional(), status: z.string().optional(), scheduledFor: z.string().datetime().optional() }))
    .mutation(async ({ ctx, input }) => {
      const { id, scheduledFor, ...data } = input;
      const upd = await ctx.db.cubeUpdate.findUnique({ where: { id }, select: { authorId: true, cube: { select: { ownerId: true } } } });
      if (!upd || (upd.authorId !== ctx.session.user.id && upd.cube.ownerId !== ctx.session.user.id)) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.db.cubeUpdate.update({ where: { id }, data: { ...data, scheduledFor: scheduledFor ? new Date(scheduledFor) : undefined } });
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const upd = await ctx.db.cubeUpdate.findUnique({ where: { id: input.id }, select: { authorId: true, cube: { select: { ownerId: true } } } });
      if (!upd || (upd.authorId !== ctx.session.user.id && upd.cube.ownerId !== ctx.session.user.id)) throw new TRPCError({ code: 'FORBIDDEN' });
      await ctx.db.cubeUpdate.delete({ where: { id: input.id } });
      return { success: true };
    }),

  vote: protectedProcedure
    .input(z.object({ updateId: z.string().cuid(), vote: z.enum(['approve', 'reject']) }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.cubeUpdateVote.upsert({
        where: { updateId_userId: { updateId: input.updateId, userId: ctx.session.user.id } },
        create: { updateId: input.updateId, userId: ctx.session.user.id, vote: input.vote },
        update: { vote: input.vote },
      });
    }),

  addComment: protectedProcedure
    .input(z.object({ updateId: z.string().cuid(), content: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.cubeUpdateComment.create({ data: { ...input, userId: ctx.session.user.id } });
    }),

  deleteComment: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const c = await ctx.db.cubeUpdateComment.findUnique({ where: { id: input.id }, select: { userId: true } });
      if (!c || c.userId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      await ctx.db.cubeUpdateComment.delete({ where: { id: input.id } });
      return { success: true };
    }),

  beforeAfter: publicProcedure
    .input(z.object({ updateId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const upd = await ctx.db.cubeUpdate.findUnique({ where: { id: input.updateId }, include: { changes: true } });
      if (!upd) throw new TRPCError({ code: 'NOT_FOUND' });
      return {
        adds: upd.changes.filter((c: any) => c.changeType === 'add'),
        cuts: upd.changes.filter((c: any) => c.changeType === 'cut'),
        swaps: upd.changes.filter((c: any) => ['swap_in', 'swap_out'].includes(c.changeType)),
        printingChanges: upd.changes.filter((c: any) => c.changeType === 'printing_change'),
        total: upd.changes.length,
      };
    }),
});
