/**
 * adaptation-v1 — Meta Adaptation strategy.
 *
 * Uses draft-history win-rate data to identify weak and dominant archetypes,
 * then generates swap suggestions:
 *
 *   Weak archetypes (winRate < weakThreshold, default 0.40):
 *     Cut the cube cards with the lowest archetype-signal count for that
 *     archetype and add candidates with higher signal counts (strengthen).
 *
 *   Dominant archetypes (winRate > dominantThreshold, default 0.60):
 *     Cut the strongest archetype supporters and add role-equivalent cards
 *     with fewer over-powered signals (trim).
 *
 * Swaps are ordered: weak-archetype strengthens first, dominants second.
 */

import type { MetaAdaptationStrategy, MetaAdaptationReport } from './lib';
import { archetypeScore, isLand, ARCHETYPE_SIGNALS } from './lib';

export const metaAdaptationV1Strategy: MetaAdaptationStrategy = (ctx, limit) => {
  const {
    cubeCards,
    candidates,
    performance,
    weakThreshold    = 0.40,
    dominantThreshold = 0.60,
  } = ctx;

  const weakArchetypes    = performance.filter(p => p.winRate < weakThreshold   && p.sampleSize >= 3).map(p => p.archetype);
  const dominantArchetypes = performance.filter(p => p.winRate > dominantThreshold && p.sampleSize >= 3).map(p => p.archetype);

  const nonLandCube = cubeCards.filter(c => !isLand(c));
  const cubeIds = new Set(cubeCards.map(c => c.scryfallId));
  const nonLandCandidates = candidates.filter(c => !isLand(c) && !cubeIds.has(c.scryfallId));

  const usedCandidates = new Set<string>();
  const usedCuts = new Set<string>();
  const swaps = [];

  // ── Strengthen weak archetypes ────────────────────────────────────────────
  for (const arch of weakArchetypes) {
    if (swaps.length >= limit) break;
    if (!ARCHETYPE_SIGNALS[arch]) continue;

    // Cube cards with the weakest support for this archetype
    const weakSupport = nonLandCube
      .filter(c => !usedCuts.has(c.scryfallId))
      .sort((a, b) => archetypeScore(a, arch) - archetypeScore(b, arch));

    // Candidates with strong support
    const strongCandidates = nonLandCandidates
      .filter(c => !usedCandidates.has(c.scryfallId))
      .sort((a, b) => archetypeScore(b, arch) - archetypeScore(a, arch));

    const cut = weakSupport[0];
    const add = strongCandidates.find(c => archetypeScore(c, arch) > (archetypeScore(cut!, arch)));

    if (!cut || !add) continue;

    usedCuts.add(cut.scryfallId);
    usedCandidates.add(add.scryfallId);
    swaps.push({
      cut,
      add,
      targetArchetype: arch,
      direction: 'strengthen' as const,
      reason: `Strengthens the under-performing ${arch} archetype (win-rate: ${Math.round((performance.find(p => p.archetype === arch)?.winRate ?? 0) * 100)}%).`,
    });
  }

  // ── Trim dominant archetypes ──────────────────────────────────────────────
  for (const arch of dominantArchetypes) {
    if (swaps.length >= limit) break;
    if (!ARCHETYPE_SIGNALS[arch]) continue;

    // Cube cards with the strongest support (to trim)
    const strongSupport = nonLandCube
      .filter(c => !usedCuts.has(c.scryfallId))
      .sort((a, b) => archetypeScore(b, arch) - archetypeScore(a, arch));

    // Candidates with moderate support (not zero, not dominant)
    const moderateCandidates = nonLandCandidates
      .filter(c => !usedCandidates.has(c.scryfallId))
      .map(c => ({ card: c, score: archetypeScore(c, arch) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => a.score - b.score); // ascending — less over-powered

    const cut = strongSupport[0];
    const add = moderateCandidates[0]?.card ?? null;

    if (!cut || !add) continue;

    usedCuts.add(cut.scryfallId);
    usedCandidates.add(add.scryfallId);
    swaps.push({
      cut,
      add,
      targetArchetype: arch,
      direction: 'trim' as const,
      reason: `Trims the dominant ${arch} archetype (win-rate: ${Math.round((performance.find(p => p.archetype === arch)?.winRate ?? 0) * 100)}%).`,
    });
  }

  return {
    weakArchetypes,
    dominantArchetypes,
    swaps,
    summary: [
      `Weak archetypes: ${weakArchetypes.length ? weakArchetypes.join(', ') : 'none'}.`,
      `Dominant archetypes: ${dominantArchetypes.length ? dominantArchetypes.join(', ') : 'none'}.`,
      `Generated ${swaps.length} swap(s).`,
    ].join(' '),
  } satisfies MetaAdaptationReport;
};
