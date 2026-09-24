/**
 * burn-v1 — Burn / Red Deck Wins deck-building strategy.
 *
 * From the MTG slang glossary:
 *   "Burn — Direct damage. RDW — Red Deck Wins, used to describe a
 *    monocolored Red Burn deck."
 *   "Sligh — A mono-red deck archetype that usually wins by gaining tempo on
 *    the opponent by playing cheap creatures followed by red damage spells
 *    that are used to destroy possible blockers."
 *
 * Prioritises cheap direct-damage spells and low-CMC aggressive creatures.
 * Anything that deals damage to players or "goes to the dome" scores highest.
 * Rarity is de-weighted — burn doesn't care about rarity, it cares about speed.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'burn-v1' as const;

export const burnV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const typeText = c.type.toLowerCase();
    const oracle   = (c.oracleText ?? '').toLowerCase();

    // Instants and sorceries that deal damage are core.
    const isSpell   = typeText.includes('instant') || typeText.includes('sorcery');
    const dealsDmg  = /deals? \d+ damage|damage to (any target|target player|each opponent)/i.test(oracle);
    const burnBonus = isSpell && dealsDmg ? 7 : dealsDmg ? 4 : 0;

    // Hasty or evasive cheap creatures are excellent.
    const creatureBonus =
      isCreature(c) && c.cmc <= 2 && /haste|first strike|menace|trample/i.test(oracle) ? 5 :
      isCreature(c) && c.cmc <= 2                                                        ? 3 : 0;

    // Low CMC is everything for burn.
    const cmcScore = Math.max(0, 5 - c.cmc);

    // Rarity barely matters for burn — a common Lightning Bolt beats a mythic 7-drop.
    const r = rarityRank(c.rarity) * 0.5;

    return { card: c, score: burnBonus + creatureBonus + cmcScore + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard  = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  // Burn runs very few lands — 15 is correct for a fast burn deck.
  return { mainboard, sideboard, lands: suggestLands(mainboard, 15), score, scoreBreakdown };
};
