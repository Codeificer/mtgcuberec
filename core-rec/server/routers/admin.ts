import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, adminProcedure, publicProcedure } from '@/server/trpc';
import { cache, cacheKeys } from '@/lib/redis';
import { BugReportStatus, FeatureRequestStatus } from '@prisma/client';
import { runAbuseStrategies, type UserActivitySnapshot } from '@/lib/abuse-strategies';
import { listStrategies } from '@/lib/strategies/draft-strategies/index';
import { listDeckStrategies } from '@/lib/strategies/deck-strategies/index';
import { listCubeStrategies } from '@/lib/strategies/cube-strategies/index';
import { listReplacementStrategies } from '@/lib/strategies/replacement-strategies/index';

export const adminRouter = createTRPCRouter({

  // ── Featured cubes ──────────────────────────────────────────────────────────

  /** Set or unset the featured flag on a cube. */
  featureCube: adminProcedure
    .input(z.object({ id: z.string(), featured: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const cube = await ctx.db.cube.update({
        where: { id: input.id },
        data: {
          featured: input.featured,
          featuredAt: input.featured ? new Date() : null,
        },
        select: { id: true, name: true, featured: true, featuredAt: true },
      });
      await cache.del(cacheKeys.cube(input.id));
      return cube;
    }),

  /** All currently featured cubes (admin view). */
  getFeaturedCubes: adminProcedure
    .query(async ({ ctx }) => {
      return ctx.db.cube.findMany({
        where: { featured: true },
        orderBy: { featuredAt: 'desc' },
        select: {
          id: true,
          name: true,
          slug: true,
          coverImage: true,
          format: true,
          powerLevel: true,
          size: true,
          featured: true,
          featuredAt: true,
          owner: { select: { id: true, name: true, slug: true } },
          _count: { select: { cards: true, favorites: true } },
        },
      });
    }),

  /** Search cubes to find one to feature (by name, returns first 20). */
  searchCubesAdmin: adminProcedure
    .input(z.object({ query: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cube.findMany({
        where: {
          visibility: 'PUBLIC',
          name: { contains: input.query, mode: 'insensitive' },
        },
        take: 20,
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          slug: true,
          coverImage: true,
          format: true,
          powerLevel: true,
          featured: true,
          owner: { select: { id: true, name: true } },
        },
      });
    }),

  // ── Featured articles ───────────────────────────────────────────────────────

  /** Pin an article from Strapi to the homepage. */
  pinArticle: adminProcedure
    .input(z.object({
      strapiId: z.string(),
      title: z.string(),
      slug: z.string(),
      summary: z.string().optional(),
      coverImage: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.featuredArticle.upsert({
        where: { strapiId: input.strapiId },
        update: { title: input.title, slug: input.slug, summary: input.summary ?? null, coverImage: input.coverImage ?? null, pinnedAt: new Date() },
        create: { strapiId: input.strapiId, title: input.title, slug: input.slug, summary: input.summary ?? null, coverImage: input.coverImage ?? null },
      });
    }),

  /** Unpin an article from the homepage. */
  unpinArticle: adminProcedure
    .input(z.object({ strapiId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.featuredArticle.delete({ where: { strapiId: input.strapiId } });
      return { success: true };
    }),

  /** Currently pinned articles (admin view). */
  getPinnedArticles: adminProcedure
    .query(async ({ ctx }) => {
      return ctx.db.featuredArticle.findMany({ orderBy: { pinnedAt: 'desc' } });
    }),

  // ── Public homepage data ────────────────────────────────────────────────────

  /** Public: homepage featured content (no auth required). */
  getHomepageFeatures: publicProcedure
    .query(async ({ ctx }) => {
      const [cubes, articles] = await Promise.all([
        ctx.db.cube.findMany({
          where: { featured: true, visibility: 'PUBLIC' },
          orderBy: { featuredAt: 'desc' },
          take: 6,
          select: {
            id: true,
            name: true,
            slug: true,
            coverImage: true,
            description: true,
            format: true,
            powerLevel: true,
            size: true,
            visibility: true,
            featured: true,
            featuredAt: true,
            owner: { select: { id: true, name: true, slug: true } },
            _count: { select: { cards: true, favorites: true } },
            cards: {
              where: { imageUrl: { not: null } },
              select: { imageUrl: true, isKeyCard: true, name: true },
              orderBy: [{ isKeyCard: 'desc' }, { position: 'asc' }],
              take: 8,
            },
          },
        }),
        ctx.db.featuredArticle.findMany({ orderBy: { pinnedAt: 'desc' }, take: 4 }),
      ]);
      return { cubes, articles };
    }),

  // ── User management ─────────────────────────────────────────────────────────

  /** Set a user's role. */
  setUserRole: adminProcedure
    .input(z.object({
      userId: z.string(),
      role: z.enum(['USER', 'ADMIN', 'MODERATOR']),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.user.update({
        where: { id: input.userId },
        data: { role: input.role },
        select: { id: true, name: true, email: true, role: true },
      });
    }),

  /** List all users (admin). */
  listUsers: adminProcedure
    .input(z.object({ query: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.user.findMany({
        where: input.query ? {
          OR: [
            { name: { contains: input.query, mode: 'insensitive' } },
            { email: { contains: input.query, mode: 'insensitive' } },
          ],
        } : undefined,
        take: 50,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, name: true, email: true, role: true, createdAt: true, image: true,
          bannedAt: true, hiddenAt: true, commentsHiddenAt: true,
          abuseFlaggedAt: true, abuseNotes: true,
          _count: { select: { cubes: true, comments: true, bugReports: true, draftSessions: true, inspirationBoards: true } },
        },
      });
    }),

  /** Get a single user with their activity counts, cubes list, and computed abuse signals. */
  getUserWithStats: adminProcedure
    .input(z.object({ userId: z.string() }))
    .query(async ({ ctx, input }) => {
      const user = await ctx.db.user.findUnique({
        where: { id: input.userId },
        select: {
          id: true, name: true, email: true, phone: true, role: true,
          createdAt: true, image: true, slug: true,
          bannedAt: true, hiddenAt: true, commentsHiddenAt: true,
          abuseFlaggedAt: true, abuseNotes: true,
          cubes: {
            select: { id: true, name: true, slug: true, moderationHidden: true, visibility: true },
            orderBy: { createdAt: 'desc' },
          },
          _count: {
            select: {
              cubes: true, comments: true, bugReports: true,
              draftSessions: true, inspirationBoards: true, sessions: true,
            },
          },
        },
      });
      if (!user) return null;

      const now = Date.now();
      const ageHours = (now - user.createdAt.getTime()) / 3_600_000;
      const snap: UserActivitySnapshot = {
        cubeCount: user._count.cubes,
        commentCount: user._count.comments,
        bugReportCount: user._count.bugReports,
        draftSessionCount: user._count.draftSessions,
        inspirationBoardCount: user._count.inspirationBoards,
        accountAgeHours: ageHours,
        noContactInfo: !user.email && !user.phone,
        sessionCount: user._count.sessions,
      };
      return { ...user, abuseSignals: runAbuseStrategies(snap) };
    }),

  /**
   * Apply a moderation action to a user.
   * action: 'ban' | 'unban' | 'hide' | 'unhide' | 'hide-comments' | 'unhide-comments'
   *         | 'flag' | 'unflag' | 'hide-cube' | 'hide-all-cubes' | 'unhide-all-cubes'
   *         | 'update-notes'
   */
  modAction: adminProcedure
    .input(z.object({
      userId: z.string(),
      action: z.enum([
        'ban', 'unban',
        'hide', 'unhide',
        'hide-comments', 'unhide-comments',
        'flag', 'unflag',
        'hide-cube', 'hide-all-cubes', 'unhide-all-cubes',
        'update-notes',
      ]),
      cubeId: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { userId, action } = input;
      const now = new Date();

      switch (action) {
        case 'ban':
          await ctx.db.user.update({ where: { id: userId }, data: { bannedAt: now } });
          break;
        case 'unban':
          await ctx.db.user.update({ where: { id: userId }, data: { bannedAt: null } });
          break;
        case 'hide':
          await ctx.db.user.update({ where: { id: userId }, data: { hiddenAt: now } });
          break;
        case 'unhide':
          await ctx.db.user.update({ where: { id: userId }, data: { hiddenAt: null } });
          break;
        case 'hide-comments':
          await ctx.db.user.update({ where: { id: userId }, data: { commentsHiddenAt: now } });
          break;
        case 'unhide-comments':
          await ctx.db.user.update({ where: { id: userId }, data: { commentsHiddenAt: null } });
          break;
        case 'flag':
          await ctx.db.user.update({ where: { id: userId }, data: { abuseFlaggedAt: now } });
          break;
        case 'unflag':
          await ctx.db.user.update({ where: { id: userId }, data: { abuseFlaggedAt: null } });
          break;
        case 'hide-cube':
          if (!input.cubeId) throw new Error('cubeId required for hide-cube');
          await ctx.db.cube.update({
            where: { id: input.cubeId },
            data: { moderationHidden: true, moderationHiddenAt: now },
          });
          await cache.del(cacheKeys.cube(input.cubeId));
          break;
        case 'hide-all-cubes':
          await ctx.db.cube.updateMany({
            where: { ownerId: userId },
            data: { moderationHidden: true, moderationHiddenAt: now },
          });
          // Bust individual cube cache entries
          const hiddenCubes = await ctx.db.cube.findMany({ where: { ownerId: userId }, select: { id: true } });
          await Promise.all(hiddenCubes.map((c) => cache.del(cacheKeys.cube(c.id))));
          break;
        case 'unhide-all-cubes':
          await ctx.db.cube.updateMany({
            where: { ownerId: userId },
            data: { moderationHidden: false, moderationHiddenAt: null },
          });
          const unhiddenCubes = await ctx.db.cube.findMany({ where: { ownerId: userId }, select: { id: true } });
          await Promise.all(unhiddenCubes.map((c) => cache.del(cacheKeys.cube(c.id))));
          break;
        case 'update-notes':
          await ctx.db.user.update({ where: { id: userId }, data: { abuseNotes: input.notes ?? null } });
          break;
      }
      return { ok: true };
    }),

  /** Return users that have at least one abuse signal or are already flagged/banned. */
  listFlaggedUsers: adminProcedure
    .query(async ({ ctx }) => {
      const users = await ctx.db.user.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, name: true, email: true, role: true, createdAt: true, image: true,
          bannedAt: true, hiddenAt: true, commentsHiddenAt: true,
          abuseFlaggedAt: true, abuseNotes: true,
          _count: { select: { cubes: true, comments: true, bugReports: true, draftSessions: true, inspirationBoards: true, sessions: true } },
        },
      });

      return users
        .map((user) => {
          const now = Date.now();
          const ageHours = (now - user.createdAt.getTime()) / 3_600_000;
          const snap: UserActivitySnapshot = {
            cubeCount: user._count.cubes,
            commentCount: user._count.comments,
            bugReportCount: user._count.bugReports,
            draftSessionCount: user._count.draftSessions,
            inspirationBoardCount: user._count.inspirationBoards,
            accountAgeHours: ageHours,
            noContactInfo: !user.email,
            sessionCount: user._count.sessions,
          };
          const signals = runAbuseStrategies(snap);
          return { ...user, abuseSignals: signals };
        })
        .filter((u) => u.abuseSignals.length > 0 || u.abuseFlaggedAt || u.bannedAt)
        .sort((a, b) => {
          // Sort: high signals first, then by signal count
          const aHigh = a.abuseSignals.filter((s) => s.severity === 'high').length;
          const bHigh = b.abuseSignals.filter((s) => s.severity === 'high').length;
          if (bHigh !== aHigh) return bHigh - aHigh;
          return b.abuseSignals.length - a.abuseSignals.length;
        });
    }),

  // ── Bug reports ─────────────────────────────────────────────────────────────

  /** List all bug reports with optional status filter. */
  listBugReports: adminProcedure
    .input(z.object({
      status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'WONT_FIX']).optional(),
    }))
    .query(async ({ ctx, input }) => {
      return ctx.db.bugReport.findMany({
        where: input.status ? { status: input.status as BugReportStatus } : undefined,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          description: true,
          status: true,
          reporterUserId: true,
          reporterName: true,
          reporterEmail: true,
          url: true,
          pathname: true,
          sessionSnapshot: true,
          contactMethod: true,
          contactEmail: true,
          contactPhone: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    }),

  /** Update the status of a bug report, optionally attaching a message. */
  updateBugReportStatus: adminProcedure
    .input(z.object({
      id: z.string(),
      status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'WONT_FIX']),
      message: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const report = await ctx.db.bugReport.update({
        where: { id: input.id },
        data: { status: input.status as BugReportStatus },
        select: { id: true, status: true },
      });
      if (input.message?.trim()) {
        await ctx.db.bugReportMessage.create({
          data: {
            bugReportId: input.id,
            body: input.message.trim(),
            fromAdmin: true,
          },
        });
      }
      return report;
    }),

  /** List all messages for a bug report. */
  getBugReportMessages: adminProcedure
    .input(z.object({ bugReportId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.bugReportMessage.findMany({
        where: { bugReportId: input.bugReportId },
        orderBy: { sentAt: 'asc' },
      });
    }),

  /** Send an admin message on a bug report (persists + triggers email). */
  sendBugReportMessage: adminProcedure
    .input(z.object({
      bugReportId: z.string(),
      body: z.string().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.bugReportMessage.create({
        data: {
          bugReportId: input.bugReportId,
          body: input.body.trim(),
          fromAdmin: true,
        },
      });
    }),

  // ── Feature requests ────────────────────────────────────────────────────────

  /** List all feature requests with optional status filter. */
  listFeatureRequests: adminProcedure
    .input(z.object({
      status: z.enum(['NEW', 'UNDER_REVIEW', 'PLANNED', 'DONE', 'WONT_DO']).optional(),
    }))
    .query(async ({ ctx, input }) => {
      return ctx.db.featureRequest.findMany({
        where: input.status ? { status: input.status as FeatureRequestStatus } : undefined,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          summary: true,
          messages: true,
          status: true,
          requesterName: true,
          requesterEmail: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    }),

  /** Update the status of a feature request. */
  updateFeatureRequestStatus: adminProcedure
    .input(z.object({
      id: z.string(),
      status: z.enum(['NEW', 'UNDER_REVIEW', 'PLANNED', 'DONE', 'WONT_DO']),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.featureRequest.update({
        where: { id: input.id },
        data: { status: input.status as FeatureRequestStatus },
        select: { id: true, status: true },
      });
    }),

  // ── Strategy registry ───────────────────────────────────────────────────────

  /**
   * Return all strategies across all 4 types, each version enriched with its
   * live DB config (isDefault, isEnabled).  Grouped by type → family.
   */
  listAllStrategies: adminProcedure.query(async ({ ctx }) => {
    const allMeta = [
      ...listStrategies().map(e => e.meta),
      ...listDeckStrategies().map(e => e.meta),
      ...listCubeStrategies().map(e => e.meta),
      ...listReplacementStrategies().map(e => e.meta),
    ];

    // Fetch all saved configs in one query
    const configs = await ctx.db.strategyConfig.findMany();
    const configMap = new Map(configs.map(c => [c.key, c]));

    // Enrich each meta with live DB config (defaults: isDefault=false, isEnabled=true)
    const enriched = allMeta.map(m => ({
      ...m,
      isDefault: configMap.get(m.key)?.isDefault ?? false,
      isEnabled: configMap.get(m.key)?.isEnabled ?? true,
    }));

    // Group by strategyType → family
    const byType = new Map<string, Map<string, typeof enriched>>();
    for (const m of enriched) {
      if (!byType.has(m.strategyType)) byType.set(m.strategyType, new Map());
      const families = byType.get(m.strategyType)!;
      if (!families.has(m.family)) families.set(m.family, []);
      families.get(m.family)!.push(m);
    }

    const TYPE_ORDER = ['draft', 'deck', 'cube', 'replacement'] as const;
    return TYPE_ORDER.map(type => ({
      type,
      families: [...(byType.get(type)?.entries() ?? [])]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([family, versions]) => ({ family, versions })),
    }));
  }),

  /**
   * Set a strategy version as the default for its family.
   * Clears the isDefault flag on all other versions in the same family first.
   */
  setStrategyDefault: adminProcedure
    .input(z.object({
      key:          z.string().max(80),
      strategyType: z.string().max(40),
      family:       z.string().max(80),
    }))
    .mutation(async ({ ctx, input }) => {
      // Clear existing defaults in the family
      await ctx.db.strategyConfig.updateMany({
        where: { family: input.family, strategyType: input.strategyType, isDefault: true },
        data:  { isDefault: false },
      });
      // Upsert the chosen version as default
      await ctx.db.strategyConfig.upsert({
        where:  { key: input.key },
        create: { key: input.key, strategyType: input.strategyType, family: input.family, isDefault: true, isEnabled: true },
        update: { isDefault: true },
      });
      return { key: input.key };
    }),

  /**
   * Toggle isEnabled on a strategy version.
   * The default version cannot be disabled.
   */
  setStrategyEnabled: adminProcedure
    .input(z.object({
      key:          z.string().max(80),
      strategyType: z.string().max(40),
      family:       z.string().max(80),
      isEnabled:    z.boolean(),
    }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.strategyConfig.upsert({
        where:  { key: input.key },
        create: { key: input.key, strategyType: input.strategyType, family: input.family, isDefault: false, isEnabled: input.isEnabled },
        update: { isEnabled: input.isEnabled },
      });
      return { key: input.key, isEnabled: input.isEnabled };
    }),

  // ── Strategy tests ──────────────────────────────────────────────────────────

  /**
   * Save a new test case for a strategy family.
   * `input` is the raw strategy input object (serialised JSON).
   */
  saveStrategyTest: adminProcedure
    .input(z.object({
      name:         z.string().min(1).max(200),
      description:  z.string().max(2000).optional(),
      strategyType: z.string().max(40),
      family:       z.string().max(80),
      input:        z.record(z.unknown()),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.strategyTest.create({
        data: {
          name:         input.name,
          description:  input.description ?? null,
          strategyType: input.strategyType,
          family:       input.family,
          input:        input.input as any,
          runs:         [],
        },
      });
    }),

  /**
   * List saved tests for a strategy family.
   */
  listStrategyTests: adminProcedure
    .input(z.object({
      strategyType: z.string().max(40),
      family:       z.string().max(80),
    }))
    .query(async ({ ctx, input }) => {
      return ctx.db.strategyTest.findMany({
        where:   { strategyType: input.strategyType, family: input.family },
        orderBy: { createdAt: 'desc' },
      });
    }),

  /**
   * Delete a saved test.
   */
  deleteStrategyTest: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.strategyTest.delete({ where: { id: input.id } });
      return { success: true };
    }),

  /**
   * Run a saved test against one or more strategy versions and append the
   * results to the test's `runs` array.
   *
   * Currently supports strategyType = 'replacement'.
   * Returns the updated runs array so the UI can show results immediately.
   */
  runStrategyTest: adminProcedure
    .input(z.object({
      testId:        z.string().cuid(),
      strategyKeys:  z.array(z.string().max(80)).min(1).max(10),
    }))
    .mutation(async ({ ctx, input }) => {
      const test = await ctx.db.strategyTest.findUnique({ where: { id: input.testId } });
      if (!test) throw new TRPCError({ code: 'NOT_FOUND', message: 'Test not found' });

      if (test.strategyType !== 'replacement') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: `Live test execution is only supported for replacement strategies.` });
      }

      // Parse the saved input
      const saved = test.input as any;
      const ctx2  = { target: saved.target, cubeCards: saved.cubeCards ?? [], candidates: saved.candidates ?? [] };
      const limit  = saved.limit ?? 20;

      const { resolveReplacementStrategy } = await import('@/lib/strategies/replacement-strategies/index');

      const newRunEntries = input.strategyKeys.map(key => {
        const fn = resolveReplacementStrategy(key);
        const ranked = fn(ctx2, limit);
        return {
          strategyKey: key,
          ranAt:       new Date().toISOString(),
          results:     ranked.map((c, i) => ({ scryfallId: c.scryfallId, name: c.name, rank: i + 1 })),
        };
      });

      const existingRuns = (test.runs as any[]) ?? [];
      const updatedRuns  = [...existingRuns, ...newRunEntries];

      await ctx.db.strategyTest.update({
        where: { id: input.testId },
        data:  { runs: updatedRuns as any },
      });

      return { runs: updatedRuns };
    }),

  /**
   * Persist a completed A/B run into a saved test's `runs` array.
   *
   * Each run entry shape:
   *   { runId, strategyKey, ranAt, verdicts: { [scryfallId]: 'good'|'bad'|null }, winnerKey?: string|'tie', score: { good, bad } }
   *
   * If a run with the same runId already exists it is replaced (idempotent).
   */
  saveTestRun: adminProcedure
    .input(z.object({
      testId:      z.string().cuid(),
      runId:       z.string().max(100),          // client-generated stable id, e.g. `${strategyKey}-${isoDate}`
      strategyKey: z.string().max(80),
      ranAt:       z.string(),
      verdicts:    z.record(z.enum(['good', 'bad']).nullable()),
      winnerKey:   z.string().max(80).nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const test = await ctx.db.strategyTest.findUnique({ where: { id: input.testId } });
      if (!test) throw new TRPCError({ code: 'NOT_FOUND', message: 'Test not found' });

      const entries = Object.values(input.verdicts);
      const good    = entries.filter(v => v === 'good').length;
      const bad     = entries.filter(v => v === 'bad').length;

      const newEntry = {
        runId:       input.runId,
        strategyKey: input.strategyKey,
        ranAt:       input.ranAt,
        verdicts:    input.verdicts,
        winnerKey:   input.winnerKey ?? null,
        score:       { good, bad },
      };

      const existingRuns = (test.runs as any[]) ?? [];
      // Replace existing run with same runId, or append
      const updatedRuns = existingRuns.some((r: any) => r.runId === input.runId)
        ? existingRuns.map((r: any) => r.runId === input.runId ? newEntry : r)
        : [...existingRuns, newEntry];

      await ctx.db.strategyTest.update({
        where: { id: input.testId },
        data:  { runs: updatedRuns as any },
      });

      return { run: newEntry };
    }),

  /**
   * Batch-run all saved tests for a strategy family against one or more
   * strategy keys. Returns each test with its computed result list so the
   * UI can render them side-by-side and apply "pre-mark from losers" logic.
   *
   * Pre-mark logic: for each test, look at the most recent run for each
   * strategyKey. If a card was marked 'bad' in a previous version's run,
   * pre-populate it as 'bad' on the newer version column. Cards marked 'good'
   * on older versions are pre-marked 'good' on new versions too.
   */
  batchRunTests: adminProcedure
    .input(z.object({
      strategyType: z.string().max(40),
      family:       z.string().max(80),
      strategyKeys: z.array(z.string().max(80)).min(1).max(10),
      /** Restrict to specific test IDs. Omit to run all tests for the family. */
      testIds:      z.array(z.string().cuid()).optional(),
      limit:        z.number().int().min(1).max(24).default(12),
    }))
    .mutation(async ({ ctx, input }) => {
      const tests = await ctx.db.strategyTest.findMany({
        where: {
          strategyType: input.strategyType,
          family:       input.family,
          ...(input.testIds?.length ? { id: { in: input.testIds } } : {}),
        },
        orderBy: { createdAt: 'asc' },
      });

      if (input.strategyType !== 'replacement') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Batch run only supports replacement strategies.' });
      }

      const { resolveReplacementStrategy } = await import('@/lib/strategies/replacement-strategies/index');

      const results = await Promise.all(tests.map(async test => {
        const saved = test.input as any;
        const ctx2  = { target: saved.target, cubeCards: saved.cubeCards ?? [], candidates: saved.candidates ?? [] };

        // Run each strategy key
        const perKey = input.strategyKeys.map(key => {
          const fn     = resolveReplacementStrategy(key);
          const ranked = fn(ctx2, input.limit);
          return { key, cards: ranked.map((c: any, i: number) => ({ scryfallId: c.scryfallId, name: c.name, rank: i + 1, imageUrl: c.imageUrl ?? null })) };
        });

        // Build pre-mark verdicts: union of all previous run verdicts for the card
        // A card is pre-marked 'bad' on a new version if any prior run marked it 'bad',
        // and pre-marked 'good' if a prior run marked it 'good' (good wins over bad).
        const existingRuns = (test.runs as any[]) ?? [];
        type V = 'good' | 'bad' | null;
        const priorVerdictMap: Record<string, V> = {};
        for (const run of existingRuns) {
          if (!run.verdicts) continue;
          for (const [sid, v] of Object.entries(run.verdicts as Record<string, V>)) {
            if (v === 'good') priorVerdictMap[sid] = 'good';
            else if (v === 'bad' && priorVerdictMap[sid] !== 'good') priorVerdictMap[sid] = 'bad';
          }
        }

        // For each key, seed verdicts from priorVerdictMap for cards that appear in the results
        const seededVerdicts: Record<string, Record<string, V>> = {};
        for (const { key, cards } of perKey) {
          seededVerdicts[key] = {};
          for (const c of cards) {
            const pv = priorVerdictMap[c.scryfallId];
            if (pv) seededVerdicts[key][c.scryfallId] = pv;
          }
        }

        return {
          testId:         test.id,
          testName:       test.name,
          testDescription: test.description,
          targetCard:     saved.target,
          cubeId:         saved.cubeId ?? null,
          perKey,
          seededVerdicts,
          priorRuns:      existingRuns,
        };
      }));

      return { results };
    }),

  /**
   * Run a live visual A/B test: given a real card (by scryfallId) and a list
   * of strategy keys, return the top N results per strategy with full card data
   * (including imageUrl) so the UI can render them visually side-by-side.
   */
  compareStrategyVersions: adminProcedure
    .input(z.object({
      scryfallId:   z.string().uuid(),
      strategyKeys: z.array(z.string().max(80)).min(1).max(10),
      limit:        z.number().int().min(1).max(24).default(8),
    }))
    .query(async ({ ctx, input }) => {
      const { resolveReplacementStrategy } = await import('@/lib/strategies/replacement-strategies/index');

      // Load the target card
      const target = await ctx.db.cardCache.findUnique({
        where:  { scryfallId: input.scryfallId },
        select: {
          scryfallId: true, name: true, manaCost: true, cmc: true,
          colors: true, colorIdentity: true, type: true, oracleText: true,
          rarity: true, set: true, imageUrl: true, previewImageUrl: true, prices: true,
        },
      });
      if (!target) throw new TRPCError({ code: 'NOT_FOUND', message: 'Card not found in card cache' });

      // Build candidate pool (same logic as cubes.getReplacements, no cube context)
      const isLand     = (target.type as string).toLowerCase().includes('land');
      const isCreature = (target.type as string).toLowerCase().includes('creature');
      const typeFilter: any = isLand
        ? { type: { contains: 'Land',     mode: 'insensitive' } }
        : isCreature
          ? { type: { contains: 'Creature', mode: 'insensitive' } }
          : { NOT: [{ type: { contains: 'Land', mode: 'insensitive' } }, { type: { contains: 'Token', mode: 'insensitive' } }] };

      const candidates = await ctx.db.cardCache.findMany({
        where: {
          scryfallId: { not: input.scryfallId },
          ...typeFilter,
          NOT: [
            { type: { contains: 'Token',      mode: 'insensitive' } },
            { type: { contains: 'Art Series', mode: 'insensitive' } },
          ],
        },
        select: {
          scryfallId: true, name: true, manaCost: true, cmc: true,
          colors: true, colorIdentity: true, type: true, oracleText: true,
          rarity: true, set: true, imageUrl: true, previewImageUrl: true, prices: true,
        },
        take: 2000,
      });

      const ctx2 = { target, cubeCards: [] as any[], candidates };

      const results = input.strategyKeys.map(key => {
        const fn     = resolveReplacementStrategy(key);
        const ranked = fn(ctx2 as any, input.limit);
        return { strategyKey: key, cards: ranked };
      });

      return { target, results };
    }),

  /**
   * Analytics for a strategy family's A/B test runs.
   */
  getStrategyAnalytics: adminProcedure
    .input(z.object({
      strategyType: z.string().max(40),
      family:       z.string().max(80),
    }))
    .query(async ({ ctx, input }) => {
      const tests = await ctx.db.strategyTest.findMany({
        where:   { strategyType: input.strategyType, family: input.family },
        orderBy: { createdAt: 'asc' },
      });

      const keySet = new Set<string>();
      for (const t of tests)
        for (const r of (t.runs as any[]))
          if (r.strategyKey) keySet.add(r.strategyKey);
      const keys = [...keySet];

      const wins:      Record<string, number> = {};
      const losses:    Record<string, number> = {};
      const ties:      Record<string, number> = {};
      const goodTotal: Record<string, number> = {};
      const badTotal:  Record<string, number> = {};
      const runCount:  Record<string, number> = {};
      for (const k of keys) wins[k] = losses[k] = ties[k] = goodTotal[k] = badTotal[k] = runCount[k] = 0;

      const scoreTimeline: { ranAt: string; strategyKey: string; good: number; bad: number; winnerKey: string | null }[] = [];

      const testSummaries = tests.map(t => {
        const runs    = (t.runs as any[]) ?? [];
        const lastRun = runs.at(-1);
        return {
          testId:      t.id,
          testName:    t.name,
          description: t.description,
          targetName:  (t.input as any)?.target?.name ?? null,
          targetImage: (t.input as any)?.target?.imageUrl ?? null,
          runCount:    runs.length,
          lastRanAt:   lastRun?.ranAt ?? null,
          lastWinner:  lastRun?.winnerKey ?? null,
          lastScores:  runs.reduce((acc: Record<string, { good: number; bad: number }>, r: any) => {
            if (r.strategyKey && r.score) acc[r.strategyKey] = r.score;
            return acc;
          }, {}),
        };
      });

      for (const t of tests) {
        for (const r of (t.runs as any[])) {
          const k = r.strategyKey as string;
          if (!k) continue;
          runCount[k]  = (runCount[k]  ?? 0) + 1;
          goodTotal[k] = (goodTotal[k] ?? 0) + (r.score?.good ?? 0);
          badTotal[k]  = (badTotal[k]  ?? 0) + (r.score?.bad  ?? 0);
          if (r.winnerKey === k)                                          wins[k]   = (wins[k]   ?? 0) + 1;
          else if (r.winnerKey === 'tie')                                 ties[k]   = (ties[k]   ?? 0) + 1;
          else if (r.winnerKey !== null && r.winnerKey !== undefined)     losses[k] = (losses[k] ?? 0) + 1;
          scoreTimeline.push({ ranAt: r.ranAt, strategyKey: k, good: r.score?.good ?? 0, bad: r.score?.bad ?? 0, winnerKey: r.winnerKey ?? null });
        }
      }
      scoreTimeline.sort((a, b) => a.ranAt.localeCompare(b.ranAt));

      const perKey = keys.map(k => ({
        key:       k,
        runs:      runCount[k]  ?? 0,
        wins:      wins[k]      ?? 0,
        ties:      ties[k]      ?? 0,
        losses:    losses[k]    ?? 0,
        goodTotal: goodTotal[k] ?? 0,
        badTotal:  badTotal[k]  ?? 0,
        winRate:   runCount[k]  ? Math.round(((wins[k] ?? 0) / runCount[k]) * 100) : 0,
      }));

      return { keys, perKey, scoreTimeline, testSummaries, testCount: tests.length };
    }),

});