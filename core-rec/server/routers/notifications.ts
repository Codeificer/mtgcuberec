import { z } from 'zod';
import { createTRPCRouter, protectedProcedure } from '@/server/trpc';

const PAGE_SIZE = 20;

export const notificationsRouter = createTRPCRouter({
  /** Paginated list of notifications for the current user (newest first). */
  getAll: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        unreadOnly: z.boolean().default(false),
      })
    )
    .query(async ({ ctx, input }) => {
      const where = {
        userId: ctx.session.user.id,
        ...(input.unreadOnly ? { read: false } : {}),
      };
      const [items, total] = await Promise.all([
        ctx.db.notification.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (input.page - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
        }),
        ctx.db.notification.count({ where }),
      ]);
      return { items, total, page: input.page, pageSize: PAGE_SIZE };
    }),

  /** Count of unread notifications — polled every 30s for the navbar badge. */
  getUnreadCount: protectedProcedure.query(async ({ ctx }) => {
    const count = await ctx.db.notification.count({
      where: { userId: ctx.session.user.id, read: false },
    });
    return { count };
  }),

  /** Last 5 notifications for the navbar dropdown preview. */
  getPreview: protectedProcedure.query(async ({ ctx }) => {
    const [items, unreadCount] = await Promise.all([
      ctx.db.notification.findMany({
        where: { userId: ctx.session.user.id },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      ctx.db.notification.count({
        where: { userId: ctx.session.user.id, read: false },
      }),
    ]);
    return { items, unreadCount };
  }),

  /** Mark a single notification as read. */
  markRead: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.notification.updateMany({
        where: { id: input.id, userId: ctx.session.user.id },
        data: { read: true },
      });
      return { success: true };
    }),

  /** Mark all notifications as read. */
  markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db.notification.updateMany({
      where: { userId: ctx.session.user.id, read: false },
      data: { read: true },
    });
    return { success: true };
  }),

  /** Delete a single notification. */
  deleteOne: protectedProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.notification.deleteMany({
        where: { id: input.id, userId: ctx.session.user.id },
      });
      return { success: true };
    }),

  /** Clear all notifications for the current user. */
  deleteAll: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db.notification.deleteMany({
      where: { userId: ctx.session.user.id },
    });
    return { success: true };
  }),
});
