/**
 * aggro-v1 — Aggro deck-building strategy.
 *
 * Prioritises low-CMC creatures to build a fast, aggressive deck.
 * Low mana cost is the primary signal; creatures are preferred over spells
 * at the same cost. Rarity acts as a tiebreaker.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'aggro-v1' as const;

export const aggroV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const creatureBonus = isCreature(c) ? 3 : 0;
    const cmcScore = Math.max(0, 6 - c.cmc); // lower CMC = higher score
    const r = rarityRank(c.rarity);
    return { card: c, score: creatureBonus + cmcScore + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
