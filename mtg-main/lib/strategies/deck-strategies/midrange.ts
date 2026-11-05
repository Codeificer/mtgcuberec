/**
 * midrange-v1 — Midrange deck-building strategy.
 *
 * Targets the 3–4 CMC sweet spot with efficient threats and removal.
 * From the MTG slang glossary:
 *   "Midrange — A general archetype of deck focused on playing for the best
 *    efficiency on all spells. Proactive decks that flip the standard
 *    aggro-control archetype by playing fewer curve fillers and more efficient
 *    removal and card advantage."
 *
 * The strategy favours creatures and spells in the 3–5 CMC range, rewards
 * removal-word oracle text, and uses rarity as a tiebreaker.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'midrange-v1' as const;

export const midrangeV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const oracle = (c.oracleText ?? '').toLowerCase();

    // CMC 3–4 is the midrange sweet spot; 5 is fine too.
    const cmcBonus =
      (c.cmc === 3 || c.cmc === 4) ? 5 :
      (c.cmc === 5)                 ? 3 :
      (c.cmc === 2)                 ? 2 : 0;

    // Creatures in the mid-range are the primary plan.
    const creatureBonus = isCreature(c) && c.cmc >= 3 && c.cmc <= 5 ? 3 : 0;

    // Efficient removal keeps the board clear.
    const removalBonus = /destroy|exile|damage.*creature|fight/i.test(oracle) ? 3 : 0;

    // Card advantage keeps gas flowing.
    const cardAdvBonus = /draw a card|draw two|investigate|create a clue/i.test(oracle) ? 2 : 0;

    const r = rarityRank(c.rarity) * 2;

    return { card: c, score: cmcBonus + creatureBonus + removalBonus + cardAdvBonus + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard  = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
