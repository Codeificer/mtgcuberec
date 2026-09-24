/**
 * pillow-fort-v1 — Pillow Fort deck-building strategy.
 *
 * From the MTG slang glossary:
 *   "Pillow Fort — A deck archetype or play strategy that discourages opponents
 *    from attacking a given player. Common examples include populating the
 *    battlefield with deathtouch creatures to block with, taxing the
 *    declare-attackers' step, or a number of similar strategies. The strategy
 *    is inherently defensive."
 *
 * Also draws on:
 *   "Prison — An effect that prevents a creature from attacking and/or blocking."
 *   "Fog — An effect that prevents combat damage that turn."
 *
 * Scores: taxing effects, preventative enchantments (can't attack/block),
 * deathtouch blockers, and fog effects. Win conditions (large finishers or
 * combo pieces) receive a secondary bonus.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'pillow-fort-v1' as const;

export const pillowFortV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const typeText = c.type.toLowerCase();
    const oracle   = (c.oracleText ?? '').toLowerCase();

    // Tax effects — spells cost more, or opponents can't attack freely.
    const taxBonus =
      /spells your opponents cast cost .* more|can't attack (you|unless)/i.test(oracle) ? 7 : 0;

    // Prison / pacifism effects.
    const prisonBonus =
      (typeText.includes('enchantment') || typeText.includes('artifact')) &&
      /can't attack|can't block|doesn't untap/i.test(oracle) ? 6 : 0;

    // Fog effects prevent combat damage.
    const fogBonus =
      /prevent all (combat )?damage|prevent all damage/i.test(oracle) ? 5 : 0;

    // Deathtouch creatures are excellent deterrents.
    const deathtouchBonus = isCreature(c) && /deathtouch/i.test(oracle) ? 4 : 0;

    // High toughness blockers buy time.
    const bigButtBonus = isCreature(c) && /defender|reach/i.test(oracle) ? 3 : 0;

    // Finishers — the pillow fort needs to win eventually.
    const finisherBonus = c.cmc >= 6 && rarityRank(c.rarity) >= 2 ? 3 : 0;

    const r = rarityRank(c.rarity);

    return { card: c, score: taxBonus + prisonBonus + fogBonus + deathtouchBonus + bigButtBonus + finisherBonus + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard  = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
