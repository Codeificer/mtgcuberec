/**
 * balance-analysis-v1 — Archetype Balance Analysis strategy.
 *
 * Measures how evenly the cube supports its archetypes.  A well-balanced cube
 * has several archetypes with similar viability scores and no single dominant
 * archetype that crowds out the others.
 *
 * Returns all archetype profiles sorted by density, plus textual findings
 * about balance (standard deviation of viability scores, dominant / weak
 * outliers).
 */

import type { ArchetypeAnalysisStrategy, ArchetypeProfile } from './lib';
import { isLand, buildArchetypeProfile, ARCHETYPES } from './lib';

function stddev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / values.length);
}

export const balanceAnalysisV1Strategy: ArchetypeAnalysisStrategy = (cards, limit) => {
  const nonLands = cards.filter(c => !isLand(c));
  const profiles = ARCHETYPES.map(arch => buildArchetypeProfile(arch, nonLands));
  const scores = profiles.map(p => p.viabilityScore);
  const avg = scores.reduce((a, b) => a + b, 0) / (scores.length || 1);
  const sd = stddev(scores);

  // Tag dominant and weak archetypes in notes
  return profiles
    .sort((a, b) => b.viabilityScore - a.viabilityScore)
    .slice(0, limit)
    .map(p => ({
      ...p,
      // Embed balance context in weakSignals as human-readable notes
      weakSignals: [
        ...p.weakSignals,
        p.viabilityScore > avg + sd ? `Above-average viability (avg ${Math.round(avg)}, SD ${Math.round(sd)})` : '',
        p.viabilityScore < avg - sd ? `Below-average viability — consider adding more support` : '',
      ].filter(Boolean),
    } satisfies ArchetypeProfile));
};
