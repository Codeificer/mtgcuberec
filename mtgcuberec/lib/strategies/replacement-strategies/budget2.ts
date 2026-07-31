/**
 * budget-v2 — "Cheaper Version" replacement strategy, revised.
 *
 * Differences from v1:
 * ─────────────────────
 * 1. Absolute savings first, % savings as tiebreaker.
 *    v1 rewarded only percentage savings, so a $0.10 → $0.05 saving (50%)
 *    outranked a $5.00 → $3.00 saving (40%).  v2 scores absolute dollar
 *    savings more heavily so large-price drops rise to the top.
 *
 * 2. Rarity floor preference.
 *    v1 could surface bulk commons ahead of solid uncommons/rares.
 *    v2 adds a small bonus for uncommon+ cards so the results feel
 *    higher-quality, while still listing any cheaper option that exists.
 *
 * 3. Oracle-text role score applied to same-name cheaper printings too.
 *    v1 sorted same-card reprints purely by price.  v2 also applies keyword
 *    similarity so a reprint with relevant reminder text (e.g. rules text
 *    differences in newer oracle wording) can rank ahead of a slightly
 *    cheaper but otherwise identical older printing.
 *
 * Pass 1 — cheaper printings of the exact same card (sorted by combined
 *           absolute-savings + role score).
 * Pass 2 — cheaper role-similar cards (sorted by absolute savings with
 *           %-savings tiebreaker, keyword/subtype overlap, and CMC closeness).
 */

import type { ReplacementStrategy, ReplacementCard } from './lib';
import { rarityRank, sharedKeywords, sharedSubtypes, usdPrice } from './lib';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * True if the type line contains "creature".
 */
function isCreature(c: ReplacementCard): boolean {
  return c.type.toLowerCase().includes('creature');
}

// ---------------------------------------------------------------------------
// Strategy
// ---------------------------------------------------------------------------

export const budgetV2Strategy: ReplacementStrategy = (ctx, limit) => {
  const { target, candidates } = ctx;
  const targetPrice = usdPrice(target);

  // ── Pass 1: cheaper printings of the exact same card ──────────────────────
  // Sort by a combined score: absolute savings (primary) + role keywords (tiebreaker).
  const sameName = candidates
    .filter(c =>
      c.scryfallId !== target.scryfallId &&
      c.name.toLowerCase() === target.name.toLowerCase() &&
      usdPrice(c) < targetPrice,
    )
    .map(c => {
      const price   = usdPrice(c);
      const absSave = targetPrice - price;
      const roleSim = sharedKeywords(target, c) * 0.5;
      return { card: c, score: absSave * 10 + roleSim };
    })
    .sort((a, b) => b.score - a.score)
    .map(({ card }) => card);

  // ── Pass 2: cheaper role-similar cards ────────────────────────────────────
  const sameNameIds = new Set(sameName.map(c => c.scryfallId));

  const roleScore = (c: ReplacementCard): number => {
    const price = usdPrice(c);
    if (price >= targetPrice) return -Infinity;

    let s = 0;

    // Primary: absolute dollar savings (most impactful metric)
    const absSave  = targetPrice - price;
    s += absSave * 8;

    // Secondary: normalised % savings as tiebreaker for similarly-priced cards
    const savePct = targetPrice > 0 ? (targetPrice - price) / targetPrice : 0;
    s += savePct * 12;

    // Role similarity
    s += sharedKeywords(target, c) * 4;
    s += sharedSubtypes(target, c) * 3;

    // CMC closeness
    const cmcDiff = Math.abs(c.cmc - target.cmc);
    if (cmcDiff === 0)      s += 6;
    else if (cmcDiff === 1) s += 2;
    else                    s -= cmcDiff * 2;

    // Rarity quality floor: prefer uncommon+ over commons in budget results
    const rar = rarityRank(c.rarity);
    if (rar >= 2) s += 4;       // rare or mythic: clear bonus
    else if (rar === 1) s += 1; // uncommon: small bonus

    // Penalty for type mismatch (creature vs non-creature)
    if (isCreature(target) !== isCreature(c)) s -= 8;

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
