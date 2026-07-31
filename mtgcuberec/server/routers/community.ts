import { z } from 'zod';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/trpc';
import {
  primerSchema,
  blogPostSchema,
  playtestReportSchema,
  commentSchema,
  inspirationBoardSchema,
  addInspirationItemSchema,
  idSchema,
} from '@/lib/validators';
import { TRPCError } from '@trpc/server';
import { assertContent } from '@/lib/moderation';

export const communityRouter = createTRPCRouter({
  /**
   * Primer operations
   */
  primer: createTRPCRouter({
    create: protectedProcedure.input(primerSchema).mutation(async ({ ctx, input }) => {
      // Moderate content
      await assertContent(input.title, 'primer title');
      await assertContent(input.content, 'primer content');

      // Check cube ownership
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });

      if (!cube || cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Not authorized',
        });
      }

      const primer = await ctx.db.primer.create({
        data: input,
      });

      return primer;
    }),

    get: publicProcedure
      .input(z.object({ cubeId: z.string().cuid() }))
      .query(async ({ ctx, input }) => {
        const primer = await ctx.db.primer.findUnique({
          where: { cubeId: input.cubeId },
        });

        return primer;
      }),

    update: protectedProcedure
      .input(primerSchema.extend({ id: z.string().cuid() }))
      .mutation(async ({ ctx, input }) => {
        await assertContent(input.title, 'primer title');
        await assertContent(input.content, 'primer content');

        const { id, ...data } = input;

        const primer = await ctx.db.primer.findUnique({
          where: { id },
          include: { cube: { select: { ownerId: true } } },
        });

        if (!primer || primer.cube.ownerId !== ctx.session.user.id) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Not authorized',
          });
        }

        const updated = await ctx.db.primer.update({
          where: { id },
          data,
        });

        return updated;
      }),
  }),

  /**
   * Blog post operations
   */
  blog: createTRPCRouter({
    create: protectedProcedure.input(blogPostSchema).mutation(async ({ ctx, input }) => {
      await assertContent(input.title, 'blog title');
      await assertContent(input.content, 'blog content');

      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });

      if (!cube || cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Not authorized',
        });
      }

      const post = await ctx.db.blogPost.create({
        data: input,
      });

      return post;
    }),

    getAll: publicProcedure
      .input(z.object({ cubeId: z.string().cuid() }))
      .query(async ({ ctx, input }) => {
        const posts = await ctx.db.blogPost.findMany({
          where: {
            cubeId: input.cubeId,
            published: true,
          },
          orderBy: { publishedAt: 'desc' },
        });

        return posts;
      }),

    delete: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
      const post = await ctx.db.blogPost.findUnique({
        where: { id: input.id },
        include: { cube: { select: { ownerId: true } } },
      });

      if (!post || post.cube.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Not authorized',
        });
      }

      await ctx.db.blogPost.delete({
        where: { id: input.id },
      });

      return { success: true };
    }),
    /**
     * Playtest report operations
     */
    playtest: createTRPCRouter({
      create: protectedProcedure.input(playtestReportSchema).mutation(async ({ ctx, input }) => {
        await assertContent(input.title, 'playtest title');
        await assertContent(input.notes, 'playtest notes');

        const report = await ctx.db.playtestReport.create({
          data: {
            ...input,
            authorId: ctx.session.user.id,
          },
        });

        return report;
      }),

      getAll: publicProcedure
        .input(z.object({ cubeId: z.string().cuid() }))
        .query(async ({ ctx, input }) => {
          const reports = await ctx.db.playtestReport.findMany({
            where: { cubeId: input.cubeId },
            include: {
              author: {
                select: {
                  id: true,
                  name: true,
                  image: true,
                },
              },
            },
            orderBy: { createdAt: 'desc' },
          });

          return reports;
        }),

      delete: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
        const report = await ctx.db.playtestReport.findUnique({
          where: { id: input.id },
          select: { authorId: true },
        });

        if (!report || report.authorId !== ctx.session.user.id) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Not authorized',
          });
        }

        await ctx.db.playtestReport.delete({
          where: { id: input.id },
        });

        return { success: true };
      }),
    }),
  }),

  /**
   * Inspiration board operations
   */
  inspiration: createTRPCRouter({
    create: protectedProcedure.input(inspirationBoardSchema).mutation(async ({ ctx, input }) => {
      await assertContent(input.name, 'board name');
      await assertContent(input.description, 'board description');

      const board = await ctx.db.inspirationBoard.create({
        data: {
          ...input,
          userId: ctx.session.user.id,
        },
      });

      return board;
    }),

    getAll: protectedProcedure.query(async ({ ctx }) => {
      const boards = await ctx.db.inspirationBoard.findMany({
        where: { userId: ctx.session.user.id },
        include: {
          _count: {
            select: { items: true },
          },
        },
        orderBy: { updatedAt: 'desc' },
      });

      return boards;
    }),

    getById: protectedProcedure.input(idSchema).query(async ({ ctx, input }) => {
      const board = await ctx.db.inspirationBoard.findUnique({
        where: { id: input.id },
        include: {
          items: {
            orderBy: { createdAt: 'desc' },
          },
        },
      });

      if (!board || board.userId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Not authorized',
        });
      }

      return board;
    }),

    addItem: protectedProcedure.input(addInspirationItemSchema).mutation(async ({ ctx, input }) => {
      await assertContent(input.title, 'item title');
      await assertContent(input.description, 'item description');

      const board = await ctx.db.inspirationBoard.findUnique({
        where: { id: input.boardId },
        select: { userId: true },
      });

      if (!board || board.userId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Not authorized',
        });
      }

      const item = await ctx.db.inspirationItem.create({
        data: input,
      });

      return item;
    }),

    removeItem: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
      const item = await ctx.db.inspirationItem.findUnique({
        where: { id: input.id },
        include: { board: { select: { userId: true } } },
      });

      if (!item || item.board.userId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Not authorized',
        });
      }

      await ctx.db.inspirationItem.delete({
        where: { id: input.id },
      });

      return { success: true };
    }),
  }),
});
