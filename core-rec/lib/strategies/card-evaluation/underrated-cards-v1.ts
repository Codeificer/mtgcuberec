/**
 * underrated-cards-v1 — Underrated Cards strategy.
 *
 * Surfaces cards in the pool that are likely undervalued: strong effects
 * at common/uncommon rarity, or high signal counts despite low price.
 *
 * A card is considered "underrated" when:
 *   - Its power signal count is ≥ 3 (many impactful oracle keywords)
 *   - Its rarity is common or uncommon (suggesting it may be overlooked)
 *   - OR its USD price is ≤ $1 but it has ≥ 3 power signals
 *
 * Returns cards sorted by (powerSignals / rarityRank) ratio — higher ratio
 * means more impact relative to how much it's "expected" to be good.
 */

import type { CardEvaluationStrategy, EvalCard, CardEvaluation } from './lib';
import { isLand, rarityRank, ROLE_SIGNALS } from './lib';

const POWER_SIGNALS = [
  'draw a card', 'draw two', 'draw three', 'scry', 'surveil',
  'destroy target', 'exile target', 'counter target',
  'creates', 'token', '+1/+1 counter', 'proliferate',
  'haste', 'flash', 'flying', 'trample', 'lifelink',
  'enters the battlefield', 'sacrifice', 'graveyard',
  'tutor', 'search your library',
];

function countPowerSignals(c: EvalCard): number {
  const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
  return POWER_SIGNALS.filter(s => text.includes(s)).length;
}

function usdPrice(c: EvalCard): number {
  const v = c.prices?.usd;
  if (!v) return 999;
  const n = parseFloat(v);
  return isNaN(n) ? 999 : n;
}

export const underratedCardsV1Strategy: CardEvaluationStrategy = (ctx, limit) => {
  const { pool } = ctx;

  return pool
    .filter(c => !isLand(c))
    .map(c => {
      const power = countPowerSignals(c);
      const rarity = rarityRank(c.rarity);
      const price = usdPrice(c);

      // Underrated score: high power / low rarity or low price
      const underratedScore = power > 0 ? (power * 10) / rarity + (price < 1 ? 15 : price < 3 ? 5 : 0) : 0;

      const role = (Object.entries(ROLE_SIGNALS) as [string, string[]][])
        .map(([r, sigs]) => ({
          r, hits: sigs.filter(s => ((c.oracleText ?? '') + ' ' + c.type).toLowerCase().includes(s)).length
        }))
        .sort((a, b) => b.hits - a.hits)[0]?.r ?? 'unknown';

      return {
        card: c,
        primaryRole: role as any,
        secondaryRoles: [],
        fitScore: Math.min(100, Math.round(underratedScore)),
        notes: `${power} power signal(s) at ${c.rarity} rarity${price < 10 ? ` ($${price.toFixed(2)})` : ''}.`,
      } satisfies CardEvaluation;
    })
    .filter(e => e.fitScore > 20 && rarityRank(e.card.rarity) <= 2) // common/uncommon only
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, limit);
};
