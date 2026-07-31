/**
 * synergy-v1 — Colour & type synergy AI strategy.
 *
 * Extends greedy-v1 scoring with pool-awareness:
 *
 *   +2  for each card colour that already appears in ≥30 % of the drafted pool
 *   +1  if the card's broad type is currently under-represented in the pool
 *       (creatures < 40 % of drafted cards, or spells < 25 %)
 *
 * When the drafted pool is empty the strategy degrades gracefully to greedy-v1.
 *
 * Burns follow greedy logic: lowest-scoring cards are burned first.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';
import { scoreCard } from './greedy';

export const STRATEGY_NAME = 'synergy-v1' as const;

// ---------------------------------------------------------------------------
// Pool analysis helpers
// ---------------------------------------------------------------------------

type PoolStats = {
  /** Fraction of drafted cards that share each colour (W/U/B/R/G). */
  colourFreq: Map<string, number>;
  /** Fraction of drafted cards that are creatures. */
  creatureFraction: number;
  /** Fraction of drafted cards that are instants or sorceries. */
  spellFraction: number;
};

function analysePool(draftedDetails: DraftCardEntry[]): PoolStats {
  const total = draftedDetails.length;
  if (total === 0) {
    return { colourFreq: new Map(), creatureFraction: 0, spellFraction: 0 };
  }

  const colourCounts = new Map<string, number>();
  let creatureCount = 0;
  let spellCount = 0;

  for (const card of draftedDetails) {
    for (const c of card.colors) {
      colourCounts.set(c, (colourCounts.get(c) ?? 0) + 1);
    }
    const typeLower = card.type.toLowerCase();
    if (typeLower.includes('creature')) creatureCount++;
    if (typeLower.includes('instant') || typeLower.includes('sorcery')) spellCount++;
  }

  const colourFreq = new Map<string, number>(
    [...colourCounts.entries()].map(([c, n]) => [c, n / total]),
  );

  return {
    colourFreq,
    creatureFraction: creatureCount / total,
    spellFraction: spellCount / total,
  };
}

// ---------------------------------------------------------------------------
// Synergy score on top of base (greedy) score
// ---------------------------------------------------------------------------

function synergyBonus(
  card: Pick<DraftCardEntry, 'colors' | 'type'>,
  pool: PoolStats,
): number {
  let bonus = 0;

  // +2 for each dominant colour (≥30 % of pool)
  for (const colour of card.colors) {
    if ((pool.colourFreq.get(colour) ?? 0) >= 0.3) {
      bonus += 2;
    }
  }

  const typeLower = card.type.toLowerCase();

  // +1 if adding a creature fills a gap (pool is creature-light)
  if (typeLower.includes('creature') && pool.creatureFraction < 0.4) {
    bonus += 1;
  }

  // +1 if adding a spell fills a gap (pool is spell-light)
  if (
    (typeLower.includes('instant') || typeLower.includes('sorcery')) &&
    pool.spellFraction < 0.25
  ) {
    bonus += 1;
  }

  return bonus;
}

// ---------------------------------------------------------------------------
// Strategy
// ---------------------------------------------------------------------------

export const synergyV1Strategy: AIStrategy = ({
  packCards,
  allPackCardDetails,
  alreadyDraftedIds,
  requiredSelections,
  requiredBurns,
  seed,
  round,
  turnInPack,
  seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);

  // Build a detail lookup keyed by pack-card id
  const detailById = new Map<string, DraftCardEntry>(
    allPackCardDetails.map(d => [d.cubeCardId, d]),
  );

  // Analyse what the AI already has drafted (pool awareness)
  const draftedDetails: DraftCardEntry[] = alreadyDraftedIds
    .map(id => detailById.get(id))
    .filter((d): d is DraftCardEntry => d !== undefined);

  const pool = analysePool(draftedDetails);

  // Tiebreaker PRNG
  const rng = makePRNG(`synergy:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const tiebreaker = new Map<string, number>(
    available.map(id => [id, rng()]),
  );

  const scored = available.map(id => {
    const detail = detailById.get(id);
    const base = detail ? scoreCard(detail) : 1;
    const syn = detail ? synergyBonus(detail, pool) : 0;
    return { id, score: base + syn + (tiebreaker.get(id) ?? 0) * 0.01 };
  });

  scored.sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  // Guard: slice(-0) === slice(0) returns the full array, so short-circuit when 0.
  const remaining = scored.slice(requiredSelections);
  const burnedCardIds = requiredBurns > 0 ? remaining.slice(-requiredBurns).map(x => x.id) : [];

  return { pickedCardIds, burnedCardIds };
};
