/**
 * goodstuff-v1 — Best-cards deck-building strategy.
 *
 * Picks the highest-rarity, most impactful cards from the drafted pool
 * regardless of colour or archetype theme. Rarity is the primary signal;
 * CMC 2–4 gets a small bonus to favour playable power over uncastable bombs.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'goodstuff-v1' as const;

export const goodstuffV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const r = rarityRank(c.rarity) * 3;
    const cmcBonus = c.cmc >= 2 && c.cmc <= 4 ? 2 : c.cmc === 1 ? 1 : 0;
    return { card: c, score: r + cmcBonus };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
