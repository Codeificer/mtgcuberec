/**
 * archetype-generator-v1 — Archetype Generator strategy.
 *
 * Scans the cube's card pool and auto-generates playable archetype profiles:
 * for each of the 12 tracked archetypes, it assembles a "starter pack" of
 * the best-supporting cards at each CMC slot and returns fully-formed
 * ArchetypeProfile entries ordered by viability score.
 */

import type { ArchetypeAnalysisStrategy } from './lib';
import { isLand, buildArchetypeProfile, ARCHETYPES } from './lib';

export const archetypeGeneratorV1Strategy: ArchetypeAnalysisStrategy = (cards, limit) => {
  const nonLands = cards.filter(c => !isLand(c));

  return ARCHETYPES
    .map(arch => buildArchetypeProfile(arch, nonLands))
    .sort((a, b) => b.viabilityScore - a.viabilityScore)
    .slice(0, limit);
};
