/**
 * random-v1 — Deterministic random AI strategy.
 *
 * Picks cards using a seeded PRNG derived from the draft context so results are
 * reproducible given the same seed, round, turn, and seat. Used as the fallback
 * for all unknown strategy names (spec §22).
 */

import type { AIStrategy } from '../engine';
import { makePRNG, shuffleInPlace } from '../engine';

export const STRATEGY_NAME = 'random-v1' as const;

export const randomV1Strategy: AIStrategy = ({
  packCards,
  requiredSelections,
  requiredBurns,
  seed,
  round,
  turnInPack,
  seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const pool = [...available];

  const rng = makePRNG(`ai:${seed}:${seatPosition}:${round}:${turnInPack}`);
  shuffleInPlace(pool, rng);

  const pickedCardIds = pool.slice(0, requiredSelections);
  const burnedCardIds = pool.slice(requiredSelections, requiredSelections + requiredBurns);

  return { pickedCardIds, burnedCardIds };
};
