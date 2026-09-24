/**
 * tier-ranking-v1 — Archetype Tier Ranking strategy.
 *
 * Assigns each archetype to a tier (S / A / B / C / D) based on its
 * viability score, then returns the full tier list ordered S → D.
 *
 * Tier thresholds:
 *   S  ≥ 75
 *   A  ≥ 55
 *   B  ≥ 40
 *   C  ≥ 25
 *   D  < 25
 *
 * The tier label is embedded in the `weakSignals` field as a human-readable
 * string so it is always visible on the ArchetypeProfile without a new field.
 */

import type { ArchetypeAnalysisStrategy, ArchetypeProfile } from './lib';
import { isLand, buildArchetypeProfile, ARCHETYPES } from './lib';

function tier(score: number): string {
  if (score >= 75) return 'S';
  if (score >= 55) return 'A';
  if (score >= 40) return 'B';
  if (score >= 25) return 'C';
  return 'D';
}

const TIER_ORDER: Record<string, number> = { S: 0, A: 1, B: 2, C: 3, D: 4 };

export const tierRankingV1Strategy: ArchetypeAnalysisStrategy = (cards, limit) => {
  const nonLands = cards.filter(c => !isLand(c));

  return ARCHETYPES
    .map(arch => buildArchetypeProfile(arch, nonLands))
    .map(p => ({
      ...p,
      weakSignals: [`Tier ${tier(p.viabilityScore)}`, ...p.weakSignals],
    } satisfies ArchetypeProfile))
    .sort((a, b) => {
      const ta = tier(a.viabilityScore);
      const tb = tier(b.viabilityScore);
      if (ta !== tb) return (TIER_ORDER[ta] ?? 4) - (TIER_ORDER[tb] ?? 4);
      return b.viabilityScore - a.viabilityScore;
    })
    .slice(0, limit);
};
