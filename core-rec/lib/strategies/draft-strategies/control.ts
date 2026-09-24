/**
 * control-v1 — Control pick strategy.
 *
 * Drafts removal, counterspells, card draw, and high-CMC finishers.
 * Prefers instants and sorceries that answer threats or refuel the hand.
 * Burns small aggressive creatures since control doesn't want to beatdown.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'control-v1' as const;

export function scoreForControl(card: DraftCardEntry): number {
  const typeText = card.type.toLowerCase();
  const oracle = (card.oracleText ?? '').toLowerCase();
  const isSpell = typeText.includes('instant') || typeText.includes('sorcery') || typeText.includes('enchantment');

  // Removal and counters are the core.
  const removalBonus = /destroy|exile|counter target|bounce|return.*to.*hand/i.test(oracle) ? 6 : 0;

  // Card draw fuels the control engine.
  const drawBonus = /draw (a|two|three) card/i.test(oracle) ? 4 : 0;

  // High-CMC finishers win the long game.
  const finisherBonus = card.cmc >= 6 ? 3 : card.cmc >= 5 ? 1 : 0;

  // Spells over creatures.
  const spellBonus = isSpell ? 2 : 0;

  // Rarity is important — powerful control cards tend to be rare/mythic.
  const r = { mythic: 2, rare: 1.5, uncommon: 0.8, common: 0.3 }[card.rarity.toLowerCase()] ?? 0.3;

  return removalBonus + drawBonus + finisherBonus + spellBonus + r;
}

export const controlV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`control:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForControl(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  // Burn cheap aggressive creatures — not what control needs.
  const burnedCardIds = requiredBurns > 0
    ? [...remaining]
        .sort((a, b) => {
          const ca = detailById.get(a.id);
          const cb = detailById.get(b.id);
          // Prefer to burn cheap creatures first.
          const scoreA = ca?.type.toLowerCase().includes('creature') && (ca?.cmc ?? 0) <= 2 ? 10 : 0;
          const scoreB = cb?.type.toLowerCase().includes('creature') && (cb?.cmc ?? 0) <= 2 ? 10 : 0;
          return scoreB - scoreA;
        })
        .slice(0, requiredBurns).map(x => x.id)
    : [];

  return { pickedCardIds, burnedCardIds };
};
