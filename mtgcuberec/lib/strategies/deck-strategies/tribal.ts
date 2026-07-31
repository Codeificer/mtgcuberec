/**
 * tribal-v1 — Tribal / Typal deck-building strategy.
 *
 * From the MTG slang glossary:
 *   "Tribal / Typal — A deck or strategy that relies on using many creatures
 *    that share a creature type and/or mechanically care about that creature
 *    type. Typal decks aim to utilise the unique strengths of a creature type
 *    to their advantage."
 *   "Anthem — Any effect that buffs or pumps all a player's creatures."
 *
 * Selects the most common creature type in the pool and maximises it.
 * Creatures of that type score highest; Lord/Anthem effects that buff a
 * tribe (e.g. "+1/+1 to [type] creatures") are rewarded. Cheap tribal
 * spells seal the deal.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'tribal-v1' as const;

/** Extract creature subtypes from a type line, e.g. "Human Wizard" → ["Human","Wizard"]. */
function getSubtypes(typeText: string): string[] {
  const dashIdx = typeText.indexOf('—');
  if (dashIdx === -1) return [];
  return typeText.slice(dashIdx + 1).trim().split(/\s+/).filter(Boolean);
}

export const tribalV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));
  const creatures = nonLand.filter(isCreature);

  // Count creature-type frequencies to find the dominant tribe.
  const typeCounts = new Map<string, number>();
  for (const c of creatures) {
    for (const subtype of getSubtypes(c.type)) {
      typeCounts.set(subtype, (typeCounts.get(subtype) ?? 0) + 1);
    }
  }

  // The dominant type (most frequent); fall back to empty string (no tribal bonus).
  const dominantType = [...typeCounts.entries()]
    .sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';

  const scored = nonLand.map(c => {
    const typeText = c.type;
    const oracle   = (c.oracleText ?? '').toLowerCase();

    // Creatures of the dominant tribe.
    const tribeBonus = isCreature(c) && dominantType && typeText.includes(dominantType) ? 7 : 0;

    // Lord effects: "+1/+1 to [tribe]" or "other [tribe] creatures get".
    const lordBonus =
      dominantType &&
      new RegExp(`other ${dominantType.toLowerCase()} creatures get|${dominantType.toLowerCase()} creatures you control get`, 'i').test(oracle)
        ? 6 : 0;

    // Anthem effects benefit any creature-heavy deck.
    const anthemBonus = /creatures you control get \+\d\/\+\d/i.test(oracle) ? 4 : 0;

    // Cheap tribal creatures are best for curving out.
    const cmcBonus = isCreature(c) && c.cmc <= 3 ? 2 : 0;

    const r = rarityRank(c.rarity);

    return { card: c, score: tribeBonus + lordBonus + anthemBonus + cmcBonus + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard  = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
