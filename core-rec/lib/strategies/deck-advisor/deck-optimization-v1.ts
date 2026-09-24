/**
 * deck-optimization-v1 — Deck Optimization strategy.
 *
 * Evaluates the current mainboard and available pool to suggest swaps that
 * improve the deck's overall quality score.
 *
 * Scoring uses the four-factor model from deck-strategies/lib (colour
 * consistency, creature ratio, mana curve shape, card quality).  Each
 * potential swap is evaluated by simulating the score delta: cut the lowest-
 * scoring current card, add the highest-scoring available card.
 */

import type { DeckAdvisorStrategy, DeckAdvisorReport, AdvisorCard } from './lib';
import { isLand, isCreature, rarityRank, cmcBucket } from './lib';

function cardScore(c: AdvisorCard): number {
  let s = rarityRank(c.rarity) * 8;
  // Reward efficient CMC
  if (c.cmc <= 2) s += 6;
  else if (c.cmc <= 3) s += 3;
  else s -= (c.cmc - 3) * 2;
  // Penalise heavy off-colour splashes (many pips in a third+ colour)
  const colourCount = c.colors.length;
  if (colourCount >= 3) s -= 5;
  return s;
}

export const deckOptimizationV1Strategy: DeckAdvisorStrategy = (ctx, limit) => {
  const { mainboard, available } = ctx;

  const nonLandMain = mainboard.filter(c => !isLand(c));
  const nonLandAvail = available.filter(c => !isLand(c));

  const mainIds = new Set(nonLandMain.map(c => c.scryfallId));

  // Sort mainboard ascending by score (weakest first → cut candidates)
  const weakest = [...nonLandMain]
    .sort((a, b) => cardScore(a) - cardScore(b));

  // Sort available descending by score (strongest first → add candidates)
  const strongest = nonLandAvail
    .filter(c => !mainIds.has(c.scryfallId))
    .sort((a, b) => cardScore(b) - cardScore(a));

  const recommendations = [];
  const used = new Set<string>();

  for (const cut of weakest) {
    if (recommendations.length >= limit) break;
    const add = strongest.find(c => !used.has(c.scryfallId) && cardScore(c) > cardScore(cut));
    if (!add) continue;
    used.add(add.scryfallId);
    const delta = cardScore(add) - cardScore(cut);
    recommendations.push({
      cut,
      add,
      reason: `Replacing ${cut.name} (score ${cardScore(cut)}) with ${add.name} (score ${cardScore(add)}) improves overall card quality (+${delta}).`,
    });
  }

  // CMC curve analysis
  const buckets = [0, 0, 0, 0, 0];
  for (const c of nonLandMain) buckets[cmcBucket(c.cmc)]!++;
  const total = nonLandMain.length || 1;
  const avgCmc = nonLandMain.reduce((s, c) => s + c.cmc, 0) / total;

  const creatureCount = nonLandMain.filter(isCreature).length;

  return {
    title: 'Deck Optimization',
    summary: [
      `${nonLandMain.length} non-land cards. Average CMC: ${avgCmc.toFixed(2)}.`,
      `${creatureCount} creatures (${Math.round(creatureCount / total * 100)}%).`,
      recommendations.length
        ? `${recommendations.length} swap(s) suggested to improve card quality.`
        : 'Deck looks well-optimised — no obvious swaps found.',
    ].join(' '),
    recommendations,
    scoreDelta: recommendations.reduce((s, r) => s + cardScore(r.add!) - cardScore(r.cut!), 0),
  } satisfies DeckAdvisorReport;
};
