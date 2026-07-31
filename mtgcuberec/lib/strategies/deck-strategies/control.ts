/**
 * control-v1 — Control deck-building strategy.
 *
 * Loads up on removal, counters, and late-game finishers.
 * Instants, sorceries, and enchantments are preferred; high-CMC cards with
 * impactful oracle text (destroy, exile, counter, bounce, draw) score highest.
 * Rarity is double-weighted to favour powerful finishers.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'control-v1' as const;

export const controlV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const typeText = c.type.toLowerCase();
    const spellBonus =
      typeText.includes('instant') ||
      typeText.includes('sorcery') ||
      typeText.includes('enchantment') ? 3 : 0;
    const cmcScore = Math.min(c.cmc, 6); // higher CMC = more impactful finisher
    const r = rarityRank(c.rarity) * 2;
    const textBonus = /destroy|exile|counter|bounce|draw/i.test(c.oracleText ?? '') ? 2 : 0;
    return { card: c, score: spellBonus + cmcScore + r + textBonus };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
