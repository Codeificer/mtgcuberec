/**
 * calibration-v1 — Power Level Calibration strategy.
 *
 * Computes a heuristic power score (0–100) for each card in the cube and
 * for each candidate, then generates swap suggestions that move the cube's
 * average power score toward the target band.
 *
 * Direction logic:
 *   • If current avg < target → cut the lowest-scoring cube cards and add
 *     the highest-scoring candidates.
 *   • If current avg > target → cut the highest-scoring cube cards and add
 *     the lowest-scoring candidates that are non-trivially playable.
 *   • If within ±2 points of target → no swaps needed.
 */

import type { PowerLevelCalibrationStrategy, CalibrationReport } from './lib';
import { cardPowerScore, isLand, POWER_BAND_SCORES } from './lib';

export const powerCalibrationV1Strategy: PowerLevelCalibrationStrategy = (ctx, limit) => {
  const { cubeCards, candidates, powerBand, targetPower } = ctx;

  const targetScore = powerBand === 'custom'
    ? (targetPower ?? POWER_BAND_SCORES.custom)
    : POWER_BAND_SCORES[powerBand];

  const nonLandCube = cubeCards.filter(c => !isLand(c));
  const cubeIds = new Set(cubeCards.map(c => c.scryfallId));

  // Score every card
  const cubePowerMap = new Map<string, number>(
    nonLandCube.map(c => [c.scryfallId, cardPowerScore(c)])
  );
  const currentAvg = nonLandCube.length
    ? [...cubePowerMap.values()].reduce((a, b) => a + b, 0) / nonLandCube.length
    : 0;

  const delta = targetScore - currentAvg;

  // Within tolerance — nothing to do
  if (Math.abs(delta) <= 2) {
    return {
      currentPowerScore: Math.round(currentAvg),
      targetPowerScore: targetScore,
      swaps: [],
      summary: `Cube power score (${Math.round(currentAvg)}) is already at the ${powerBand} target (${targetScore}). No changes needed.`,
    };
  }

  const poweringUp = delta > 0;

  // Sort cube cards: if powering up, cut weakest; if powering down, cut strongest
  const sortedCube = [...nonLandCube].sort((a, b) => {
    const pa = cubePowerMap.get(a.scryfallId) ?? 0;
    const pb = cubePowerMap.get(b.scryfallId) ?? 0;
    return poweringUp ? pa - pb : pb - pa; // ascending for up, descending for down
  });

  // Sort candidates: if powering up, add strongest; if powering down, add weakest playable
  const nonLandCandidates = candidates.filter(c => !isLand(c) && !cubeIds.has(c.scryfallId));
  const scoredCandidates = nonLandCandidates
    .map(c => ({ card: c, score: cardPowerScore(c) }))
    .filter(({ score }) => score >= 10) // exclude unplayable filler
    .sort((a, b) => poweringUp ? b.score - a.score : a.score - b.score);

  const swaps = [];
  const usedCandidates = new Set<string>();

  for (const cut of sortedCube) {
    if (swaps.length >= limit) break;
    const cutScore = cubePowerMap.get(cut.scryfallId) ?? 0;

    const match = scoredCandidates.find(({ card }) => !usedCandidates.has(card.scryfallId));
    if (!match) break;

    // Only swap if the candidate actually moves us toward target
    const movesCorrectly = poweringUp
      ? match.score > cutScore
      : match.score < cutScore;
    if (!movesCorrectly) break;

    usedCandidates.add(match.card.scryfallId);
    swaps.push({
      cut,
      add: match.card,
      delta: match.score - cutScore,
      reason: poweringUp
        ? `Replaces a power-${cutScore} card with a power-${match.score} card to approach the ${powerBand} band.`
        : `Replaces a power-${cutScore} card with a power-${match.score} card to step down toward the ${powerBand} band.`,
    });
  }

  return {
    currentPowerScore: Math.round(currentAvg),
    targetPowerScore: targetScore,
    swaps,
    summary: `Current power score: ${Math.round(currentAvg)}. Target (${powerBand}): ${targetScore}. Generated ${swaps.length} swap(s) to ${poweringUp ? 'increase' : 'decrease'} power level.`,
  } satisfies CalibrationReport;
};
