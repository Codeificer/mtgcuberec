/**
 * budget-v1 — "Cheaper Version" replacement strategy.
 *
 * Priority 1 — cheaper printings of the exact same card.
 *   Same oracle name, different scryfallId, lower USD price.
 *   Sorted by price ascending (cheapest first).
 *
 * Priority 2 — cheaper cards with a similar role.
 *   Fills remaining slots once same-card printings are exhausted.
 *   Scores on price savings, keyword/subtype overlap, and CMC closeness.
 */

import type { ReplacementStrategy, ReplacementCard } from './lib';
import { sharedKeywords, sharedSubtypes, usdPrice } from './lib';

export const budgetV1Strategy: ReplacementStrategy = (ctx, limit) => {
  const { target, candidates } = ctx;
  const targetPrice = usdPrice(target);

  // ── Pass 1: cheaper printings of the exact same card ──────────────────────
  const sameName = candidates
    .filter(c =>
      c.scryfallId !== target.scryfallId &&
      c.name.toLowerCase() === target.name.toLowerCase() &&
      usdPrice(c) < targetPrice,
    )
    .sort((a, b) => usdPrice(a) - usdPrice(b));

  // ── Pass 2: cheaper role-similar cards ────────────────────────────────────
  const sameNameIds = new Set(sameName.map(c => c.scryfallId));

  const roleScore = (c: ReplacementCard): number => {
    const price = usdPrice(c);
    if (price >= targetPrice) return -Infinity;

    let s = 0;

    // Primary: percentage savings (rewards meaningful price drops)
    const savingPct = targetPrice > 0 ? (targetPrice - price) / targetPrice : 0;
    s += savingPct * 40;

    // Secondary: role similarity
    s += sharedKeywords(target, c) * 4;
    s += sharedSubtypes(target, c) * 3;

    // Tertiary: CMC closeness
    const cmcDiff = Math.abs(c.cmc - target.cmc);
    if (cmcDiff === 0)      s += 6;
    else if (cmcDiff === 1) s += 2;
    else                    s -= cmcDiff * 2;

    // Penalty for type mismatch (creature vs non-creature)
    const targetIsCreature = target.type.toLowerCase().includes('creature');
    const candIsCreature   = c.type.toLowerCase().includes('creature');
    if (targetIsCreature !== candIsCreature) s -= 8;

    return s;
  };

  const roleSimilar = candidates
    .filter(c =>
      c.scryfallId !== target.scryfallId &&
      !sameNameIds.has(c.scryfallId),
    )
    .map(c => ({ card: c, s: roleScore(c) }))
    .filter(({ s }) => s > -Infinity)
    .sort((a, b) => b.s - a.s)
    .map(({ card }) => card);

  // Same-name cheaper printings fill the top slots; role-similar fill the rest
  return [...sameName, ...roleSimilar].slice(0, limit);
};
