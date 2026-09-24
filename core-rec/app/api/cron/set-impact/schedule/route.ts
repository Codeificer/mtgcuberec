/**
 * app/api/cron/set-impact/schedule/route.ts
 *
 * Scheduler job — creates QUEUED CubeSetImpactReport rows for all eligible
 * cube/set pairs that have not yet been scheduled for this strategy revision.
 *
 * Called by a cron trigger (e.g. Vercel cron / GitHub Actions).
 * Authenticated via CRON_SECRET using constant-time comparison.
 *
 * Spec §12.1 job 2 / §12.2.
 */

import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { db } from '@/lib/db';
import { DEFAULT_SET_IMPACT_STRATEGY } from '@/lib/strategies/set-update';
import { createHash } from 'crypto';

const BATCH_SIZE = 100;
// Eligible set types per spec §8.1 FR-004
const ELIGIBLE_SET_TYPES = new Set([
  'expansion', 'core', 'masters', 'draft_innovation',
]);

function authOk(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const provided = req.headers.get('x-cron-secret') ?? '';
  try {
    return timingSafeEqual(Buffer.from(secret), Buffer.from(provided));
  } catch {
    return false;
  }
}

function computeCubeFingerprint(cubeId: string, oracleIds: string[], constraints: object): string {
  const canonical = JSON.stringify({ cubeId, oracleIds: [...oracleIds].sort(), constraints });
  return createHash('sha256').update(canonical).digest('hex').slice(0, 32);
}

function computeSetFingerprint(setCode: string, scryfallIds: string[]): string {
  const canonical = JSON.stringify({ setCode, ids: [...scryfallIds].sort() });
  return createHash('sha256').update(canonical).digest('hex').slice(0, 32);
}

export async function POST(req: NextRequest) {
  if (!authOk(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Load eligible sets
  const eligibleSets = await db.cardSet.findMany({
    where: {
      ingestionStatus: 'COMPLETE',
      reportEligible: true,
      suppressedAt: null,
      setType: { in: [...ELIGIBLE_SET_TYPES] },
    },
    select: { code: true },
  });

  if (eligibleSets.length === 0) {
    return NextResponse.json({ queued: 0, message: 'No eligible sets.' });
  }

  const setCodes = eligibleSets.map((s: any) => s.code);

  // Load eligible cubes (spec §8.2: WIP, TESTING, STABLE, at least 180 cards, not archived/retired)
  const eligibleCubes = await db.cube.findMany({
    where: {
      status: { in: ['WORK_IN_PROGRESS', 'TESTING', 'STABLE'] },
      archivedAt: null,
      cards: { some: {} },
    },
    select: {
      id: true,
      ownerId: true,
      format: true,
      powerLevel: true,
      singleton: true,
      budgetLimit: true,
      _count: { select: { cards: true } },
    },
    take: BATCH_SIZE,
  });

  const qualifiedCubes = eligibleCubes.filter((c: any) => c._count.cards >= 180);

  let queued = 0;
  const strategyKey = DEFAULT_SET_IMPACT_STRATEGY;

  for (const cube of qualifiedCubes) {
    // Check if owner has disabled reports
    const prefs = await db.setImpactPreference.findFirst({
      where: { userId: cube.ownerId, cubeId: null },
      select: { enabled: true },
    });
    if (prefs && prefs.enabled === false) continue;

    const perCubePrefs = await db.setImpactPreference.findFirst({
      where: { userId: cube.ownerId, cubeId: cube.id },
      select: { enabled: true },
    });
    if (perCubePrefs && perCubePrefs.enabled === false) continue;

    for (const setCode of setCodes) {
      // Compute fingerprints
      const cubeCards = await db.cubeCard.findMany({
        where: { cubeId: cube.id },
        select: { scryfallId: true },
      });
      const setCards = await db.cardCache.findMany({
        where: { set: setCode },
        select: { scryfallId: true },
      });

      const cubeFingerprint = computeCubeFingerprint(
        cube.id,
        cubeCards.map((c: any) => c.scryfallId),
        { format: cube.format, powerLevel: cube.powerLevel, singleton: cube.singleton },
      );
      const setFingerprint = computeSetFingerprint(setCode, setCards.map((c: any) => c.scryfallId));

      // Check: has a QUEUED/RUNNING/READY report already been created with this fingerprint?
      const existing = await db.cubeSetImpactReport.findFirst({
        where: {
          cubeId: cube.id,
          setCode,
          strategyKey,
          cubeFingerprint,
          setFingerprint,
          status: { in: ['QUEUED', 'RUNNING', 'READY', 'NO_RELEVANT_CARDS'] },
        },
        select: { id: true },
      });
      if (existing) continue;

      // Get max revision
      const latest = await db.cubeSetImpactReport.findFirst({
        where: { cubeId: cube.id, setCode, strategyKey },
        orderBy: { revision: 'desc' },
        select: { revision: true },
      });

      try {
        await db.cubeSetImpactReport.create({
          data: {
            cubeId: cube.id,
            setCode,
            revision: (latest?.revision ?? 0) + 1,
            status: 'QUEUED',
            strategyKey,
            cubeFingerprint,
            setFingerprint,
            optionsSnapshot: {
              format: cube.format,
              powerLevel: cube.powerLevel,
              singleton: cube.singleton,
              budgetLimit: cube.budgetLimit ? Number(cube.budgetLimit) : null,
            },
          },
        });
        queued++;
      } catch (err: any) {
        // Unique constraint violation = already exists — safe to skip
        if (!err?.message?.includes('Unique')) {
          console.error(`[set-impact/schedule] Failed to queue ${cube.id}/${setCode}:`, err);
        }
      }
    }
  }

  return NextResponse.json({ queued });
}
