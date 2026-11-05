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
import { createNotification } from '@/lib/notifications';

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
          include: {
            _count: { select: { comments: true } },
          },
          orderBy: { publishedAt: 'desc' },
        });

        return posts;
      }),

    getById: publicProcedure
      .input(z.object({ id: z.string().cuid() }))
      .query(async ({ ctx, input }) => {
        const post = await ctx.db.blogPost.findUnique({
          where: { id: input.id },
          include: {
            cube: {
              select: {
                id: true,
                name: true,
                slug: true,
                ownerId: true,
                owner: { select: { id: true, name: true, image: true, slug: true } },
              },
            },
            _count: { select: { comments: true } },
          },
        });

        if (!post) throw new TRPCError({ code: 'NOT_FOUND', message: 'Post not found' });

        return post;
      }),

    update: protectedProcedure
      .input(
        z.object({
          id: z.string().cuid(),
          title: z.string().min(1).max(200).optional(),
          content: z.string().min(1).optional(),
          tags: z.array(z.string()).optional(),
          published: z.boolean().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const { id, ...data } = input;

        const post = await ctx.db.blogPost.findUnique({
          where: { id },
          include: { cube: { select: { ownerId: true } } },
        });

        if (!post || post.cube.ownerId !== ctx.session.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });
        }

        if (data.title) await assertContent(data.title, 'blog title');
        if (data.content) await assertContent(data.content, 'blog content');

        // Set publishedAt when first publishing
        const publishedAt =
          data.published && !post.published ? new Date() : (post.publishedAt ?? undefined);

        const updated = await ctx.db.blogPost.update({
          where: { id },
          data: { ...data, publishedAt },
        });

        return updated;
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
     * Blog post comments
     */
    comment: createTRPCRouter({
      create: protectedProcedure.input(commentSchema).mutation(async ({ ctx, input }) => {
        await assertContent(input.content, 'comment');

        const post = await ctx.db.blogPost.findUnique({
          where: { id: input.postId },
          include: {
            cube: { select: { id: true, name: true, slug: true, ownerId: true } },
          },
        });

        if (!post) throw new TRPCError({ code: 'NOT_FOUND', message: 'Post not found' });

        const comment = await ctx.db.comment.create({
          data: {
            postId: input.postId,
            userId: ctx.session.user.id,
            content: input.content,
          },
          include: {
            user: { select: { id: true, name: true, image: true, slug: true } },
          },
        });

        // Notify the cube owner unless they posted the comment themselves
        if (post.cube.ownerId !== ctx.session.user.id) {
          void createNotification({
            userId: post.cube.ownerId,
            type: 'blog_comment',
            title: 'New comment on your blog post',
            body: `${ctx.session.user.name ?? 'Someone'} commented on "${post.title}"`,
            link: `/cubes/${post.cube.slug ?? post.cube.id}/blog/${post.id}`,
            actorImage: ctx.session.user.image ?? undefined,
          });
        }

        return comment;
      }),

      getAll: publicProcedure
        .input(z.object({ postId: z.string().cuid() }))
        .query(async ({ ctx, input }) => {
          return ctx.db.comment.findMany({
            where: { postId: input.postId },
            include: {
              user: { select: { id: true, name: true, image: true, slug: true } },
            },
            orderBy: { createdAt: 'asc' },
          });
        }),

      delete: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
        const comment = await ctx.db.comment.findUnique({ where: { id: input.id } });
        if (!comment) throw new TRPCError({ code: 'NOT_FOUND' });
        if (comment.userId !== ctx.session.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Not your comment' });
        }
        await ctx.db.comment.delete({ where: { id: input.id } });
        return { success: true };
      }),
    }),

    /**
     * Playtest report operations
     */
    playtest: createTRPCRouter({
      create: protectedProcedure.input(playtestReportSchema).mutation(async ({ ctx, input }) => {
        await assertContent(input.title, 'playtest title');
        if (input.notes) await assertContent(input.notes, 'playtest notes');

        // Verify the caller owns or has access to the cube
        const cube = await ctx.db.cube.findUnique({
          where: { id: input.cubeId },
          select: { ownerId: true, visibility: true },
        });
        if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found' });

        const report = await ctx.db.playtestReport.create({
          data: {
            cubeId: input.cubeId,
            title: input.title,
            date: input.date,
            participants: input.participants,
            decks: input.decks as any,
            results: input.results as any,
            notes: input.notes ?? null,
          },
        });

        return report;
      }),

      getAll: publicProcedure
        .input(z.object({ cubeId: z.string().cuid() }))
        .query(async ({ ctx, input }) => {
          const reports = await ctx.db.playtestReport.findMany({
            where: { cubeId: input.cubeId },
            orderBy: { date: 'desc' },
          });

          return reports;
        }),

      getById: publicProcedure
        .input(idSchema)
        .query(async ({ ctx, input }) => {
          const report = await ctx.db.playtestReport.findUnique({
            where: { id: input.id },
          });
          if (!report) throw new TRPCError({ code: 'NOT_FOUND' });
          return report;
        }),

      delete: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
        const report = await ctx.db.playtestReport.findUnique({
          where: { id: input.id },
          include: { cube: { select: { ownerId: true } } },
        });

        if (!report) throw new TRPCError({ code: 'NOT_FOUND' });

        // Only the cube owner can delete reports
        if (report.cube.ownerId !== ctx.session.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });
        }

        await ctx.db.playtestReport.delete({ where: { id: input.id } });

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
