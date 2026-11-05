/**
 * cleanup-v1 — Duplicate Cleanup strategy.
 *
 * Identifies cards with redundant effects in the cube using two detection
 * passes:
 *
 *   Pass 1 — Effect duplicates
 *     Compute a keyword fingerprint (set of matched role keywords) for each
 *     non-land card.  Cards with Jaccard similarity ≥ 0.70 AND the same CMC
 *     bucket AND the same broad type category are flagged as duplicates.
 *     The weaker copy (by rarity → name tiebreak) is the cut candidate.
 *
 *   Pass 2 — Archetype overload
 *     For each of the 10 core archetypes, if more than `maxPerRole` (default 6)
 *     non-land cards share the same archetype as their primary role, flag the
 *     excess cards with the lowest individual archetype score.
 *
 * Each flagged card optionally receives a suggested replacement from the
 * candidate pool (highest-scoring card that isn't already flagged or in the
 * cube with the same fingerprint).
 */

import type { DuplicateCleanupStrategy, CleanupCard, DuplicateCleanupReport, DuplicateFlag } from './lib';
import { isLand, isCreature, keywordFingerprint, keywordSimilarity } from './lib';

const ARCHETYPE_SIGNALS: Record<string, string[]> = {
  reanimator:  ['graveyard', 'return', 'unearth', 'flashback', 'dredge', 'mill', 'discard'],
  storm:       ['storm', 'copy', 'mana', 'draw a card', 'ritual'],
  aristocrats: ['sacrifice', 'dies', 'token', 'whenever a creature', 'drain'],
  tokens:      ['token', 'populate', 'create', 'anthem', '+1/+1 counter'],
  aggro:       ['haste', 'first strike', 'double strike', 'trample', 'attack'],
  control:     ['counter', 'destroy', 'exile', 'draw a card', 'wrath'],
  combo:       ['tutor', 'search', 'untap', 'extra turn', 'copy'],
  midrange:    ['enters the battlefield', 'planeswalker'],
  ramp:        ['add', 'mana', 'search your library for a land'],
  tempo:       ['flash', 'return', 'bounce', 'tap', 'flying'],
};

function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 4;
    case 'rare':     return 3;
    case 'uncommon': return 2;
    default:         return 1;
  }
}

function cmcBucket(cmc: number): number {
  if (cmc <= 1) return 0;
  if (cmc <= 2) return 1;
  if (cmc <= 3) return 2;
  if (cmc <= 4) return 3;
  return 4;
}

function archetypeSignalCount(card: CleanupCard, arch: string): number {
  const signals = ARCHETYPE_SIGNALS[arch] ?? [];
  const text = ((card.oracleText ?? '') + ' ' + card.type).toLowerCase();
  return signals.filter(s => text.includes(s)).length;
}

export const duplicateCleanupV1Strategy: DuplicateCleanupStrategy = (ctx, limit) => {
  const { cubeCards, candidates, maxPerRole = 6 } = ctx;

  const nonLands = cubeCards.filter(c => !isLand(c));
  const cubeIds = new Set(cubeCards.map(c => c.scryfallId));

  const flagged = new Map<string, DuplicateFlag>();

  // ── Pass 1: Effect duplicates ─────────────────────────────────────────────
  const fingerprints = new Map<string, Set<string>>(
    nonLands.map(c => [c.scryfallId, keywordFingerprint(c)])
  );

  for (let i = 0; i < nonLands.length; i++) {
    for (let j = i + 1; j < nonLands.length; j++) {
      const a = nonLands[i]!;
      const b = nonLands[j]!;

      if (cmcBucket(a.cmc) !== cmcBucket(b.cmc)) continue;
      if (isCreature(a) !== isCreature(b)) continue;

      const fpA = fingerprints.get(a.scryfallId)!;
      const fpB = fingerprints.get(b.scryfallId)!;
      const similarity = keywordSimilarity(fpA, fpB);
      if (similarity < 0.70) continue;

      // The weaker copy is the cut candidate
      const [weaker, stronger] = rarityRank(a.rarity) <= rarityRank(b.rarity) ? [a, b] : [b, a];
      const id = weaker.scryfallId;

      if (!flagged.has(id)) {
        flagged.set(id, {
          card: weaker,
          reason: 'effect-duplicate',
          overlapsWith: [stronger],
          severity: similarity,
          suggestedAdd: null,
        });
      } else {
        flagged.get(id)!.overlapsWith.push(stronger);
        flagged.get(id)!.severity = Math.max(flagged.get(id)!.severity, similarity);
      }

      if (flagged.size >= limit * 2) break;
    }
    if (flagged.size >= limit * 2) break;
  }

  // ── Pass 2: Archetype overload ────────────────────────────────────────────
  for (const [arch] of Object.entries(ARCHETYPE_SIGNALS)) {
    const archSupporters = nonLands
      .filter(c => archetypeSignalCount(c, arch) > 0)
      .sort((a, b) => archetypeSignalCount(b, arch) - archetypeSignalCount(a, arch));

    if (archSupporters.length <= maxPerRole) continue;

    // Flag excess (weakest supporters beyond the cap)
    const excess = archSupporters.slice(maxPerRole);
    for (const card of excess) {
      if (flagged.has(card.scryfallId)) continue;
      flagged.set(card.scryfallId, {
        card,
        reason: 'archetype-overload',
        overlapsWith: archSupporters.slice(0, maxPerRole),
        severity: 0.5,
        suggestedAdd: null,
      });
    }
  }

  // ── Attach suggested replacements ─────────────────────────────────────────
  const flaggedIds = new Set(flagged.keys());
  const freshCandidates = candidates.filter(c => !isLand(c) && !cubeIds.has(c.scryfallId) && !flaggedIds.has(c.scryfallId));
  const usedSuggestions = new Set<string>();

  for (const flag of flagged.values()) {
    const fp = keywordFingerprint(flag.card);
    const best = freshCandidates
      .filter(c => !usedSuggestions.has(c.scryfallId))
      .map(c => ({ card: c, sim: keywordSimilarity(fp, keywordFingerprint(c)) }))
      .filter(({ sim }) => sim < 0.70) // not itself a duplicate
      .sort((a, b) => rarityRank(b.card.rarity) - rarityRank(a.card.rarity))[0] ?? null;

    if (best) {
      flag.suggestedAdd = best.card;
      usedSuggestions.add(best.card.scryfallId);
    }
  }

  const flags = [...flagged.values()]
    .sort((a, b) => b.severity - a.severity)
    .slice(0, limit);

  return {
    flaggedCount: flagged.size,
    flags,
    summary: `Found ${flagged.size} potentially redundant card(s). Showing top ${flags.length}. Review and cut as appropriate.`,
  } satisfies DuplicateCleanupReport;
};
