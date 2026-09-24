/**
 * voltron-v1 — Voltron deck-building strategy.
 *
 * From the MTG slang glossary:
 *   "Voltron — A deck archetype with the goal of casting one creature, then
 *    using other cards such as Auras and Equipment to enhance that creature
 *    and making it a true threat to the opponent."
 *
 * Picks one or two high-quality creatures as the "Voltron target" and piles
 * on Auras, Equipment, and pump effects to make it lethal.
 * Scores: evasion/indestructible/hexproof creatures first, then Auras and
 * Equipment, then any pump or protection spells.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'voltron-v1' as const;

export const voltronV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const typeText = c.type.toLowerCase();
    const oracle   = (c.oracleText ?? '').toLowerCase();

    // Auras and Equipment are the Voltron engine.
    const isEquipOrAura = typeText.includes('equipment') || typeText.includes('aura');
    const enchantBonus = isEquipOrAura ? 7 : 0;

    // Ideal Voltron targets: evasion + protection keywords.
    const targetBonus =
      isCreature(c) &&
      /flying|hexproof|indestructible|double strike|shroud|protection/i.test(oracle)
        ? 6 : 0;

    // Cards that grant protection or pump the creature.
    const pumpBonus = !isEquipOrAura && /gets \+\d\/\+\d|protection from|hexproof|indestructible/i.test(oracle) ? 3 : 0;

    // Cheap creatures are better Voltron targets (can be cast early).
    const cmcBonus = isCreature(c) && c.cmc <= 3 ? 2 : 0;

    const r = rarityRank(c.rarity) * 1.5;

    return { card: c, score: enchantBonus + targetBonus + pumpBonus + cmcBonus + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard  = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
