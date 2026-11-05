/**
 * restriction-v1 — Banlist / Restriction Update strategy.
 *
 * Removes every banned card from the cube and replaces each one with the
 * candidate that best aligns with the chosen play-experience goal.
 *
 * Goal-alignment scoring:
 *   - Each goal has a set of "want" signals (keywords to seek) and
 *     "avoid" signals (keywords to penalise).
 *   - Candidates are scored: +4 per "want" hit, -3 per "avoid" hit.
 *   - A light role-preservation bonus (+2 per shared keyword with the
 *     banned card) prevents wild type mismatches.
 */

import type { BanlistRestrictionStrategy, BanlistCard, BanlistReport } from './lib';
import { isLand, isCreature, GOAL_SIGNALS } from './lib';

const COMMON_KEYWORDS = [
  'flying', 'trample', 'haste', 'lifelink', 'deathtouch', 'flash', 'hexproof',
  'draw a card', 'sacrifice', 'exile', 'counter', 'destroy', 'token', 'graveyard',
] as const;

function sharedKeywords(a: BanlistCard, b: BanlistCard): number {
  const aText = ((a.oracleText ?? '') + ' ' + a.type).toLowerCase();
  const bText = ((b.oracleText ?? '') + ' ' + b.type).toLowerCase();
  return COMMON_KEYWORDS.filter(kw => aText.includes(kw) && bText.includes(kw)).length;
}

export const banlistRestrictionV1Strategy: BanlistRestrictionStrategy = (ctx, limit) => {
  const { cubeCards, bannedCards, candidates, goal } = ctx;

  // Only process banned cards that are actually in the cube
  const cubeIds = new Set(cubeCards.map(c => c.scryfallId));
  const activeBans = bannedCards.filter(c => cubeIds.has(c.scryfallId));

  if (activeBans.length === 0) {
    return {
      goal,
      swaps: [],
      unresolved: [],
      summary: 'None of the specified banned cards are currently in the cube.',
    };
  }

  const { want, avoid } = GOAL_SIGNALS[goal];
  const usedCandidates = new Set<string>();

  const scoreForGoal = (candidate: BanlistCard, bannedCard: BanlistCard): number => {
    const text = ((candidate.oracleText ?? '') + ' ' + candidate.type).toLowerCase();
    let s = 0;
    for (const w of want)  { if (text.includes(w)) s += 4; }
    for (const a of avoid) { if (text.includes(a)) s -= 3; }
    // Light role preservation
    s += sharedKeywords(bannedCard, candidate) * 2;
    // Penalise type mismatch
    if (isCreature(bannedCard) !== isCreature(candidate)) s -= 4;
    return s;
  };

  const nonLandCandidates = candidates.filter(c => !isLand(c) && !cubeIds.has(c.scryfallId));

  const swaps = [];
  const unresolved: BanlistCard[] = [];

  for (const banned of activeBans) {
    if (swaps.length >= limit) break;

    const match = nonLandCandidates
      .filter(c => !usedCandidates.has(c.scryfallId))
      .map(c => ({ card: c, score: scoreForGoal(c, banned) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)[0] ?? null;

    if (!match) {
      unresolved.push(banned);
      continue;
    }

    usedCandidates.add(match.card.scryfallId);
    swaps.push({
      cut: banned,
      add: match.card,
      reason: `Replaces ${banned.name} to support a ${goal.replace(/-/g, ' ')} experience.`,
      goalAlignmentScore: match.score,
    });
  }

  return {
    goal,
    swaps,
    unresolved,
    summary: `Processed ${activeBans.length} banned card(s). Generated ${swaps.length} swap(s). ${unresolved.length} card(s) had no suitable replacement.`,
  } satisfies BanlistReport;
};
