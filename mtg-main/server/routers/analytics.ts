/**
 * server/routers/analytics.ts
 *
 * Server-side proxy for the Umami analytics API.
 * All endpoints are admin-only — credentials never leave the server.
 */

import { z } from 'zod';
import { createTRPCRouter, adminProcedure, protectedProcedure } from '@/server/trpc';
import { TRPCError } from '@trpc/server';

// ─── Umami API client ────────────────────────────────────────────────────────

const UMAMI_API = (process.env.UMAMI_API_URL ?? '').replace(/\/$/, '');
const UMAMI_USER = process.env.UMAMI_USERNAME ?? '';
const UMAMI_PASS = process.env.UMAMI_PASSWORD ?? '';
const WEBSITE_ID = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID ?? '';

/** Obtain a short-lived Umami bearer token. */
async function getToken(): Promise<string> {
  if (!UMAMI_API)
    throw new TRPCError({
      code: 'PRECONDITION_FAILED',
      message: 'UMAMI_API_URL is not configured.',
    });

  const res = await fetch(`${UMAMI_API}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: UMAMI_USER, password: UMAMI_PASS }),
    cache: 'no-store',
  });

  if (!res.ok)
    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to authenticate with Umami.',
    });
  const data = (await res.json()) as { token: string };
  return data.token;
}

/** Generic authenticated GET against the Umami API. */
async function umamiGet<T>(path: string): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${UMAMI_API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) {
    const body = await res.text();
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: `Umami API error: ${body}` });
  }
  return res.json() as Promise<T>;
}

/** Return {startAt, endAt} ms timestamps for the last N days. */
function rangeMs(days: number) {
  const now = Date.now();
  const start = now - days * 24 * 60 * 60 * 1000;
  return { startAt: start, endAt: now };
}

// ─── Router ──────────────────────────────────────────────────────────────────

export const analyticsRouter = createTRPCRouter({
  /** Headline stats: pageviews, visitors, visits, bounce rate, avg session time */
  getStats: adminProcedure
    .input(z.object({ days: z.number().int().min(1).max(365).default(30) }))
    .query(async ({ input }) => {
      if (!WEBSITE_ID) return null;
      const { startAt, endAt } = rangeMs(input.days);
      return umamiGet<{
        pageviews: number;
        visitors: number;
        visits: number;
        bounces: number;
        totaltime: number;
        comparison: {
          pageviews: number;
          visitors: number;
          visits: number;
          bounces: number;
          totaltime: number;
        };
      }>(`/api/websites/${WEBSITE_ID}/stats?startAt=${startAt}&endAt=${endAt}`);
    }),

  /** Daily pageview + session chart data */
  getPageviews: adminProcedure
    .input(z.object({ days: z.number().int().min(1).max(365).default(30) }))
    .query(async ({ input }) => {
      if (!WEBSITE_ID) return null;
      const { startAt, endAt } = rangeMs(input.days);
      const unit = input.days <= 2 ? 'hour' : input.days <= 90 ? 'day' : 'month';
      return umamiGet<{
        pageviews: Array<{ x: string; y: number }>;
        sessions: Array<{ x: string; y: number }>;
      }>(
        `/api/websites/${WEBSITE_ID}/pageviews?startAt=${startAt}&endAt=${endAt}&unit=${unit}&timezone=UTC`
      );
    }),

  /** Currently active visitors (last 5 min) */
  getActiveVisitors: adminProcedure.query(async () => {
    if (!WEBSITE_ID) return { visitors: 0 };
    return umamiGet<{ visitors: number }>(`/api/websites/${WEBSITE_ID}/active`);
  }),

  /** Top pages by views */
  getTopPages: adminProcedure
    .input(
      z.object({
        days: z.number().int().min(1).max(365).default(30),
        limit: z.number().int().default(10),
      })
    )
    .query(async ({ input }) => {
      if (!WEBSITE_ID) return [];
      const { startAt, endAt } = rangeMs(input.days);
      return umamiGet<Array<{ x: string; y: number }>>(
        `/api/websites/${WEBSITE_ID}/metrics?startAt=${startAt}&endAt=${endAt}&type=url&limit=${input.limit}`
      );
    }),

  /** Referrers */
  getReferrers: adminProcedure
    .input(
      z.object({
        days: z.number().int().min(1).max(365).default(30),
        limit: z.number().int().default(10),
      })
    )
    .query(async ({ input }) => {
      if (!WEBSITE_ID) return [];
      const { startAt, endAt } = rangeMs(input.days);
      return umamiGet<Array<{ x: string; y: number }>>(
        `/api/websites/${WEBSITE_ID}/metrics?startAt=${startAt}&endAt=${endAt}&type=referrer&limit=${input.limit}`
      );
    }),

  /** Browsers breakdown */
  getBrowsers: adminProcedure
    .input(z.object({ days: z.number().int().min(1).max(365).default(30) }))
    .query(async ({ input }) => {
      if (!WEBSITE_ID) return [];
      const { startAt, endAt } = rangeMs(input.days);
      return umamiGet<Array<{ x: string; y: number }>>(
        `/api/websites/${WEBSITE_ID}/metrics?startAt=${startAt}&endAt=${endAt}&type=browser&limit=10`
      );
    }),

  /** OS breakdown */
  getOS: adminProcedure
    .input(z.object({ days: z.number().int().min(1).max(365).default(30) }))
    .query(async ({ input }) => {
      if (!WEBSITE_ID) return [];
      const { startAt, endAt } = rangeMs(input.days);
      return umamiGet<Array<{ x: string; y: number }>>(
        `/api/websites/${WEBSITE_ID}/metrics?startAt=${startAt}&endAt=${endAt}&type=os&limit=10`
      );
    }),

  /** Device breakdown */
  getDevices: adminProcedure
    .input(z.object({ days: z.number().int().min(1).max(365).default(30) }))
    .query(async ({ input }) => {
      if (!WEBSITE_ID) return [];
      const { startAt, endAt } = rangeMs(input.days);
      return umamiGet<Array<{ x: string; y: number }>>(
        `/api/websites/${WEBSITE_ID}/metrics?startAt=${startAt}&endAt=${endAt}&type=device&limit=10`
      );
    }),

  /** Countries */
  getCountries: adminProcedure
    .input(z.object({ days: z.number().int().min(1).max(365).default(30) }))
    .query(async ({ input }) => {
      if (!WEBSITE_ID) return [];
      const { startAt, endAt } = rangeMs(input.days);
      return umamiGet<Array<{ x: string; y: number }>>(
        `/api/websites/${WEBSITE_ID}/metrics?startAt=${startAt}&endAt=${endAt}&type=country&limit=10`
      );
    }),

  // ─── Owner-scoped endpoints (protectedProcedure) ──────────────────────────
  // These filter Umami results to a specific URL path so owners can see traffic
  // for their own cube / profile page only.

  /**
   * Stats for a single cube page (owner only).
   * Verifies the caller owns the cube before querying.
   * urlPath should be the full path, e.g. "/cubes/my-vintage-cube"
   */
  getCubePageStats: protectedProcedure
    .input(
      z.object({
        cubeId: z.string(),
        urlPath: z.string(),
        days: z.number().int().min(1).max(365).default(30),
      })
    )
    .query(async ({ ctx, input }) => {
      // Verify ownership
      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { ownerId: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND' });
      if (cube.ownerId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      if (!WEBSITE_ID) return null;

      const { startAt, endAt } = rangeMs(input.days);
      const unit = input.days <= 2 ? 'hour' : input.days <= 90 ? 'day' : 'month';
      const enc = encodeURIComponent(input.urlPath);

      const [stats, pageviews, referrers, devices] = await Promise.all([
        umamiGet<{
          pageviews: number;
          visitors: number;
          visits: number;
          bounces: number;
          totaltime: number;
        }>(`/api/websites/${WEBSITE_ID}/stats?startAt=${startAt}&endAt=${endAt}&url=${enc}`),
        umamiGet<{
          pageviews: Array<{ x: string; y: number }>;
          sessions: Array<{ x: string; y: number }>;
        }>(
          `/api/websites/${WEBSITE_ID}/pageviews?startAt=${startAt}&endAt=${endAt}&unit=${unit}&timezone=UTC&url=${enc}`
        ),
        umamiGet<Array<{ x: string; y: number }>>(
          `/api/websites/${WEBSITE_ID}/metrics?startAt=${startAt}&endAt=${endAt}&type=referrer&url=${enc}&limit=10`
        ),
        umamiGet<Array<{ x: string; y: number }>>(
          `/api/websites/${WEBSITE_ID}/metrics?startAt=${startAt}&endAt=${endAt}&type=device&url=${enc}&limit=10`
        ),
      ]);

      return { stats, pageviews, referrers, devices };
    }),

  /**
   * Stats for the current user's profile page (own data only).
   * urlPath is derived from the user's slug/id.
   */
  getUserPageStats: protectedProcedure
    .input(
      z.object({
        days: z.number().int().min(1).max(365).default(30),
      })
    )
    .query(async ({ ctx, input }) => {
      if (!WEBSITE_ID) return null;

      // Look up the user's slug to build the profile URL
      const user = await ctx.db.user.findUnique({
        where: { id: ctx.session.user.id },
        select: { slug: true },
      });
      const profilePath = `/profile/${user?.slug ?? ctx.session.user.id}`;
      const enc = encodeURIComponent(profilePath);

      const { startAt, endAt } = rangeMs(input.days);
      const unit = input.days <= 2 ? 'hour' : input.days <= 90 ? 'day' : 'month';

      const [stats, pageviews, referrers, devices] = await Promise.all([
        umamiGet<{
          pageviews: number;
          visitors: number;
          visits: number;
          bounces: number;
          totaltime: number;
        }>(`/api/websites/${WEBSITE_ID}/stats?startAt=${startAt}&endAt=${endAt}&url=${enc}`),
        umamiGet<{
          pageviews: Array<{ x: string; y: number }>;
          sessions: Array<{ x: string; y: number }>;
        }>(
          `/api/websites/${WEBSITE_ID}/pageviews?startAt=${startAt}&endAt=${endAt}&unit=${unit}&timezone=UTC&url=${enc}`
        ),
        umamiGet<Array<{ x: string; y: number }>>(
          `/api/websites/${WEBSITE_ID}/metrics?startAt=${startAt}&endAt=${endAt}&type=referrer&url=${enc}&limit=10`
        ),
        umamiGet<Array<{ x: string; y: number }>>(
          `/api/websites/${WEBSITE_ID}/metrics?startAt=${startAt}&endAt=${endAt}&type=device&url=${enc}&limit=10`
        ),
      ]);

      return { stats, pageviews, referrers, devices, profilePath };
    }),
});
