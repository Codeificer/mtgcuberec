/**
 * ramp-v1 — Ramp deck-building strategy.
 *
 * From the MTG slang glossary:
 *   "Ramp — An effect that accelerates your mana, giving you an additional,
 *    reusable mana source beyond the usual one land per turn."
 *   "UBER — Ultimate Big Endgame Ramp. A strategy that accelerates mana and
 *    survives the early game to win with expensive late-game threats."
 *
 * Prioritises mana acceleration (cheap spells that add mana or search lands)
 * and high-CMC finishers. The mid-game is bridged with defensive creatures.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'ramp-v1' as const;

export const rampV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const oracle = (c.oracleText ?? '').toLowerCase();

    // Cheap mana ramp spells — search for land, add extra mana.
    const rampBonus =
      c.cmc <= 3 && /search your library for.*land|put.*land.*onto the battlefield|add.*mana|you may play an additional land/i.test(oracle) ? 7 : 0;

    // Big finishers (CMC 6+) are the payoff.
    const fattyBonus = c.cmc >= 6 ? (c.cmc >= 8 ? 6 : 4) : 0;

    // Defensive early creatures buy time.
    const defBonus = isCreature(c) && c.cmc <= 3 && /reach|defender|\+0\/\+\d|vigilance/i.test(oracle) ? 2 : 0;

    // Mid-size value creatures (CMC 4–5) that also draw or ramp.
    const valueBonus =
      c.cmc >= 4 && c.cmc <= 5 && /draw|search your library|create.*token/i.test(oracle) ? 3 : 0;

    const r = rarityRank(c.rarity) * 1.5;

    return { card: c, score: rampBonus + fattyBonus + defBonus + valueBonus + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard  = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  // Ramp decks want lots of lands — 18.
  return { mainboard, sideboard, lands: suggestLands(mainboard, 18), score, scoreBreakdown };
};
