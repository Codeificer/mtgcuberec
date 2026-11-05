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
import { adsRouter } from '@/server/routers/ads';
import { notificationsRouter } from '@/server/routers/notifications';
import { leaguesRouter } from '@/server/routers/leagues';
import { tournamentsRouter } from '@/server/routers/tournaments';
import { achievementsRouter } from '@/server/routers/achievements';
import { wishlistsRouter } from '@/server/routers/wishlists';
import { changesRouter } from '@/server/routers/changes';
import { socialRouter } from '@/server/routers/social';
import { draftAnalyticsRouter } from '@/server/routers/draftanalytics';
import { archetypeHeatmapRouter } from '@/server/routers/archetypeheatmap';
import { cardPerformanceRouter } from '@/server/routers/cardperformance';
import { collectionRouter } from '@/server/routers/collection';
import { shoppingRouter } from '@/server/routers/shopping';
import { referralsRouter } from '@/server/routers/referrals';
import { auditsRouter } from '@/server/routers/audits';
import { setImpactRouter } from '@/server/routers/setImpact';
import { snapshotsRouter, p1p1Router } from '@/server/routers/snapshotsAndP1P1';
import { themesRouter } from '@/server/routers/themes';
import { cubeReportsRouter } from '@/server/routers/cubeReports';
import { cubeGamesRouter } from '@/server/routers/cubeGames';
import { videoRouter } from '@/server/routers/video';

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
  ads: adsRouter,
  notifications: notificationsRouter,
  leagues: leaguesRouter,
  tournaments: tournamentsRouter,
  achievements: achievementsRouter,
  wishlists: wishlistsRouter,
  changes: changesRouter,
  social: socialRouter,
  draftAnalytics: draftAnalyticsRouter,
  archetypeHeatmap: archetypeHeatmapRouter,
  cardPerformance: cardPerformanceRouter,
  collection: collectionRouter,
  shopping: shoppingRouter,
  referrals: referralsRouter,
  audits: auditsRouter,
  setImpact: setImpactRouter,
  snapshots: snapshotsRouter,
  p1p1: p1p1Router,
  themes: themesRouter,
  cubeReports: cubeReportsRouter,
  cubeGames: cubeGamesRouter,
  video: videoRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;
