/**
 * superfriends-v1 — Superfriends deck-building strategy.
 *
 * From the MTG slang glossary:
 *   "Superfriends — A deck primarily focused on planeswalkers."
 *
 * Strategy: run as many planeswalkers as possible backed by cheap removal and
 * a defensive creature package to protect them. Every planeswalker scores very
 * highly. Creatures that protect planeswalkers (blockers, fliers, tokens) are
 * secondary picks. Removal keeps attackers away from walkers.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'superfriends-v1' as const;

export const superfiendsV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const typeText = c.type.toLowerCase();
    const oracle   = (c.oracleText ?? '').toLowerCase();

    // Planeswalkers are the whole point.
    const walkerBonus = typeText.includes('planeswalker') ? 10 : 0;

    // Removal to protect the walkers.
    const removalBonus = /destroy|exile|damage.*creature|bounces|return.*to.*hand/i.test(oracle) ? 4 : 0;

    // Cheap blockers and creatures that make tokens protect walkers.
    const defBonus =
      isCreature(c) && c.cmc <= 3 && /flying|deathtouch|defender|vigilance/i.test(oracle) ? 3 :
      isCreature(c) && /create.*token/i.test(oracle) ? 3 : 0;

    // Loyalty counter manipulation (proliferate).
    const proliferateBonus = /proliferate|add a loyalty counter/i.test(oracle) ? 4 : 0;

    // Card draw keeps planeswalker options open.
    const drawBonus = /draw a card|draw two/i.test(oracle) ? 2 : 0;

    const r = rarityRank(c.rarity) * 1.5;

    return { card: c, score: walkerBonus + removalBonus + defBonus + proliferateBonus + drawBonus + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard  = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
