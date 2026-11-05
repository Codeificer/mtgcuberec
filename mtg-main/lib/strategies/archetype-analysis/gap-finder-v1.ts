/**
 * gap-finder-v1 — Archetype Gap Finder strategy.
 *
 * Identifies where each archetype has insufficient signal coverage —
 * i.e. oracle-text signals that fewer than 2 cube cards satisfy.
 *
 * Returns archetypes sorted by number of weak signals descending.
 * Profiles with zero viable support are filtered out (nothing to gap-find).
 * Profiles with the most gaps are surfaced first so the cube owner knows
 * exactly which card types to acquire.
 */

import type { ArchetypeAnalysisStrategy, ArchetypeProfile } from './lib';
import { isLand, buildArchetypeProfile, ARCHETYPES } from './lib';

export const gapFinderV1Strategy: ArchetypeAnalysisStrategy = (cards, limit) => {
  const nonLands = cards.filter(c => !isLand(c));

  return ARCHETYPES
    .map(arch => buildArchetypeProfile(arch, nonLands))
    .filter(p => p.supportCount > 0 && p.weakSignals.length > 0)
    .sort((a, b) => b.weakSignals.length - a.weakSignals.length)
    .slice(0, limit)
    .map(p => ({
      ...p,
      // Highlight the gaps prominently
      weakSignals: p.weakSignals.map(s => `MISSING: "${s}"`),
    } satisfies ArchetypeProfile));
};
