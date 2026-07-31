/**
 * reanimator-v1 — Reanimator deck-building strategy.
 *
 * From the MTG slang glossary:
 *   "Reanimation — An effect that returns a card from a graveyard directly to
 *    the battlefield. Named for the card Reanimate, from Tempest."
 *
 * Strategy: cheat massive creatures into play via graveyard recursion.
 * Scores discard outlets and self-mill effects (to fill the graveyard) and
 * reanimation spells (return from graveyard to battlefield) highly.
 * The targets are the biggest, most impactful creatures in the pool.
 */

import type { DeckStrategy, BuiltDeck } from './lib';
import { isLand, isCreature, rarityRank, suggestLands, scoreDeck } from './lib';

export const STRATEGY_NAME = 'reanimator-v1' as const;

export const reanimatorV1Strategy: DeckStrategy = (pool, deckSize = 23): BuiltDeck => {
  const nonLand = pool.filter(c => !isLand(c));

  const scored = nonLand.map(c => {
    const typeText = c.type.toLowerCase();
    const oracle   = (c.oracleText ?? '').toLowerCase();

    // Reanimation spells — return from graveyard to battlefield.
    const reanimateBonus =
      /return.*graveyard.*to.*battlefield|put.*graveyard.*onto the battlefield|reanimate/i.test(oracle) ? 8 : 0;

    // Discard and self-mill to fill the graveyard.
    const enableBonus =
      /discard a card|put.*top.*graveyard|mill|you may discard/i.test(oracle) &&
      (typeText.includes('instant') || typeText.includes('sorcery') || typeText.includes('creature'))
        ? 5 : 0;

    // Big expensive creatures are ideal reanimation targets.
    const targetBonus = isCreature(c) && c.cmc >= 6 ? (c.cmc >= 8 ? 8 : 6) : 0;

    // High rarity creatures are usually more impactful as targets.
    const r = rarityRank(c.rarity) * 2;

    return { card: c, score: reanimateBonus + enableBonus + targetBonus + r };
  }).sort((a, b) => b.score - a.score);

  const mainboard = scored.slice(0, deckSize).map(s => s.card);
  const sideboard  = scored.slice(deckSize).map(s => s.card);
  const { score, breakdown: scoreBreakdown } = scoreDeck(mainboard);
  return { mainboard, sideboard, lands: suggestLands(mainboard, 17), score, scoreBreakdown };
};
