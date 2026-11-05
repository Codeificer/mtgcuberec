/**
 * combo-v1 — Combo deck-building strategy.
 *
 * From the MTG slang glossary:
 *   "Combo — One of the three basic archetypes along with aggro and control.
 *    A deck or archetype which uses a combo as its victory condition. The deck
 *    is designed entirely for the purpose of setting up and protecting the combo."
 *   "Go off — When a combo player does their (usually game-winning) combo."
 *   "Engine — A card or combination of cards that produce a powerful and
 *    repeatable effect."
 *
 * Identifies combo-enabling patterns in oracle text: tutors, draw engines,
 * free/cost-reduction spells, infinite-mana producers, and cards that produce
 * many triggers. Rarity is a strong signal since powerful combo pieces tend
 * to be rare/mythic.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'combo-v1' as const;

export const comboV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const typeText = c.type.toLowerCase();
    const oracle   = (c.oracleText ?? '').toLowerCase();

    // Tutors find the other half of the combo.
    const tutorBonus =
      /search your library for a card|search your library for (a|an) (instant|sorcery|creature|artifact|enchantment)/i.test(oracle) ? 7 : 0;

    // Draw-engine cards refuel until the combo is assembled.
    const drawEngineBonus =
      /draw (two|three|four|x) cards|draw cards equal|whenever .* draw/i.test(oracle) ? 6 : 0;

    // Infinite mana / untap loops.
    const infiniteBonus =
      /add .* mana.*for each|untap (all|each|target artifact|target land|target permanent)/i.test(oracle) ? 6 :
      /whenever .* tap.*add/i.test(oracle) ? 4 : 0;

    // "Goes wide" immediately for a kill — token spam finishing combos.
    const goOffBonus =
      /create x .*token|each opponent loses.*life.*for each/i.test(oracle) ? 5 : 0;

    // Cantrips cycle through the deck cheaply.
    const cantripBonus =
      c.cmc <= 2 && /draw a card/i.test(oracle) &&
      (typeText.includes('instant') || typeText.includes('sorcery')) ? 3 : 0;

    // Storm and cascade can generate explosive plays.
    const stormBonus = /storm|cascade/i.test(oracle) ? 5 : 0;

    // Mana rocks accelerate combo setups.
    const manaBonus =
      typeText.includes('artifact') && /: add|: add \{[cwubrgCWUBRG]\}/i.test(oracle) ? 4 : 0;

    const r = rarityRank(c.rarity) * 2.5;

    return { card: c, score: tutorBonus + drawEngineBonus + infiniteBonus + goOffBonus + cantripBonus + stormBonus + manaBonus + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard  = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
