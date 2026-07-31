/**
 * greedy-v1 — Value-maximising AI strategy.
 *
 * Scores every available card in the pack by intrinsic power-level signals and
 * picks the highest-scoring cards. Deterministic: ties are broken with the same
 * seeded PRNG used by random-v1 so the AI is still reproducible.
 *
 * Scoring (additive):
 *   Rarity:   mythic=4  rare=3  uncommon=2  common=1
 *   CMC band: 2–4 CMC   → +0.5  (draft sweet-spot)
 *   Burn:     lowest-scoring remaining cards are burned
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'greedy-v1' as const;

// ---------------------------------------------------------------------------
// Scoring helpers
// ---------------------------------------------------------------------------

const RARITY_SCORE: Record<string, number> = {
  mythic: 4,
  rare: 3,
  uncommon: 2,
  common: 1,
};

function rarityScore(rarity: string): number {
  return RARITY_SCORE[rarity.toLowerCase()] ?? 1;
}

function cmcBonus(cmc: number): number {
  return cmc >= 2 && cmc <= 4 ? 0.5 : 0;
}

/**
 * Compute an intrinsic score for a card.
 * Higher is better — the AI always prefers higher-scored cards.
 */
export function scoreCard(card: Pick<DraftCardEntry, 'rarity' | 'cmc'>): number {
  return rarityScore(card.rarity) + cmcBonus(card.cmc);
}

// ---------------------------------------------------------------------------
// Strategy
// ---------------------------------------------------------------------------

export const greedyV1Strategy: AIStrategy = ({
  packCards,
  allPackCardDetails,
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

  // Score each available card id, using PRNG value as a fractional tiebreaker
  const rng = makePRNG(`greedy:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const tiebreaker = new Map<string, number>(
    available.map(id => [id, rng()]),
  );

  const scored = available.map(id => {
    const detail = detailById.get(id);
    const base = detail ? scoreCard(detail) : 1; // unknown card → treat as common
    return { id, score: base + (tiebreaker.get(id) ?? 0) * 0.01 };
  });

  // Sort descending — highest score first
  scored.sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  // Burn from the bottom (lowest value cards).
  // Guard: slice(-0) === slice(0) returns the full array, so short-circuit when 0.
  const remaining = scored.slice(requiredSelections);
  const burnedCardIds = requiredBurns > 0 ? remaining.slice(-requiredBurns).map(x => x.id) : [];

  return { pickedCardIds, burnedCardIds };
};
