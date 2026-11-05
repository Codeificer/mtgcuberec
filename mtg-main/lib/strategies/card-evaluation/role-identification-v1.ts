/**
 * role-identification-v1 — Role Identification strategy.
 *
 * Labels every card in the target list with a primary role and zero or more
 * secondary roles, scored against the pool context.
 *
 * Role assignment:
 *   Each CardRole has a set of oracle-text / type-line signal strings.
 *   The role whose signals produce the most hits becomes the primary role.
 *   All roles with ≥ 1 hit become secondary roles.
 */

import type { CardEvaluationStrategy, EvalCard, CardEvaluation, CardRole } from './lib';
import { isLand, rarityRank, ROLE_SIGNALS } from './lib';

function assignRoles(c: EvalCard): { primary: CardRole; secondary: CardRole[] } {
  const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
  const hits: [CardRole, number][] = (Object.entries(ROLE_SIGNALS) as [CardRole, string[]][])
    .map(([role, sigs]) => [role, sigs.filter(s => text.includes(s)).length] as [CardRole, number])
    .filter(([, n]) => n > 0)
    .sort(([, a], [, b]) => b - a);

  const primary: CardRole = hits[0]?.[0] ?? 'unknown';
  const secondary: CardRole[] = hits.slice(1).map(([r]) => r);
  return { primary, secondary };
}

export const roleIdentificationV1Strategy: CardEvaluationStrategy = (ctx, limit) => {
  const { targets, pool } = ctx;
  const nonLandPool = pool.filter(c => !isLand(c));

  return targets
    .filter(c => !isLand(c))
    .slice(0, limit)
    .map((c): CardEvaluation => {
      const { primary, secondary } = assignRoles(c);

      // Fit score: rarity quality + role demand in the pool
      const roleCount = nonLandPool.filter(p => assignRoles(p).primary === primary).length;
      const roleDemand = Math.max(0, 1 - roleCount / Math.max(nonLandPool.length, 1));
      const fitScore = Math.round(rarityRank(c.rarity) * 15 + roleDemand * 40);

      return {
        card: c,
        primaryRole: primary,
        secondaryRoles: secondary,
        fitScore: Math.min(100, fitScore),
        notes: `Primary: ${primary}${secondary.length ? `. Also: ${secondary.slice(0, 2).join(', ')}` : ''}.`,
      };
    })
    .sort((a, b) => b.fitScore - a.fitScore);
};
