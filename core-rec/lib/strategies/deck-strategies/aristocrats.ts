/**
 * aristocrats-v1 — Aristocrats deck-building strategy.
 *
 * From the MTG slang glossary:
 *   "Aristocrat — A deck archetype ('Aristocrats') that aims to benefit from
 *    sacrificing its own cards. A creature with an activated ability involving
 *    sacrificing another creature."
 *
 * Strategy: drain life by repeatedly sacrificing and recurring small creatures.
 * Scores sacrifice outlets, death triggers, token producers, and recursive
 * creatures highly. Rarity is a secondary signal.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'aristocrats-v1' as const;

export const aristocratsV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const oracle = (c.oracleText ?? '').toLowerCase();

    // Sacrifice outlets — pay-offs for sacrificing.
    const sacOutletBonus =
      /sacrifice (a |another |a creature|target creature)|whenever .* dies|whenever .* is put into a graveyard/i.test(oracle) ? 6 : 0;

    // Death triggers (when a creature dies, something good happens).
    const deathTriggerBonus =
      /whenever a creature (you control )?dies/i.test(oracle) ? 5 : 0;

    // Token producers fill the sacrifice engine.
    const tokenBonus =
      /create.*token|put.*token/i.test(oracle) ? 4 : 0;

    // Recursive creatures come back after being sacrificed.
    const recursionBonus =
      /return .* to (your hand|the battlefield) from (the|your) graveyard/i.test(oracle) &&
      isCreature(c) ? 4 : 0;

    // Lifelink and drain effects are the payoff.
    const drainBonus =
      /lifelink|you gain.*life|opponent.*loses.*life|drain/i.test(oracle) ? 3 : 0;

    // Cheap creatures feed the engine better.
    const cmcBonus = isCreature(c) && c.cmc <= 2 ? 2 : 0;

    const r = rarityRank(c.rarity);

    return { card: c, score: sacOutletBonus + deathTriggerBonus + tokenBonus + recursionBonus + drainBonus + cmcBonus + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard  = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
