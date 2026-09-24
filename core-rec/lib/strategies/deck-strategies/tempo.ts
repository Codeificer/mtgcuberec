/**
 * tempo-v1 — Tempo deck-building strategy.
 *
 * Balances mid-range creatures with cheap interaction spells.
 * Cards in the 2–3 CMC sweet spot are heavily favoured, with a small bonus
 * for interaction keywords (counter, bounce, tap, flash). Rarity breaks ties.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'tempo-v1' as const;

export const tempoV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const creatureBonus = isCreature(c) ? 2 : 0;
    const cmcBonus = (c.cmc === 2 || c.cmc === 3) ? 4 : (c.cmc === 1 || c.cmc === 4) ? 2 : 0;
    const r = rarityRank(c.rarity);
    const interactionBonus = /counter|bounce|tap|flash/i.test(c.oracleText ?? '') ? 2 : 0;
    return { card: c, score: creatureBonus + cmcBonus + r + interactionBonus };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
