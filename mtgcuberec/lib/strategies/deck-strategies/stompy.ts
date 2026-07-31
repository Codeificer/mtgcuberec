/**
 * stompy-v1 — Stompy deck-building strategy.
 *
 * From the MTG slang glossary:
 *   "Stompy — An aggressive mono-green deck consisting of outrageously cheap
 *    fatties, generally with a mana curve topping off at two, and pump spells.
 *    Several Stompy decks run only nine lands total."
 *
 * Prioritises cheap, oversized creatures (high power+toughness relative to
 * CMC) and pump spells. Evasion (trample) is a bonus. Rarity barely matters.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'stompy-v1' as const;

export const stompyV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const oracle = (c.oracleText ?? '').toLowerCase();

    // Cheap big creatures are the whole plan.
    const creatureBonus = isCreature(c) && c.cmc <= 3 ? 5 : isCreature(c) ? 2 : 0;

    // Low CMC is crucial — curve tops at 3–4.
    const cmcBonus = Math.max(0, 5 - c.cmc);

    // Pump spells and combat tricks.
    const pumpBonus =
      /gets \+\d\/\+\d|trample|gets \+\d\/\+0|\+1\/\+1 counter/i.test(oracle) ? 3 : 0;

    // Evasion keywords help push damage through.
    const evasionBonus = /trample|can't be blocked/i.test(oracle) ? 2 : 0;

    // Rarity is nearly irrelevant — Grizzly Bears can win with Stompy.
    const r = rarityRank(c.rarity) * 0.5;

    return { card: c, score: creatureBonus + cmcBonus + pumpBonus + evasionBonus + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard  = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  // Stompy runs very few lands — the deck curves out at 3.
  return { mainboard, sideboard, lands: suggestLands(mainboard, 15), score, scoreBreakdown };
};
