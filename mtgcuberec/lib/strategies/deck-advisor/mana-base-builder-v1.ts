/**
 * mana-base-builder-v1 — Mana Base Builder strategy.
 *
 * Analyses the coloured pip requirements of the current mainboard and
 * recommends the optimal land split.  Also evaluates whether any non-basic
 * dual lands or fixing spells in the available pool should replace basics.
 *
 * Algorithm:
 *   1. Count coloured pips per colour across the mainboard.
 *   2. Proportionally allocate land slots.
 *   3. Identify the earliest CMC at which each colour is first needed.
 *   4. Recommend available fixing lands / mana artefacts for heavy splashes.
 */

import type { DeckAdvisorStrategy, DeckAdvisorReport, AdvisorCard } from './lib';
import { isLand, aggregatePips } from './lib';

const COLOUR_NAMES: Record<string, string> = { W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest' };
const COLOURS = ['W', 'U', 'B', 'R', 'G'];

function isFixer(c: AdvisorCard): boolean {
  const text = ((c.oracleText ?? '') + ' ' + c.type + ' ' + c.name).toLowerCase();
  return (
    isLand(c) ||
    text.includes('add') ||
    text.includes('mana of any') ||
    text.includes('fetch') ||
    c.type.toLowerCase().includes('artifact') && text.includes('add')
  );
}

export const manaBaseBuilderV1Strategy: DeckAdvisorStrategy = (ctx, limit) => {
  const { mainboard, lands, available, targetLandSlots = 17 } = ctx;
  const nonLand = mainboard.filter(c => !isLand(c));

  const pips = aggregatePips(nonLand);
  const totalPips = [...pips.values()].reduce((a, b) => a + b, 0) || 1;

  // Ideal basic-land split
  const idealSplit: Record<string, number> = {};
  let remaining = targetLandSlots;
  const active = COLOURS.filter(c => (pips.get(c) ?? 0) > 0);
  for (const col of active) {
    const share = Math.round(((pips.get(col) ?? 0) / totalPips) * targetLandSlots);
    idealSplit[col] = share;
    remaining -= share;
  }
  // Distribute any rounding difference to the dominant colour
  const dominant = active.sort((a, b) => (pips.get(b) ?? 0) - (pips.get(a) ?? 0))[0];
  if (dominant && remaining !== 0) idealSplit[dominant] = (idealSplit[dominant] ?? 0) + remaining;

  // Compare against current land base
  const currentSplit: Record<string, number> = {};
  for (const col of COLOURS) {
    currentSplit[col] = lands.filter(c => c.colorIdentity.includes(col)).length;
  }

  // Build recommendations
  const recommendations = [];
  const currentLandIds = new Set(lands.map(c => c.scryfallId));

  // Recommend available fixing lands for 3+ colour decks
  const colourCount = active.length;
  if (colourCount >= 3) {
    const fixers = available
      .filter(c => isFixer(c) && !currentLandIds.has(c.scryfallId))
      .slice(0, limit);
    for (const fixer of fixers) {
      const weakBasic = lands
        .filter(c => c.type.toLowerCase().includes('basic'))
        .sort((a, b) => {
          const aCol = a.colorIdentity[0] ?? '';
          const bCol = b.colorIdentity[0] ?? '';
          return (idealSplit[aCol] ?? 0) - (idealSplit[bCol] ?? 0);
        })[0] ?? null;
      recommendations.push({
        cut: weakBasic,
        add: fixer,
        reason: `${fixer.name} improves colour fixing for your ${colourCount}-colour deck.`,
      });
      if (recommendations.length >= limit) break;
    }
  }

  const splitSummary = COLOURS
    .filter(c => (idealSplit[c] ?? 0) > 0)
    .map(c => `${idealSplit[c]} ${COLOUR_NAMES[c]}`)
    .join(', ');

  return {
    title: 'Mana Base Builder',
    summary: `${colourCount}-colour deck. Ideal land split (${targetLandSlots} lands): ${splitSummary || 'colourless/no colour pips found'}.`,
    recommendations,
  } satisfies DeckAdvisorReport;
};
