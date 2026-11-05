/**
 * server/routers/setImpact.ts
 *
 * tRPC router for Set-Release Impact Reports (spec §13).
 *
 * Procedures:
 *   setImpact.listForCube          — paginated report index for a cube
 *   setImpact.getReport            — full report with recommendations
 *   setImpact.updateDecision       — set one recommendation decision
 *   setImpact.bulkUpdateDecisions  — shortlist/dismiss multiple recommendations
 *   setImpact.createDraftUpdate    — create idempotent draft CubeUpdate from selections
 *   setImpact.regenerate           — queue a new report revision (rate-limited)
 *   setImpact.getPreferences       — resolve global + per-cube preferences
 *   setImpact.updatePreferences    — update global or per-cube preferences
 *   setImpact.markOpened           — record first open
 *   setImpact.adminListFailures    — admin: operational failure list
 *   setImpact.adminRetry           — admin: requeue failed reports
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure, adminProcedure } from '@/server/trpc';
import { DEFAULT_SET_IMPACT_STRATEGY } from '@/lib/strategies/set-update';

// ---------------------------------------------------------------------------
// Shared auth helpers
// ---------------------------------------------------------------------------

/** Resolve a cube by id/slug and verify the calling user has at least view access. */
async function resolveCubeWithAccess(
  db: any,
  cubeId: string,
  userId: string,
): Promise<{ cube: any; isOwner: boolean; isEditor: boolean }> {
  const cube = await db.cube.findFirst({
    where: { OR: [{ id: cubeId }, { slug: cubeId }] },
    select: {
      id: true,
      ownerId: true,
      status: true,
      archivedAt: true,
      visibility: true,
      collaborators: { select: { userId: true, role: true } },
    },
  });
  if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found.' });

  const isOwner = cube.ownerId === userId;
  const collaborator = cube.collaborators.find((c: any) => c.userId === userId);
  const isEditor = isOwner || (!!collaborator && collaborator.role === 'editor');
  const isViewer = isOwner || !!collaborator;

  if (!isViewer) {
    // Public cubes allow viewing, but impact reports are always private
    throw new TRPCError({ code: 'FORBIDDEN', message: 'You do not have access to this cube\'s impact reports.' });
  }

  return { cube: { ...cube, id: cube.id }, isOwner, isEditor };
}

/** Verify a report belongs to the given cube. */
async function resolveReport(db: any, reportId: string, cubeId: string) {
  const report = await db.cubeSetImpactReport.findFirst({
    where: { id: reportId, cubeId },
  });
  if (!report) throw new TRPCError({ code: 'NOT_FOUND', message: 'Report not found.' });
  return report;
}

// ---------------------------------------------------------------------------
// Preference resolution
// ---------------------------------------------------------------------------

const DEFAULT_PREFS = {
  enabled: true,
  inAppEnabled: true,
  emailFrequency: 'OFF',
  minFitScore: 65,
  minConfidence: 0.60,
  maxResults: 10,
  maxCardPrice: null as null | number,
  includeSupplemental: false,
  includeDigital: false,
};

// ---------------------------------------------------------------------------
// Fingerprint helpers (lightweight, see spec §8.2)
// ---------------------------------------------------------------------------

import { createHash } from 'crypto';

function computeCubeFingerprint(cubeId: string, oracleIds: string[], constraints: object): string {
  const canonical = JSON.stringify({ cubeId, oracleIds: [...oracleIds].sort(), constraints });
  return createHash('sha256').update(canonical).digest('hex').slice(0, 32);
}

function computeSetFingerprint(setCode: string, scryfallIds: string[]): string {
  const canonical = JSON.stringify({ setCode, ids: [...scryfallIds].sort() });
  return createHash('sha256').update(canonical).digest('hex').slice(0, 32);
}

// ---------------------------------------------------------------------------
// Rate-limit store (in-process; sufficient for MVP per spec §12.2)
// ---------------------------------------------------------------------------

const regenerateLimiter = new Map<string, number>(); // key => last timestamp ms
const REGEN_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export const setImpactRouter = createTRPCRouter({

  /** Paginated report index for a cube. */
  listForCube: protectedProcedure
    .input(z.object({
      cubeId: z.string(),
      limit: z.number().int().min(1).max(50).default(20),
      cursor: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      await resolveCubeWithAccess(ctx.db, input.cubeId, ctx.session.user.id);

      // Resolve the real UUID in case a slug was passed
      const cube = await ctx.db.cube.findFirst({
        where: { OR: [{ id: input.cubeId }, { slug: input.cubeId }] },
        select: { id: true },
      });
      const resolvedCubeId = cube!.id;

      const items = await ctx.db.cubeSetImpactReport.findMany({
        where: { cubeId: resolvedCubeId },
        orderBy: [{ createdAt: 'desc' }],
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
        include: {
          cardSet: { select: { code: true, name: true, releasedAt: true, setType: true } },
          _count: { select: { recommendations: true } },
        },
      });

      const hasMore = items.length > input.limit;
      return {
        items: hasMore ? items.slice(0, -1) : items,
        nextCursor: hasMore ? items[items.length - 2]?.id ?? null : null,
      };
    }),

  /** Full report detail with recommendations. */
  getReport: protectedProcedure
    .input(z.object({ cubeId: z.string(), reportId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const { cube } = await resolveCubeWithAccess(ctx.db, input.cubeId, ctx.session.user.id);

      const report = await ctx.db.cubeSetImpactReport.findFirst({
        where: { id: input.reportId, cubeId: cube.id },
        include: {
          cardSet: true,
          recommendations: {
            orderBy: { rank: 'asc' },
          },
        },
      });
      if (!report) throw new TRPCError({ code: 'NOT_FOUND' });

      // Compute stale status on read (lazy)
      const cubeCards = await ctx.db.cubeCard.findMany({
        where: { cubeId: cube.id },
        select: { scryfallId: true, oracleText: true, set: true, colors: true, colorIdentity: true, cmc: true, type: true, rarity: true },
      });
      const currentFingerprint = computeCubeFingerprint(
        cube.id,
        cubeCards.map((c: any) => c.scryfallId),
        {},
      );

      return {
        ...report,
        isStale: report.status === 'READY' && report.cubeFingerprint !== currentFingerprint,
      };
    }),

  /** Set a single recommendation decision. */
  updateDecision: protectedProcedure
    .input(z.object({
      cubeId: z.string(),
      reportId: z.string().cuid(),
      recommendationId: z.string().cuid(),
      decision: z.enum(['NEW', 'SHORTLISTED', 'DISMISSED', 'NOT_RELEVANT']),
      relevanceRating: z.number().int().min(1).max(5).optional(),
      relevanceReason: z.string().max(500).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { cube, isEditor } = await resolveCubeWithAccess(ctx.db, input.cubeId, ctx.session.user.id);
      if (!isEditor) throw new TRPCError({ code: 'FORBIDDEN' });

      await resolveReport(ctx.db, input.reportId, cube.id);

      return ctx.db.cubeSetImpactRecommendation.updateMany({
        where: { id: input.recommendationId, reportId: input.reportId },
        data: {
          decision: input.decision,
          ...(input.relevanceRating != null ? { relevanceRating: input.relevanceRating } : {}),
          ...(input.relevanceReason != null ? { relevanceReason: input.relevanceReason } : {}),
        },
      });
    }),

  /** Bulk shortlist / dismiss recommendations by IDs. */
  bulkUpdateDecisions: protectedProcedure
    .input(z.object({
      cubeId: z.string(),
      reportId: z.string().cuid(),
      updates: z.array(z.object({
        recommendationId: z.string().cuid(),
        decision: z.enum(['NEW', 'SHORTLISTED', 'DISMISSED', 'NOT_RELEVANT']),
      })).min(1).max(50),
    }))
    .mutation(async ({ ctx, input }) => {
      const { cube, isEditor } = await resolveCubeWithAccess(ctx.db, input.cubeId, ctx.session.user.id);
      if (!isEditor) throw new TRPCError({ code: 'FORBIDDEN' });
      await resolveReport(ctx.db, input.reportId, cube.id);

      await ctx.db.$transaction(
        input.updates.map(u =>
          ctx.db.cubeSetImpactRecommendation.updateMany({
            where: { id: u.recommendationId, reportId: input.reportId },
            data: { decision: u.decision },
          })
        )
      );
      return { updated: input.updates.length };
    }),

  /**
   * Create an idempotent draft CubeUpdate from shortlisted recommendations.
   * Does NOT add or remove CubeCard rows — only creates a draft change batch.
   */
  createDraftUpdate: protectedProcedure
    .input(z.object({
      cubeId: z.string(),
      reportId: z.string().cuid(),
      recommendationIds: z.array(z.string().cuid()).min(1).max(50),
      title: z.string().max(200).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { cube, isEditor } = await resolveCubeWithAccess(ctx.db, input.cubeId, ctx.session.user.id);
      if (!isEditor) throw new TRPCError({ code: 'FORBIDDEN' });

      const report = await ctx.db.cubeSetImpactReport.findFirst({
        where: { id: input.reportId, cubeId: cube.id },
        include: { cardSet: { select: { name: true, code: true } } },
      });
      if (!report) throw new TRPCError({ code: 'NOT_FOUND' });

      // Fetch selected recommendations
      const recs = await ctx.db.cubeSetImpactRecommendation.findMany({
        where: { id: { in: input.recommendationIds }, reportId: input.reportId },
      });
      if (recs.length === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'No valid recommendations selected.' });

      // Idempotency: return existing draft update if all recs already converted
      const existingUpdateIds = [...new Set(recs.map((r: any) => r.cubeUpdateId).filter(Boolean))];
      if (existingUpdateIds.length === 1) {
        const existing = await ctx.db.cubeUpdate.findUnique({ where: { id: existingUpdateIds[0] }, include: { changes: true } });
        if (existing) return existing;
      }

      // Fetch add-card info
      const addScryfallIds = recs.map((r: any) => r.addScryfallId);
      const addCards = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: addScryfallIds } },
        select: { scryfallId: true, name: true, imageUrl: true },
      });
      const addCardMap = new Map(addCards.map((c: any) => [c.scryfallId, c]));

      // Build changes
      const changes: any[] = [];
      for (const rec of recs) {
        const addCard = addCardMap.get(rec.addScryfallId);
        if (!addCard) continue;

        changes.push({
          changeType: 'add',
          scryfallId: rec.addScryfallId,
          cardName: addCard.name,
          imageUrl: addCard.imageUrl ?? undefined,
          reason: `Set impact report: ${report.cardSet?.name ?? report.setCode} (revision ${report.revision})`,
        });

        if (rec.suggestedCutScryfallId) {
          const cutCard = await ctx.db.cardCache.findUnique({
            where: { scryfallId: rec.suggestedCutScryfallId },
            select: { name: true, imageUrl: true },
          });
          changes.push({
            changeType: 'cut',
            scryfallId: rec.suggestedCutScryfallId,
            cardName: cutCard?.name ?? 'Unknown',
            imageUrl: cutCard?.imageUrl ?? undefined,
            reason: `Suggested cut from set impact report`,
          });
        }
      }

      const setName = report.cardSet?.name ?? report.setCode;
      const update = await ctx.db.cubeUpdate.create({
        data: {
          cubeId: cube.id,
          authorId: ctx.session.user.id,
          title: input.title ?? `${setName} update`,
          description: `Generated from set impact report (strategy: ${report.strategyKey}, revision: ${report.revision}).`,
          status: 'draft',
          changes: { create: changes },
        },
        include: { changes: true },
      });

      // Link recommendations to the update (non-transactional trace; best-effort)
      await ctx.db.cubeSetImpactRecommendation.updateMany({
        where: { id: { in: recs.map((r: any) => r.id) } },
        data: { cubeUpdateId: update.id },
      });

      return update;
    }),

  /**
   * Queue a new report revision for the current cube fingerprint.
   * Rate-limited to one request per cube/set per 15 minutes.
   */
  regenerate: protectedProcedure
    .input(z.object({
      cubeId: z.string(),
      setCode: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { cube, isEditor } = await resolveCubeWithAccess(ctx.db, input.cubeId, ctx.session.user.id);
      if (!isEditor) throw new TRPCError({ code: 'FORBIDDEN' });

      const limiterKey = `${cube.id}:${input.setCode}`;
      const last = regenerateLimiter.get(limiterKey) ?? 0;
      if (Date.now() - last < REGEN_COOLDOWN_MS) {
        throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: 'Please wait 15 minutes before regenerating.' });
      }
      regenerateLimiter.set(limiterKey, Date.now());

      // Get the latest revision for this cube/set pair
      const latest = await ctx.db.cubeSetImpactReport.findFirst({
        where: { cubeId: cube.id, setCode: input.setCode, strategyKey: DEFAULT_SET_IMPACT_STRATEGY },
        orderBy: { revision: 'desc' },
        select: { revision: true, cubeFingerprint: true },
      });

      const cubeCards = await ctx.db.cubeCard.findMany({
        where: { cubeId: cube.id },
        select: { scryfallId: true },
      });
      const cubeConstraints = await ctx.db.cube.findUnique({
        where: { id: cube.id },
        select: { format: true, powerLevel: true, singleton: true, budgetLimit: true },
      });
      const cubeFingerprint = computeCubeFingerprint(
        cube.id,
        cubeCards.map((c: any) => c.scryfallId),
        cubeConstraints ?? {},
      );

      // Verify set cards exist
      const setCards = await ctx.db.cardCache.findMany({
        where: { set: input.setCode },
        select: { scryfallId: true },
      });
      const setFingerprint = computeSetFingerprint(input.setCode, setCards.map((c: any) => c.scryfallId));

      const nextRevision = (latest?.revision ?? 0) + 1;

      const report = await ctx.db.cubeSetImpactReport.create({
        data: {
          cubeId: cube.id,
          setCode: input.setCode,
          revision: nextRevision,
          status: 'QUEUED',
          strategyKey: DEFAULT_SET_IMPACT_STRATEGY,
          cubeFingerprint,
          setFingerprint,
          optionsSnapshot: cubeConstraints ?? {},
        },
      });

      return { reportId: report.id, revision: nextRevision };
    }),

  /** Resolve effective preferences for the calling user (global merged with per-cube). */
  getPreferences: protectedProcedure
    .input(z.object({ cubeId: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      if (input.cubeId) {
        await resolveCubeWithAccess(ctx.db, input.cubeId, ctx.session.user.id);
      }
      const cubeId = input.cubeId
        ? (await ctx.db.cube.findFirst({ where: { OR: [{ id: input.cubeId }, { slug: input.cubeId }] }, select: { id: true } }))?.id ?? null
        : null;

      const [global, perCube] = await Promise.all([
        ctx.db.setImpactPreference.findFirst({ where: { userId: ctx.session.user.id, cubeId: null } }),
        cubeId ? ctx.db.setImpactPreference.findFirst({ where: { userId: ctx.session.user.id, cubeId } }) : null,
      ]);

      return {
        global: global ?? { ...DEFAULT_PREFS, id: null },
        perCube: perCube ?? null,
        effective: perCube ?? global ?? DEFAULT_PREFS,
      };
    }),

  /** Update global or per-cube preferences. */
  updatePreferences: protectedProcedure
    .input(z.object({
      cubeId: z.string().optional(),
      enabled: z.boolean().optional(),
      inAppEnabled: z.boolean().optional(),
      emailFrequency: z.enum(['OFF', 'IMMEDIATE', 'WEEKLY']).optional(),
      minFitScore: z.number().min(0).max(100).optional(),
      minConfidence: z.number().min(0).max(1).optional(),
      maxResults: z.number().int().min(1).max(50).optional(),
      maxCardPrice: z.number().positive().nullable().optional(),
      includeSupplemental: z.boolean().optional(),
      includeDigital: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { cubeId: rawCubeId, ...prefs } = input;

      let resolvedCubeId: string | null = null;
      if (rawCubeId) {
        const { cube } = await resolveCubeWithAccess(ctx.db, rawCubeId, ctx.session.user.id);
        resolvedCubeId = cube.id;
      }

      const data: any = { ...prefs };
      if ('maxCardPrice' in prefs && prefs.maxCardPrice != null) {
        data.maxCardPrice = prefs.maxCardPrice;
      }

      return ctx.db.setImpactPreference.upsert({
        where: { userId_cubeId: { userId: ctx.session.user.id, cubeId: resolvedCubeId! } },
        create: { userId: ctx.session.user.id, cubeId: resolvedCubeId, ...data },
        update: data,
      });
    }),

  /** Record first open and mark the matching notification read. */
  markOpened: protectedProcedure
    .input(z.object({ cubeId: z.string(), reportId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const { cube } = await resolveCubeWithAccess(ctx.db, input.cubeId, ctx.session.user.id);

      const report = await ctx.db.cubeSetImpactReport.findFirst({
        where: { id: input.reportId, cubeId: cube.id },
        select: { id: true, openedAt: true },
      });
      if (!report) throw new TRPCError({ code: 'NOT_FOUND' });

      if (!report.openedAt) {
        await ctx.db.cubeSetImpactReport.update({
          where: { id: input.reportId },
          data: { openedAt: new Date() },
        });
      }

      // Mark matching set_impact_ready notification read (best-effort)
      await ctx.db.notification.updateMany({
        where: {
          userId: ctx.session.user.id,
          type: 'set_impact_ready',
          link: { contains: input.reportId },
          read: false,
        },
        data: { read: true },
      }).catch(() => {});

      return { success: true };
    }),

  /** Admin: paginated list of failed reports with safe diagnostics. */
  adminListFailures: adminProcedure
    .input(z.object({
      limit: z.number().int().min(1).max(100).default(50),
      cursor: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const items = await ctx.db.cubeSetImpactReport.findMany({
        where: { status: 'FAILED' },
        orderBy: { updatedAt: 'desc' },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
        select: {
          id: true,
          cubeId: true,
          setCode: true,
          strategyKey: true,
          revision: true,
          status: true,
          failureCode: true,
          attemptCount: true,
          createdAt: true,
          updatedAt: true,
          // Safe: no private cube card data
        },
      });
      const hasMore = items.length > input.limit;
      return {
        items: hasMore ? items.slice(0, -1) : items,
        nextCursor: hasMore ? items[items.length - 2]?.id ?? null : null,
      };
    }),

  /** Admin: requeue selected failed reports. */
  adminRetry: adminProcedure
    .input(z.object({ reportIds: z.array(z.string().cuid()).min(1).max(50) }))
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.db.cubeSetImpactReport.updateMany({
        where: { id: { in: input.reportIds }, status: 'FAILED' },
        data: { status: 'QUEUED', failureCode: null, failureDetail: null, nextAttemptAt: null },
      });
      return { requeued: result.count };
    }),
});
