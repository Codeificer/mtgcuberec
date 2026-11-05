/**
 * reanimator-v1 — Reanimator pick strategy.
 *
 * Drafts graveyard-fill enablers (self-mill, loot, discard outlets) and
 * reanimation spells, plus large CMC 6+ creatures as targets.
 * Burns small efficient creatures — reanimator wants only big targets and enablers.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'reanimator-v1' as const;

export function scoreForReanimator(card: DraftCardEntry): number {
  const typeText = card.type.toLowerCase();
  const oracle = (card.oracleText ?? '').toLowerCase();

  // Reanimation spells — the payoff.
  const reanimateBonus =
    /return.*graveyard.*to.*battlefield|put.*graveyard.*onto the battlefield|reanimate/i.test(oracle) ? 9 : 0;

  // Self-mill and discard outlets — fill the graveyard.
  const enableBonus =
    /discard a card|put.*top.*graveyard|mill|you may discard/i.test(oracle) &&
    (typeText.includes('instant') || typeText.includes('sorcery') || typeText.includes('creature'))
      ? 6 : 0;

  // Big targets — the bigger the better.
  const targetBonus =
    typeText.includes('creature') && card.cmc >= 7 ? 8 :
    typeText.includes('creature') && card.cmc >= 6 ? 6 :
    typeText.includes('creature') && card.cmc >= 5 ? 3 : 0;

  const r = { mythic: 2, rare: 1.5, uncommon: 0.8, common: 0.3 }[card.rarity.toLowerCase()] ?? 0.3;

  return reanimateBonus + enableBonus + targetBonus + r;
}

export const reanimatorV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`reanimator:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForReanimator(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  // Burn cheap mid-range creatures — not enablers and not targets.
  const burnedCardIds = requiredBurns > 0 ? remaining.slice(-requiredBurns).map(x => x.id) : [];

  return { pickedCardIds, burnedCardIds };
};
