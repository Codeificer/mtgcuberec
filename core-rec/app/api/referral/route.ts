/**
 * POST /api/referral
 *
 * Called by the client-side useReferralTracker hook when a visitor arrives on
 * a cube page with an external Referer header.  This thin edge route validates
 * the input and delegates to the tRPC referrals.track mutation so all the
 * business logic lives in one place.
 *
 * We deliberately do NOT require auth — referrals should be captured for
 * anonymous visitors too.
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { matchRules, resolveReferralStatus, isInternalReferrer } from '@/lib/referral-matcher';

function fetchPageMetaAsync(url: string, referralId: string) {
  // Fire-and-forget: scrape the page for OG metadata and update the record
  (async () => {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'MTGCubeRec-Bot/1.0 (+https://mtgcuberec.com)' },
      });
      clearTimeout(timeout);
      if (!res.ok) return;

      const html = await res.text();

      const og = (prop: string) => {
        const m = html.match(
          new RegExp(`<meta[^>]+property=["']og:${prop}["'][^>]+content=["']([^"']+)["']`, 'i')
        );
        return m?.[1] ?? null;
      };
      const meta = (name: string) => {
        const m = html.match(
          new RegExp(`<meta[^>]+name=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i')
        );
        return m?.[1] ?? null;
      };
      const titleM = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const pageTitle = og('title') ?? titleM?.[1]?.trim() ?? null;
      const pageDescription = og('description') ?? meta('description') ?? null;
      const ogImageUrl = og('image') ?? null;

      await db.cubeReferral.update({
        where: { id: referralId },
        data: {
          pageTitle:       pageTitle,
          pageDescription: pageDescription,
          ogImageUrl:      ogImageUrl,
        },
      }).catch(() => {/* record may have been deleted in the meantime */});
    } catch {
      /* silently ignore all errors */
    }
  })();
}

export async function POST(req: NextRequest) {
  let body: { cubeId?: string; referrerUrl?: string; siteOrigin?: string };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { cubeId, referrerUrl, siteOrigin } = body;

  if (!cubeId || !referrerUrl || !siteOrigin) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  // Basic URL validation
  let parsedReferrer: URL;
  try {
    parsedReferrer = new URL(referrerUrl);
  } catch {
    return NextResponse.json({ error: 'Invalid referrerUrl' }, { status: 400 });
  }

  // Reject same-site referrers
  if (isInternalReferrer(referrerUrl, siteOrigin)) {
    return NextResponse.json({ skipped: true });
  }

  const origin = parsedReferrer.origin;

  // Resolve slug-or-id to the real cube record
  const cube = await db.cube.findFirst({
    where: { OR: [{ id: cubeId }, { slug: cubeId }] },
    select: { id: true },
  });
  if (!cube) {
    return NextResponse.json({ error: 'Cube not found' }, { status: 404 });
  }

  const resolvedId = cube.id;

  // Load rules
  const rules = await db.externalLinkRule.findMany({ orderBy: { position: 'asc' } });
  const match = matchRules(referrerUrl, rules);
  const mode = match?.mode ?? 'ALLOW_APPROVE';

  if (mode === 'BLOCK') {
    return NextResponse.json({ skipped: true });
  }

  const { approved, status } = resolveReferralStatus(mode);

  // Upsert
  const existing = await db.cubeReferral.findUnique({
    where: { cubeId_referrerUrl: { cubeId: resolvedId, referrerUrl } },
    select: { id: true },
  });

  if (existing) {
    await db.cubeReferral.update({
      where: { id: existing.id },
      data: { hitCount: { increment: 1 }, lastSeenAt: new Date() },
    });
    return NextResponse.json({ tracked: true, id: existing.id });
  }

  const referral = await db.cubeReferral.create({
    data: {
      cubeId: resolvedId,
      referrerUrl,
      referrerOrigin: origin,
      approved,
      status,
      faviconUrl: match?.faviconUrl ?? `${origin}/favicon.ico`,
    },
  });

  // Kick off background OG fetch (non-blocking)
  fetchPageMetaAsync(referrerUrl, referral.id);

  return NextResponse.json({ tracked: true, id: referral.id });
}
