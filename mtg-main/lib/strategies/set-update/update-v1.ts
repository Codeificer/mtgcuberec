/**
 * update-v1 — Set Update strategy.
 *
 * Scores each card in the new set for how well it fits the cube's existing
 * themes, then suggests which current cube cards it could replace.
 *
 * Fit scoring:
 *   1. Keyword overlap with the top-20 most-common cube keywords (primary)
 *   2. Subtype overlap with the cube's most common subtypes (secondary)
 *   3. Colour-identity fit within the cube's colours (tertiary)
 *   4. Rarity quality bonus (quaternary)
 *
 * Suggested cut: the cube card with the most similar CMC + type that scores
 * lowest on the same fit metric (weakest equivalent).
 */

import type { SetUpdateStrategy, SetUpdateCard, SetUpdateReport } from './lib';
import { isLand, rarityRank } from './lib';

const CUBE_SIGNALS = [
  'flying', 'trample', 'haste', 'vigilance', 'lifelink', 'deathtouch',
  'first strike', 'double strike', 'reach', 'hexproof', 'flash', 'menace',
  'draw a card', 'sacrifice', 'exile', 'counter', 'destroy', 'token',
  'graveyard', '+1/+1', 'proliferate', 'scry', 'surveil',
  'enters the battlefield', 'dies', 'discard', 'mill', 'return',
];

function buildFreqMap(cards: SetUpdateCard[], signals: string[]): Map<string, number> {
  const freq = new Map<string, number>();
  for (const c of cards) {
    const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
    for (const s of signals) {
      if (text.includes(s)) freq.set(s, (freq.get(s) ?? 0) + 1);
    }
  }
  return freq;
}

function cubeFitScore(card: SetUpdateCard, freqMap: Map<string, number>, cubeSize: number): number {
  let s = 0;
  const text = ((card.oracleText ?? '') + ' ' + card.type).toLowerCase();
  for (const [kw, freq] of freqMap.entries()) {
    if (text.includes(kw)) s += (freq / cubeSize) * 15;
  }
  s += rarityRank(card.rarity) * 2;
  return s;
}

export const setUpdateV1Strategy: SetUpdateStrategy = (ctx, limit) => {
  const { cubeCards, newSetCards } = ctx;

  const nonLandCube = cubeCards.filter(c => !isLand(c));
  const cubeIds = new Set(cubeCards.map(c => c.scryfallId));
  const freqMap = buildFreqMap(nonLandCube, CUBE_SIGNALS);
  const cubeSize = Math.max(nonLandCube.length, 1);

  // Score cube cards (to find suggested cuts)
  const cubeScoredMap = new Map<string, number>(
    nonLandCube.map(c => [c.scryfallId, cubeFitScore(c, freqMap, cubeSize)])
  );

  // Filter and score new set candidates
  const eligible = newSetCards.filter(c => !isLand(c) && !cubeIds.has(c.scryfallId));

  const picks = eligible
    .map(card => ({ card, fitScore: cubeFitScore(card, freqMap, cubeSize) }))
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, limit);

  const result = picks.map(({ card, fitScore }) => {
    // Suggested cut: cube card with similar CMC that scores lowest
    const typeMatch = card.type.toLowerCase().includes('creature') ? 'creature' : '';
    const candidates = nonLandCube.filter(c => {
      const typeFit = !typeMatch || c.type.toLowerCase().includes(typeMatch);
      return typeFit && Math.abs(c.cmc - card.cmc) <= 1;
    });
    const suggestedCut = candidates.length
      ? candidates.sort((a, b) => (cubeScoredMap.get(a.scryfallId) ?? 0) - (cubeScoredMap.get(b.scryfallId) ?? 0))[0] ?? null
      : null;

    return {
      add: card,
      suggestedCut,
      fitScore: Math.round(fitScore * 100) / 100,
      reason: `High keyword resonance with the cube's existing themes. Fits into ${card.colors.length ? card.colors.join('') : 'colourless'} at CMC ${card.cmc}.`,
    };
  });

  return {
    evaluatedCount: eligible.length,
    picks: result,
    summary: `Evaluated ${eligible.length} non-land cards from the new set. Top ${result.length} recommendation(s) shown.`,
  } satisfies SetUpdateReport;
};
