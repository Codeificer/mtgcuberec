/**
 * synergy-finder-v1 — Synergy Finder strategy.
 *
 * For each target card, identifies the best interactions with cards already
 * in the pool.  A synergy pair is scored on:
 *
 *   - Shared keyword / oracle-text signals (mechanical synergy)
 *   - Complementary role pairing (e.g. token-generator + anthem)
 *   - Mutual type references (e.g. Elf lord + Elf creature)
 *
 * Returns cards from the pool that have the highest synergy with the targets.
 */

import type { CardEvaluationStrategy, EvalCard, CardEvaluation } from './lib';
import { isLand, ROLE_SIGNALS } from './lib';

const SYNERGY_PAIRS: [string, string][] = [
  ['token-generator', 'anthem'],
  ['ramp',            'finisher'],
  ['discard',         'graveyard'],
  ['sacrifice',       'graveyard'],
  ['draw-engine',     'combo-piece'],
  ['counter',         'draw-engine'],
  ['aggro-threat',    'anthem'],
];

function detectRole(c: EvalCard): string {
  const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
  for (const [role, sigs] of Object.entries(ROLE_SIGNALS)) {
    if (sigs.some(s => text.includes(s))) return role;
  }
  return 'unknown';
}

function synergyScore(target: EvalCard, candidate: EvalCard): number {
  const tText = ((target.oracleText ?? '') + ' ' + target.type).toLowerCase();
  const cText = ((candidate.oracleText ?? '') + ' ' + candidate.type).toLowerCase();

  // Keyword overlap
  const KEYWORDS = ['sacrifice', 'graveyard', 'token', '+1/+1', 'enters the battlefield',
                    'dies', 'draw', 'discard', 'counter', 'flying', 'trample'];
  const kwHits = KEYWORDS.filter(kw => tText.includes(kw) && cText.includes(kw)).length;

  // Subtype overlap
  const subtypes = (card: EvalCard) => new Set(
    (card.type.split(' — ')[1] ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  );
  const tSubs = subtypes(target);
  const cSubs = subtypes(candidate);
  const subHits = [...tSubs].filter(s => cSubs.has(s)).length;

  // Complementary role pairs
  const tRole = detectRole(target);
  const cRole = detectRole(candidate);
  const pairBonus = SYNERGY_PAIRS.some(([a, b]) =>
    (tRole === a && cRole === b) || (tRole === b && cRole === a)
  ) ? 8 : 0;

  return kwHits * 5 + subHits * 4 + pairBonus;
}

export const synergyFinderV1Strategy: CardEvaluationStrategy = (ctx, limit) => {
  const { targets, pool } = ctx;
  const nonLandPool = pool.filter(c => !isLand(c));
  const targetIds = new Set(targets.map(c => c.scryfallId));

  if (!targets.length) return [];

  // Score each pool card by total synergy with all targets
  return nonLandPool
    .filter(c => !targetIds.has(c.scryfallId))
    .map(c => {
      const totalSyn = targets.reduce((s, t) => s + synergyScore(t, c), 0);
      return {
        card: c,
        primaryRole: detectRole(c) as EvalCard['scryfallId'] extends string ? any : never,
        secondaryRoles: [],
        fitScore: Math.min(100, totalSyn * 3),
        notes: `Synergy score: ${totalSyn}. Works with: ${targets.slice(0, 2).map(t => t.name).join(', ')}${targets.length > 2 ? ` +${targets.length - 2} more` : ''}.`,
      } satisfies CardEvaluation;
    })
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, limit);
};
