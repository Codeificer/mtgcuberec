/**
 * optimization-v1 — Cube Optimization strategy.
 *
 * Scores every cube card as a candidate for cutting and every candidate card
 * as a potential addition, then pairs them into swap suggestions that move
 * the cube toward the chosen goal:
 *
 *   higher-synergy   — cut low-synergy cards; add cards with more keyword
 *                      overlap with the existing pool.
 *   faster-games     — cut high-CMC cards; add efficient threats and interaction.
 *   more-interaction — cut tap-out threats; add removal, counters, and discard.
 */

import type { CubeOptimizationStrategy, OptimizationCard, OptimizationContext, OptimizationReport } from './lib';
import { isLand, KEYWORDS } from './lib';

// ---------------------------------------------------------------------------
// Per-goal card scoring
// ---------------------------------------------------------------------------

function cubeSynergyScore(card: OptimizationCard, cubeCards: OptimizationCard[]): number {
  const text = (card.oracleText ?? '').toLowerCase();
  let hits = 0;
  for (const kw of KEYWORDS) {
    const freq = cubeCards.filter(c => (c.oracleText ?? '').toLowerCase().includes(kw)).length;
    if (text.includes(kw)) hits += freq;
  }
  return hits;
}

function efficiencyScore(card: OptimizationCard): number {
  // Lower CMC is better; reward keywords that advance the board quickly
  let s = Math.max(0, 6 - card.cmc) * 4;
  const text = (card.oracleText ?? '').toLowerCase();
  const FAST = ['haste', 'flash', 'prowess', 'free', 'cascade', 'first strike', 'double strike'];
  s += FAST.filter(k => text.includes(k)).length * 3;
  return s;
}

function interactionScore(card: OptimizationCard): number {
  const text = (card.oracleText ?? '').toLowerCase();
  const INTERACTION = ['counter', 'destroy', 'exile', 'discard', 'sacrifice', 'return', '-1/-1', 'tap', 'wrath'];
  return INTERACTION.filter(k => text.includes(k)).length * 5;
}

function cardGoalScore(card: OptimizationCard, goal: OptimizationContext['goal'], cubeCards: OptimizationCard[]): number {
  switch (goal) {
    case 'higher-synergy': return cubeSynergyScore(card, cubeCards);
    case 'faster-games':   return efficiencyScore(card);
    case 'more-interaction': return interactionScore(card);
  }
}

// ---------------------------------------------------------------------------
// Strategy
// ---------------------------------------------------------------------------

export const optimizationV1Strategy: CubeOptimizationStrategy = (ctx, limit) => {
  const { cubeCards, candidates, goal } = ctx;

  const nonLandCube = cubeCards.filter(c => !isLand(c));
  const nonLandCandidates = candidates.filter(c => !isLand(c));

  // Score all cube cards (lower = weaker fit → better cut candidate)
  const cubeScored = nonLandCube
    .map(c => ({ card: c, score: cardGoalScore(c, goal, nonLandCube) }))
    .sort((a, b) => a.score - b.score); // ascending: weakest first

  // Score all candidates (higher = better addition)
  const candidateScored = nonLandCandidates
    .map(c => ({ card: c, score: cardGoalScore(c, goal, nonLandCube) }))
    .sort((a, b) => b.score - a.score); // descending: best first

  // Pair weakest cube cards with best candidates
  const swaps = [];
  const usedCandidates = new Set<string>();

  for (const { card: cut } of cubeScored) {
    if (swaps.length >= limit) break;

    // Find best unused candidate that isn't already in the cube
    const cubeIds = new Set(cubeCards.map(c => c.scryfallId));
    const match = candidateScored.find(
      ({ card }) => !usedCandidates.has(card.scryfallId) && !cubeIds.has(card.scryfallId),
    );
    if (!match) break;

    usedCandidates.add(match.card.scryfallId);

    const goalLabel: Record<OptimizationContext['goal'], string> = {
      'higher-synergy':   'higher keyword synergy with the rest of the cube',
      'faster-games':     'a lower, more efficient mana cost',
      'more-interaction': 'more interactive effects (removal / counters)',
    };

    swaps.push({
      cut,
      add: match.card,
      reason: `Replacing a lower-scoring card with one that offers ${goalLabel[goal]}.`,
      improvementScore: Math.max(0, match.score - cubeScored.find(x => x.card.scryfallId === cut.scryfallId)!.score),
    });
  }

  const goalLabels: Record<OptimizationContext['goal'], string> = {
    'higher-synergy':   'increase keyword synergy across the cube',
    'faster-games':     'speed up games with more efficient cards',
    'more-interaction': 'add more interactive spells',
  };

  return {
    goal,
    swaps,
    summary: `Found ${swaps.length} swap(s) to ${goalLabels[goal]}.`,
  } satisfies OptimizationReport;
};
