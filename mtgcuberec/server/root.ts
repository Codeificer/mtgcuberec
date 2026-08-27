import { createTRPCRouter } from '@/server/trpc';
import { authRouter } from '@/server/routers/auth';
import { cubesRouter, cubeListsRouter } from '@/server/routers/cubes';
import { cardsRouter } from '@/server/routers/cards';
import { draftsRouter } from '@/server/routers/drafts';
import { usersRouter } from '@/server/routers/users';
import { communityRouter } from '@/server/routers/community';
import { analyticsRouter } from '@/server/routers/analytics';
import { nodebbRouter } from '@/server/routers/nodebb';
import { adminRouter } from '@/server/routers/admin';
import { listsRouter } from '@/server/routers/lists';
import { emailRouter } from '@/server/routers/email';

/**
 * This is the primary router for your server.
 *
 * All routers added in /server/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  auth: authRouter,
  cubes: cubesRouter,
  cubeLists: cubeListsRouter,
  cards: cardsRouter,
  drafts: draftsRouter,
  users: usersRouter,
  community: communityRouter,
  analytics: analyticsRouter,
  nodebb: nodebbRouter,
  admin: adminRouter,
  lists: listsRouter,
  email: emailRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;
