/**
 * rotation-v1 — Rotation Strategy.
 *
 * For each outgoing card, finds the incoming candidate that best preserves
 * its archetype role — measured by oracle-text signal overlap across the 10
 * core archetypes, CMC closeness, and type-category match.
 *
 * When no outgoing cards are specified, the strategy automatically selects
 * the weakest cube cards (lowest rarity + lowest archetype signal count) as
 * the rotation targets.
 *
 * Gap detection: if an archetype had ≥ 2 supporters among the outgoing cards
 * and fewer than 2 valid incoming replacements are found for it, that archetype
 * is flagged as a gap.
 */

import type { RotationStrategy, RotationCard, RotationReport } from './lib';
import { archetypeScore, isLand, ARCHETYPE_SIGNALS } from './lib';

const ARCHETYPES = Object.keys(ARCHETYPE_SIGNALS);

function bestArchetype(card: RotationCard): string | null {
  let best: string | null = null;
  let bestScore = 0;
  for (const arch of ARCHETYPES) {
    const s = archetypeScore(card, arch);
    if (s > bestScore) { bestScore = s; best = arch; }
  }
  return best;
}

function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 4;
    case 'rare':     return 3;
    case 'uncommon': return 2;
    default:         return 1;
  }
}

export const rotationV1Strategy: RotationStrategy = (ctx, limit) => {
  const { cubeCards, incoming } = ctx;
  let { outgoing } = ctx;

  // Auto-select weakest cube cards if none specified
  if (!outgoing.length) {
    outgoing = [...cubeCards]
      .filter(c => !isLand(c))
      .map(c => ({ card: c, score: rarityRank(c.rarity) + ARCHETYPES.reduce((sum, a) => sum + archetypeScore(c, a), 0) }))
      .sort((a, b) => a.score - b.score)
      .slice(0, limit)
      .map(({ card }) => card);
  }

  const usedIncoming = new Set<string>();
  const cubeIds = new Set(cubeCards.map(c => c.scryfallId));
  const nonLandIncoming = incoming.filter(c => !isLand(c) && !cubeIds.has(c.scryfallId));

  // Track archetype coverage of outgoing cards
  const archetypeCutCounts: Record<string, number> = {};
  const archetypeReplacedCounts: Record<string, number> = {};
  for (const c of outgoing) {
    const arch = bestArchetype(c);
    if (arch) archetypeCutCounts[arch] = (archetypeCutCounts[arch] ?? 0) + 1;
  }

  const swaps = [];

  for (const cut of outgoing) {
    if (swaps.length >= limit) break;
    const cutArch = bestArchetype(cut);

    // Score incoming cards for this cut
    const match = nonLandIncoming
      .filter(c => !usedIncoming.has(c.scryfallId))
      .map(c => {
        let sim = 0;
        // Archetype signal overlap
        if (cutArch) sim += archetypeScore(c, cutArch) * 0.6;
        // CMC closeness
        sim += Math.max(0, 1 - Math.abs(c.cmc - cut.cmc) * 0.25);
        // Type match
        const cutIsCreature = cut.type.toLowerCase().includes('creature');
        const candIsCreature = c.type.toLowerCase().includes('creature');
        if (cutIsCreature === candIsCreature) sim += 0.2;
        return { card: c, sim };
      })
      .sort((a, b) => b.sim - a.sim)[0] ?? null;

    if (!match) continue;

    usedIncoming.add(match.card.scryfallId);
    if (cutArch) archetypeReplacedCounts[cutArch] = (archetypeReplacedCounts[cutArch] ?? 0) + 1;

    swaps.push({
      cut,
      add: match.card,
      archetypePreservation: Math.round(Math.min(1, match.sim) * 100) / 100,
      reason: cutArch
        ? `Maintains ${cutArch} support at CMC ${cut.cmc} → ${match.card.cmc}.`
        : `Role-equivalent swap at CMC ${cut.cmc} → ${match.card.cmc}.`,
    });
  }

  // Detect archetype gaps
  const gapsDetected: string[] = [];
  for (const [arch, cutCount] of Object.entries(archetypeCutCounts)) {
    const replaced = archetypeReplacedCounts[arch] ?? 0;
    if (cutCount >= 2 && replaced < cutCount) {
      gapsDetected.push(`${arch} (${cutCount} cut, ${replaced} replaced)`);
    }
  }

  return {
    swaps,
    gapsDetected,
    summary: `Rotated ${swaps.length} card(s). ${gapsDetected.length ? `Archetype gaps detected: ${gapsDetected.join(', ')}.` : 'All archetype roles preserved.'}`,
  } satisfies RotationReport;
};
