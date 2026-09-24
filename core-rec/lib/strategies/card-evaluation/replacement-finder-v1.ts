/**
 * replacement-finder-v1 — Replacement Finder strategy.
 *
 * More tightly focused than the cube-level replacement strategies.
 * Given a single target card, finds the best functional replacements from
 * the pool by maximising role similarity, CMC closeness, and quality.
 *
 * Scoring:
 *   + shared keyword hits × 6
 *   + shared subtype hits × 4
 *   + rarity rank × 3
 *   − |cmc delta| × 3
 *   − type category mismatch × 6
 */

import type { CardEvaluationStrategy, EvalCard, CardEvaluation } from './lib';
import { isLand, isCreature, rarityRank, ROLE_SIGNALS } from './lib';

function detectRole(c: EvalCard): string {
  const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
  for (const [role, sigs] of Object.entries(ROLE_SIGNALS)) {
    if (sigs.some(s => text.includes(s))) return role;
  }
  return 'unknown';
}

const KEYWORDS = [
  'flying', 'trample', 'haste', 'vigilance', 'lifelink', 'deathtouch',
  'hexproof', 'flash', 'menace', 'draw a card', 'sacrifice', 'exile',
  'counter', 'destroy', 'token', 'graveyard', '+1/+1', 'scry', 'surveil',
] as const;

function replacementScore(target: EvalCard, candidate: EvalCard): number {
  const tText = ((target.oracleText ?? '') + ' ' + target.type).toLowerCase();
  const cText = ((candidate.oracleText ?? '') + ' ' + candidate.type).toLowerCase();

  const kwHits = KEYWORDS.filter(kw => tText.includes(kw) && cText.includes(kw)).length;

  const subtypes = (c: EvalCard) => new Set(
    (c.type.split(' — ')[1] ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  );
  const subHits = [...subtypes(target)].filter(s => subtypes(candidate).has(s)).length;

  const typePenalty = isCreature(target) !== isCreature(candidate) ? 6 : 0;
  const cmcPenalty = Math.abs(target.cmc - candidate.cmc) * 3;

  return kwHits * 6 + subHits * 4 + rarityRank(candidate.rarity) * 3 - typePenalty - cmcPenalty;
}

export const replacementFinderV1Strategy: CardEvaluationStrategy = (ctx, limit) => {
  const { targets, pool } = ctx;

  if (!targets.length) return [];
  const target = targets[0]!; // focused on the first target card

  const targetIds = new Set(targets.map(c => c.scryfallId));
  const role = detectRole(target);

  return pool
    .filter(c => !isLand(c) && !targetIds.has(c.scryfallId))
    .map(c => {
      const score = replacementScore(target, c);
      return {
        card: c,
        primaryRole: role as any,
        secondaryRoles: [],
        fitScore: Math.max(0, Math.min(100, score * 4)),
        notes: `Replacement for ${target.name}. Score: ${score}. CMC ${target.cmc} → ${c.cmc}.`,
      } satisfies CardEvaluation;
    })
    .filter(e => e.fitScore > 0)
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, limit);
};
