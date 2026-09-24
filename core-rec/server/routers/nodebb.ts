import { z } from 'zod';
import { createTRPCRouter, publicProcedure } from '@/server/trpc';
import {
  getCategories,
  getRecentTopics,
  getPopularTopics,
  getRecentPosts,
} from '@/lib/nodebb';

export const nodebbRouter = createTRPCRouter({
  /** List all forum categories */
  categories: publicProcedure.query(async () => {
    return getCategories();
  }),

  /** Recent topics — newest first */
  recentTopics: publicProcedure
    .input(z.object({ page: z.number().min(1).default(1) }).default({}))
    .query(async ({ input }) => {
      return getRecentTopics(input.page);
    }),

  /** Popular topics for a given time window */
  popularTopics: publicProcedure
    .input(
      z
        .object({ term: z.enum(['daily', 'weekly', 'monthly']).default('weekly') })
        .default({}),
    )
    .query(async ({ input }) => {
      return getPopularTopics(input.term);
    }),

  /** Recent posts feed */
  recentPosts: publicProcedure
    .input(z.object({ page: z.number().min(1).default(1) }).default({}))
    .query(async ({ input }) => {
      return getRecentPosts(input.page);
    }),
});
