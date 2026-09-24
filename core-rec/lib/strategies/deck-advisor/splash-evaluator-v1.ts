/**
 * splash-evaluator-v1 — Splash Evaluator strategy.
 *
 * Determines whether adding a third (or fourth) colour to the deck is
 * worthwhile by weighing the power gain against the mana-consistency cost.
 *
 * For each colour not already in the mainboard, the strategy:
 *   1. Counts how many available cards in that colour are above a quality
 *      threshold (rare/mythic, or high signal-count).
 *   2. Estimates the number of splash fixers needed.
 *   3. Computes a splash score: powerGain − consistencyCost.
 *
 * Returns a recommendation per splashable colour, ordered by splash score.
 */

import type { DeckAdvisorStrategy, DeckAdvisorReport, AdvisorCard } from './lib';
import { isLand, rarityRank } from './lib';

const COLOURS = ['W', 'U', 'B', 'R', 'G'];

function isFixer(c: AdvisorCard): boolean {
  const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
  return isLand(c) || (text.includes('add') && text.includes('mana of any'));
}

export const splashEvaluatorV1Strategy: DeckAdvisorStrategy = (ctx, limit) => {
  const { mainboard, available } = ctx;
  const nonLand = mainboard.filter(c => !isLand(c));

  // Colours already in the deck
  const deckColours = new Set(nonLand.flatMap(c => c.colors));

  const splashCandidates: Array<{ colour: string; score: number; cards: AdvisorCard[]; fixersNeeded: number }> = [];

  for (const col of COLOURS) {
    if (deckColours.has(col)) continue; // already a main colour

    // Available single-colour cards in this colour above quality bar
    const qualityCards = available.filter(c =>
      !isLand(c) && c.colors.length === 1 && c.colors[0] === col && rarityRank(c.rarity) >= 3,
    );
    if (!qualityCards.length) continue;

    // Fixers needed: roughly 2 per splashed colour
    const fixersNeeded = 2;
    const fixersAvailable = available.filter(c => isFixer(c) && c.colorIdentity.includes(col)).length;

    // Power gain: sum of rarity ranks of the best available splash cards
    const topCards = qualityCards.sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity)).slice(0, 3);
    const powerGain = topCards.reduce((s, c) => s + rarityRank(c.rarity), 0) * 5;

    // Consistency cost: number of double-pip spells + existing mana intensity
    const doublePipPenalty = nonLand.filter(c => {
      const count = (c.manaCost ?? '').match(new RegExp(`\\{${col}\\}`, 'g'))?.length ?? 0;
      return count >= 2;
    }).length * 3;

    const fixerPenalty = Math.max(0, (fixersNeeded - fixersAvailable) * 6);
    const consistencyCost = doublePipPenalty + fixerPenalty + 8; // baseline splash cost

    const score = powerGain - consistencyCost;
    splashCandidates.push({ colour: col, score, cards: topCards, fixersNeeded });
  }

  splashCandidates.sort((a, b) => b.score - a.score);
  const topSplashes = splashCandidates.slice(0, limit);

  const COLOUR_NAMES: Record<string, string> = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };

  const recommendations = topSplashes.map(({ colour, score, cards }) => ({
    cut: null,
    add: cards[0] ?? null,
    reason: `Splash ${COLOUR_NAMES[colour] ?? colour}: score ${score > 0 ? `+${score}` : score}. Top card: ${cards[0]?.name ?? 'none'}. ${score > 0 ? 'Worth considering.' : 'Marginal — only splash if fixing is solid.'}`,
  }));

  const deckColourNames = [...deckColours].map(c => COLOUR_NAMES[c] ?? c).join('/');

  return {
    title: 'Splash Evaluator',
    summary: `Current colours: ${deckColourNames || 'colourless'}. ${topSplashes.length ? `${topSplashes.length} splash option(s) evaluated.` : 'No worthwhile splashes found in available cards.'}`,
    recommendations,
  } satisfies DeckAdvisorReport;
};
