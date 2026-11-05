/**
 * app/api/cron/set-impact/process/route.ts
 *
 * Worker job — claims a batch of QUEUED reports, runs the strategy, and
 * persists results transactionally.
 *
 * Authenticated via CRON_SECRET.
 * Spec §12.1 job 3 / §12.2.
 *
 * State machine: QUEUED -> RUNNING -> READY | NO_RELEVANT_CARDS | FAILED
 */

import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { db } from '@/lib/db';
import {
  resolveSetImpactStrategy,
  validateSetImpactReport,
  DEFAULT_SET_IMPACT_STRATEGY,
} from '@/lib/strategies/set-update';
import type { SetImpactCard, CubeConstraintsSnapshot } from '@/lib/strategies/set-update';

const BATCH_SIZE = 5;
const LEASE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 3;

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

export async function POST(req: NextRequest) {
  if (!authOk(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const results = { processed: 0, succeeded: 0, failed: 0 };

  // Claim QUEUED reports atomically (lease pattern)
  const claimable = await db.cubeSetImpactReport.findMany({
    where: {
      status: 'QUEUED',
      OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
    },
    orderBy: { createdAt: 'asc' },
    take: BATCH_SIZE,
    select: { id: true, cubeId: true, setCode: true, strategyKey: true, optionsSnapshot: true, attemptCount: true },
  });

  for (const row of claimable) {
    // Atomic claim: transition QUEUED -> RUNNING with lease
    const claimed = await db.cubeSetImpactReport.updateMany({
      where: { id: row.id, status: 'QUEUED' },
      data: {
        status: 'RUNNING',
        leaseExpiresAt: new Date(Date.now() + LEASE_TTL_MS),
        attemptCount: { increment: 1 },
      },
    });
    if (claimed.count === 0) continue; // another worker claimed it first

    results.processed++;

    try {
      await processReport(row);
      results.succeeded++;
    } catch (err: any) {
      console.error(`[set-impact/process] Report ${row.id} failed:`, err);
      const attempts = (row.attemptCount ?? 0) + 1;
      const permanent = attempts >= MAX_ATTEMPTS;
      await db.cubeSetImpactReport.update({
        where: { id: row.id },
        data: {
          status: permanent ? 'FAILED' : 'QUEUED',
          failureCode: permanent ? 'PROCESSING_ERROR' : null,
          failureDetail: String(err?.message ?? err).slice(0, 1000),
          leaseExpiresAt: null,
          nextAttemptAt: permanent ? null : new Date(Date.now() + Math.min(30000 * Math.pow(2, attempts), 600000)),
        },
      }).catch(() => {});
      results.failed++;
    }
  }

  return NextResponse.json(results);
}

async function processReport(row: any) {
  const { cubeId, setCode, strategyKey } = row;
  const options = row.optionsSnapshot as any;

  // Load cube cards with oracle IDs
  const cubeDbCards = await db.cubeCard.findMany({
    where: { cubeId },
    select: {
      scryfallId: true, name: true, manaCost: true, cmc: true,
      colors: true, colorIdentity: true, type: true, oracleText: true,
      rarity: true, set: true, isKeyCard: true,
    },
  });

  // Resolve oracleIds from CardCache
  const scryIds = cubeDbCards.map((c: any) => c.scryfallId);
  const cacheRows = await db.cardCache.findMany({
    where: { scryfallId: { in: scryIds } },
    select: { scryfallId: true, oracleId: true, prices: true },
  });
  const cacheMap = new Map(cacheRows.map((r: any) => [r.scryfallId, r]));

  const cubeCards: SetImpactCard[] = cubeDbCards.map((c: any) => {
    const cached = cacheMap.get(c.scryfallId);
    return {
      ...c,
      oracleId: cached?.oracleId ?? null,
      prices: cached?.prices ?? null,
    };
  });

  const existingOracleIds = new Set<string>(
    cubeCards.filter(c => c.oracleId).map(c => c.oracleId!)
  );

  // Load set cards from CardCache
  const setDbCards = await db.cardCache.findMany({
    where: { set: setCode },
    select: {
      scryfallId: true, name: true, manaCost: true, cmc: true,
      colors: true, colorIdentity: true, type: true, oracleText: true,
      rarity: true, set: true, oracleId: true, prices: true,
    },
  });

  const newSetCards: SetImpactCard[] = setDbCards.map((c: any) => ({
    ...c,
    oracleId: c.oracleId ?? null,
    isKeyCard: false,
  }));

  const cubeConstraints: CubeConstraintsSnapshot = {
    format: options.format ?? 'LEGACY',
    powerLevel: options.powerLevel ?? 'UNPOWERED',
    singleton: options.singleton ?? true,
    budgetLimit: options.budgetLimit ?? null,
  };

  // Resolve effective user preferences for maxResults
  const cube = await db.cube.findUnique({ where: { id: cubeId }, select: { ownerId: true } });
  const prefs = cube
    ? await db.setImpactPreference.findFirst({
        where: { userId: cube.ownerId, cubeId },
        select: { maxResults: true, minFitScore: true, minConfidence: true },
      }) ?? await db.setImpactPreference.findFirst({
        where: { userId: cube.ownerId, cubeId: null },
        select: { maxResults: true, minFitScore: true, minConfidence: true },
      })
    : null;
  const maxResults = prefs?.maxResults ?? 10;
  const minFitScore = prefs?.minFitScore ?? 65;
  const minConfidence = prefs?.minConfidence ?? 0.60;

  // Run strategy outside transaction (spec §12.2)
  const strategy = resolveSetImpactStrategy(strategyKey ?? DEFAULT_SET_IMPACT_STRATEGY);
  const rawReport = strategy({ cubeCards, newSetCards, existingOracleIds, cubeConstraints, maxResults });

  // Validate output
  if (!validateSetImpactReport(rawReport)) {
    throw new Error('INVALID_STRATEGY_OUTPUT');
  }

  // Filter by user thresholds
  const qualifying = rawReport.recommendations.filter(
    r => r.fitScore >= minFitScore && r.confidence >= minConfidence
  );

  const status = qualifying.length === 0 ? 'NO_RELEVANT_CARDS' : 'READY';

  // Persist transactionally
  await db.$transaction(async (tx: any) => {
    await tx.cubeSetImpactReport.update({
      where: { id: row.id },
      data: {
        status,
        evaluatedCount: rawReport.evaluatedCount,
        eligibleCount: rawReport.eligibleCount,
        qualifyingCount: qualifying.length,
        exclusionCounts: rawReport.exclusionCounts,
        summary: { detectedArchetypes: rawReport.detectedArchetypes, summary: rawReport.summary },
        failureCode: null,
        failureDetail: null,
        leaseExpiresAt: null,
        generatedAt: new Date(),
      },
    });

    if (qualifying.length > 0) {
      await tx.cubeSetImpactRecommendation.createMany({
        data: qualifying.map((rec, idx) => ({
          reportId: row.id,
          rank: idx + 1,
          addScryfallId: rec.addScryfallId,
          addOracleId: rec.addOracleId,
          suggestedCutScryfallId: rec.suggestedCutScryfallId ?? null,
          suggestedCutOracleId: rec.suggestedCutOracleId ?? null,
          fitScore: rec.fitScore,
          confidence: rec.confidence,
          reasonCodes: rec.reasonCodes,
          evidence: rec.evidence,
          caveats: rec.caveats,
          explanation: rec.explanation.slice(0, 2000),
        })),
      });
    }
  });
}
