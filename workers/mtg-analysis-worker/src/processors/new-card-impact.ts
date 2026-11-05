/**
 * New-card reverse-impact processor.
 *
 * Implements Section 11 (Incremental New-Card / New-Set Processing):
 *
 *   New card
 *     -> parse + embed  (done by parse_card + embed_card)
 *     -> retrieve historical candidates  (done by embed_card ANN)
 *     -> reverse-impact candidate discovery  ← THIS PROCESSOR
 *     -> analyze OLD <-> NEW
 *     -> create/update directional edges
 *     -> recompute affected rankings only
 *     -> add card to index
 *
 * After a new card is embedded, this processor:
 *  1. Finds historical cards whose BEST replacement was previously some card X,
 *     but the new card may now be a better replacement than X.
 *  2. Enqueues pair-analysis jobs for those affected pairs.
 *  3. After pair analysis, enqueues ranking recompute only for affected sources.
 *
 * This ensures a new card can bump an old card's #1 recommendation
 * WITHOUT rescoring unrelated pairs.
 */

import { getMtgDb } from "@repo/mtg-db";

const db = getMtgDb();

interface NewCardImpactPayload {
  new_oracle_id: string;
  candidate_ids?: string[]; // from ANN retrieval; if omitted we query
}

export async function newCardImpactProcessor(
  _jobId: string,
  payload: unknown
): Promise<void> {
  const { new_oracle_id, candidate_ids } = payload as NewCardImpactPayload;

  const newCard = await db.card.findUnique({
    where: { oracleId: new_oracle_id },
    select: { oracleId: true, name: true, typeLine: true, manaValue: true, colors: true },
  });

  if (!newCard) throw new Error(`New card not found: ${new_oracle_id}`);

  // 1. Determine the set of historical cards to check for impact.
  //    Use pre-supplied ANN candidates if available; otherwise fall back
  //    to type + mana-value proximity (same as embed fallback).
  let historicalCandidateIds = candidate_ids ?? [];

  if (historicalCandidateIds.length === 0) {
    const typeClasses = extractTypeClasses(newCard.typeLine);
    const primaryType = typeClasses[0] ?? "Creature";

    const cards = await db.card.findMany({
      where: {
        oracleId: { not: new_oracle_id },
        typeLine: { contains: primaryType },
        manaValue: {
          gte: Math.max(0, newCard.manaValue - 2),
          lte: newCard.manaValue + 2,
        },
      },
      select: { oracleId: true },
      take: 100,
    });

    historicalCandidateIds = cards.map((c) => c.oracleId);
  }

  if (historicalCandidateIds.length === 0) {
    console.log(`[NewCardImpact] ${newCard.name}: no historical candidates found`);
    return;
  }

  // 2. Find which historical cards currently have a top replacement among the
  //    candidates (i.e., any card that shares the same "role space" as new_card).
  //    These are the cards whose rankings may be affected.
  const affectedSources = await db.replacementEdge.findMany({
    where: {
      candidateOracleId: { in: historicalCandidateIds },
      replacementScore: { gte: 40 }, // only meaningful replacements
    },
    select: { sourceOracleId: true },
    distinct: ["sourceOracleId"],
  });

  const affectedSourceIds = affectedSources.map((e) => e.sourceOracleId);

  console.log(
    `[NewCardImpact] ${newCard.name}: ${historicalCandidateIds.length} candidates, ` +
      `${affectedSourceIds.length} potentially affected sources`
  );

  // 3. Enqueue pair-analysis jobs: new card vs each historical candidate
  //    Skip pairs already analyzed or already in the queue (PENDING/RUNNING).
  if (historicalCandidateIds.length > 0) {
    const canonicalPairs = historicalCandidateIds.map((historicalId) => {
      const [a, b] = new_oracle_id < historicalId
        ? [new_oracle_id, historicalId]
        : [historicalId, new_oracle_id];
      return { a, b };
    });

    // Skip pairs that already have a completed PairAnalysis
    const existingAnalyses = await db.pairAnalysis.findMany({
      where: {
        OR: canonicalPairs.map(({ a, b }) => ({ cardAOracleId: a, cardBOracleId: b })),
      },
      select: { cardAOracleId: true, cardBOracleId: true },
    });
    const analyzedSet = new Set(
      existingAnalyses.map(({ cardAOracleId, cardBOracleId }) => `${cardAOracleId}|${cardBOracleId}`)
    );

    // Skip pairs already PENDING or RUNNING in the queue
    const pairKeyFilter = canonicalPairs.map(({ a, b }) =>
      `('${a.replace(/'/g, "''")}','${b.replace(/'/g, "''")}')`
    ).join(",");

    const queuedRows = await db.$queryRawUnsafe<Array<{ a: string; b: string }>>(
      `SELECT
         LEAST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id') AS a,
         GREATEST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id') AS b
       FROM jobs
       WHERE type = 'analyze_pair'
         AND status IN ('PENDING','RUNNING')
         AND (
           LEAST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id'),
           GREATEST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id')
         ) IN (${pairKeyFilter})`
    );
    const queuedSet = new Set(queuedRows.map(({ a, b }) => `${a}|${b}`));

    const newPairs = canonicalPairs.filter(({ a, b }) => {
      const key = `${a}|${b}`;
      return !analyzedSet.has(key) && !queuedSet.has(key);
    });

    if (newPairs.length > 0) {
      await db.job.createMany({
        data: newPairs.map(({ a, b }) => ({
          type: "analyze_pair",
          status: "PENDING",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          payload: { card_a_oracle_id: a, card_b_oracle_id: b } as any,
          clientId: null as string | null,
        })),
        skipDuplicates: true,
      });
    }

    console.log(
      `[NewCardImpact] ${newCard.name}: ${newPairs.length}/${historicalCandidateIds.length} new pair jobs queued ` +
        `(${analyzedSet.size} already analyzed, ${historicalCandidateIds.length - newPairs.length - analyzedSet.size} already queued)`
    );
  }

  // 4. After pairs are analyzed, recompute rankings only for affected sources
  //    plus the new card itself. We schedule this now with a slight delay
  //    by using a separate job that depends on the pair jobs finishing.
  //    In practice this is handled by the pair-analysis processor enqueuing
  //    a ranking job; but we add an explicit one here for affected historical sources.
  if (affectedSourceIds.length > 0) {
    await db.job.create({
      data: {
        type: "recalculate_rankings",
        status: "PENDING",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        payload: { oracle_ids: [...affectedSourceIds, new_oracle_id], reason: `new_card_impact:${new_oracle_id}` } as any,
      },
    });
  }
}

function extractTypeClasses(typeLine: string): string[] {
  const known = [
    "Creature", "Instant", "Sorcery", "Artifact",
    "Enchantment", "Planeswalker", "Land", "Battle",
  ];
  return known.filter((t) => typeLine.includes(t));
}
