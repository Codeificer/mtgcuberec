/**
 * support-score-v1 — Archetype Support Score strategy.
 *
 * Returns every archetype's profile with a precise support score breakdown:
 *   - density score (0–40): fraction of cube that supports the archetype
 *   - signal coverage (0–40): fraction of archetype's signals well-covered
 *   - quality score (0–20): average rarity of supporting cards
 *
 * Results are sorted by viabilityScore descending so the caller can display
 * a ranked league table of archetype support.
 */

import type { ArchetypeAnalysisStrategy } from './lib';
import { isLand, buildArchetypeProfile, ARCHETYPES } from './lib';

export const supportScoreV1Strategy: ArchetypeAnalysisStrategy = (cards, limit) => {
  const nonLands = cards.filter(c => !isLand(c));

  return ARCHETYPES
    .map(arch => buildArchetypeProfile(arch, nonLands))
    .sort((a, b) => b.viabilityScore - a.viabilityScore)
    .slice(0, limit);
};
