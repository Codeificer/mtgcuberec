import { z } from 'zod';
import { createTRPCRouter, publicProcedure, adminProcedure } from '@/server/trpc';
import { matchRules, resolveReferralStatus, extractOrigin, isInternalReferrer } from '@/lib/referral-matcher';

// ─── helpers ────────────────────────────────────────────────────────────────

/** Lightweight OG/meta scrape — intentionally fire-and-forget, never throws. */
async function fetchPageMeta(url: string): Promise<{
  pageTitle: string | null;
  pageDescription: string | null;
  ogImageUrl: string | null;
  faviconUrl: string | null;
}> {
  const result = { pageTitle: null, pageDescription: null, ogImageUrl: null, faviconUrl: null } as {
    pageTitle: string | null;
    pageDescription: string | null;
    ogImageUrl: string | null;
    faviconUrl: string | null;
  };

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'MTGCubeRec-Bot/1.0 (+https://mtgcuberec.com)' },
    });
    clearTimeout(timeout);

    if (!res.ok) return result;

    const html = await res.text();

    // Very small inline extractor — avoids a full DOM parse in the server context
    const og = (prop: string): string | null => {
      const m = html.match(
        new RegExp(`<meta[^>]+property=["']og:${prop}["'][^>]+content=["']([^"']+)["']`, 'i')
      );
      return m?.[1] ?? null;
    };
    const meta = (name: string): string | null => {
      const m = html.match(
        new RegExp(`<meta[^>]+name=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i')
      );
      return m?.[1] ?? null;
    };
    const title = (): string | null => {
      const m = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      return m?.[1]?.trim() ?? null;
    };

    result.pageTitle = og('title') ?? title() ?? null;
    result.pageDescription = og('description') ?? meta('description') ?? null;
    result.ogImageUrl = og('image') ?? null;

    // Favicon: try /favicon.ico as a safe default
    try {
      const origin = new URL(url).origin;
      result.faviconUrl = `${origin}/favicon.ico`;
    } catch {
      /* ignore */
    }
  } catch {
    /* network errors are silently swallowed */
  }

  return result;
}

// ─── router ─────────────────────────────────────────────────────────────────

export const referralsRouter = createTRPCRouter({

  /**
   * Called by the client (useReferralTracker hook) when a visitor lands on a
   * cube page with an external Referer header.  The API route forwards the
   * referrer, cube ID, and current site origin here.
   *
   * This is a public procedure — no authentication required.
   */
  track: publicProcedure
    .input(
      z.object({
        cubeId:       z.string(),
        referrerUrl:  z.string().url(),
        siteOrigin:   z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { cubeId, referrerUrl, siteOrigin } = input;

      // Skip internal (same-site) referrers
      if (isInternalReferrer(referrerUrl, siteOrigin)) return { skipped: true };

      const origin = extractOrigin(referrerUrl);
      if (!origin) return { skipped: true };

      // Resolve slug-or-id to the real cube record
      const cube = await ctx.db.cube.findFirst({
        where: { OR: [{ id: cubeId }, { slug: cubeId }] },
        select: { id: true },
      });
      if (!cube) return { skipped: true };

      const resolvedId = cube.id;

      // Load rules ordered by priority
      const rules = await ctx.db.externalLinkRule.findMany({
        orderBy: { position: 'asc' },
      });

      const match = matchRules(referrerUrl, rules);

      // No rule matched → treat as pending (default safe behaviour)
      const mode = match?.mode ?? 'ALLOW_APPROVE';

      if (mode === 'BLOCK') return { skipped: true };

      const { approved, status } = resolveReferralStatus(mode);

      // Upsert: increment hitCount if we've seen this exact URL before
      const existing = await ctx.db.cubeReferral.findUnique({
        where: { cubeId_referrerUrl: { cubeId: resolvedId, referrerUrl } },
        select: { id: true, hitCount: true, pageTitle: true },
      });

      if (existing) {
        await ctx.db.cubeReferral.update({
          where: { id: existing.id },
          data: { hitCount: { increment: 1 }, lastSeenAt: new Date() },
        });
        return { tracked: true, id: existing.id };
      }

      // New referral — create and kick off a background meta fetch
      const referral = await ctx.db.cubeReferral.create({
        data: {
          cubeId: resolvedId,
          referrerUrl,
          referrerOrigin: origin,
          approved,
          status,
          faviconUrl: match?.faviconUrl ?? null,
        },
      });

      // Fetch OG metadata asynchronously (don't await — best effort)
      fetchPageMeta(referrerUrl).then(async (meta) => {
        await ctx.db.cubeReferral.update({
          where: { id: referral.id },
          data: {
            pageTitle:       meta.pageTitle,
            pageDescription: meta.pageDescription,
            ogImageUrl:      meta.ogImageUrl,
            faviconUrl:      referral.faviconUrl ?? meta.faviconUrl,
          },
        }).catch(() => {/* ignore stale-record errors */});
      });

      return { tracked: true, id: referral.id };
    }),

  /**
   * Get the approved referrals for a given cube.
   * Public — anyone can view a cube's external link mentions.
   */
  getForCube: publicProcedure
    .input(z.object({ cubeId: z.string(), limit: z.number().min(1).max(50).default(10) }))
    .query(async ({ ctx, input }) => {
      // Resolve slug-or-id so the panel works whether the URL param is a slug or a cuid
      const cube = await ctx.db.cube.findFirst({
        where: { OR: [{ id: input.cubeId }, { slug: input.cubeId }] },
        select: { id: true },
      });
      if (!cube) return [];

      return ctx.db.cubeReferral.findMany({
        where: { cubeId: cube.id, approved: true },
        orderBy: [{ hitCount: 'desc' }, { lastSeenAt: 'desc' }],
        take: input.limit,
        select: {
          id:              true,
          referrerUrl:     true,
          referrerOrigin:  true,
          pageTitle:       true,
          pageDescription: true,
          ogImageUrl:      true,
          faviconUrl:      true,
          hitCount:        true,
          lastSeenAt:      true,
        },
      });
    }),

  /**
   * Get recent approved referrals across all cubes (for the homepage).
   */
  getRecent: publicProcedure
    .input(z.object({ limit: z.number().min(1).max(20).default(8) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cubeReferral.findMany({
        where: { approved: true },
        orderBy: { lastSeenAt: 'desc' },
        take: input.limit,
        select: {
          id:              true,
          cubeId:          true,
          referrerUrl:     true,
          referrerOrigin:  true,
          pageTitle:       true,
          pageDescription: true,
          ogImageUrl:      true,
          faviconUrl:      true,
          hitCount:        true,
          lastSeenAt:      true,
          cube: {
            select: { id: true, name: true, slug: true },
          },
        },
      });
    }),

  // ── Admin procedures ────────────────────────────────────────────────────

  /** All referrals (admin view) with optional status filter. */
  adminList: adminProcedure
    .input(
      z.object({
        status: z.enum(['pending', 'approved', 'rejected', 'blocked', 'all']).default('all'),
        limit:  z.number().min(1).max(100).default(50),
        cursor: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const where = input.status === 'all' ? {} : { status: input.status };
      const items = await ctx.db.cubeReferral.findMany({
        where,
        orderBy: { lastSeenAt: 'desc' },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
        select: {
          id:              true,
          cubeId:          true,
          referrerUrl:     true,
          referrerOrigin:  true,
          pageTitle:       true,
          pageDescription: true,
          ogImageUrl:      true,
          faviconUrl:      true,
          hitCount:        true,
          status:          true,
          approved:        true,
          firstSeenAt:     true,
          lastSeenAt:      true,
          cube: { select: { id: true, name: true, slug: true } },
        },
      });

      let nextCursor: string | undefined;
      if (items.length > input.limit) {
        nextCursor = items.pop()!.id;
      }

      return { items, nextCursor };
    }),

  /** Approve a pending referral. */
  approve: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.cubeReferral.update({
        where: { id: input.id },
        data: { approved: true, status: 'approved', approvedAt: new Date() },
      });
    }),

  /** Reject a pending referral (hides it, does not delete). */
  reject: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.cubeReferral.update({
        where: { id: input.id },
        data: { approved: false, status: 'rejected' },
      });
    }),

  /** Permanently delete a referral record. */
  delete: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.cubeReferral.delete({ where: { id: input.id } });
      return { ok: true };
    }),

  // ── Link rule management ────────────────────────────────────────────────

  /** List all link rules (admin). */
  listRules: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.externalLinkRule.findMany({ orderBy: { position: 'asc' } });
  }),

  /** Create a new link rule. */
  createRule: adminProcedure
    .input(
      z.object({
        pattern:    z.string().min(1),
        mode:       z.enum(['ALLOW', 'ALLOW_APPROVE', 'BLOCK']),
        label:      z.string().optional(),
        faviconUrl: z.string().url().optional(),
        position:   z.number().int().min(0).default(100),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.externalLinkRule.create({ data: input });
    }),

  /** Update an existing link rule. */
  updateRule: adminProcedure
    .input(
      z.object({
        id:         z.string(),
        pattern:    z.string().min(1).optional(),
        mode:       z.enum(['ALLOW', 'ALLOW_APPROVE', 'BLOCK']).optional(),
        label:      z.string().nullable().optional(),
        faviconUrl: z.string().url().nullable().optional(),
        position:   z.number().int().min(0).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      return ctx.db.externalLinkRule.update({ where: { id }, data });
    }),

  /** Delete a link rule. */
  deleteRule: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.externalLinkRule.delete({ where: { id: input.id } });
      return { ok: true };
    }),

  /** Public list of rules (pattern + label only) — used by comments / other features. */
  listRulesPublic: publicProcedure.query(async ({ ctx }) => {
    return ctx.db.externalLinkRule.findMany({
      orderBy: { position: 'asc' },
      select: {
        id:         true,
        pattern:    true,
        mode:       true,
        label:      true,
        faviconUrl: true,
        position:   true,
      },
    });
  }),
});
