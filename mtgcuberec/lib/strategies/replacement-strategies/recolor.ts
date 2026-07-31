/**
 * recolor-v1 — "Different Color" replacement strategy.
 *
 * Finds cards that play the same functional role as the target but in a
 * different colour identity, keeping mana cost structure as close as
 * possible.
 *
 * The primary filter is strict:
 *   - Exact same CMC — a 2UU card maps to other 4-mana cards (2WW, 4R, etc.)
 *   - Same broad supertype (Planeswalker → Planeswalker, Creature → Creature,
 *     Instant → Instant, etc.)
 *   - Must have at least one colour that differs from the target
 *   - Must not be colourless (shifting to colourless isn't recoloring)
 *
 * Tie-breaking (within the strict filter):
 *   1. Same pip count — 2UU (2 coloured pips) prefers 2WW over 1W (1 pip)
 *   2. Keyword / oracle-text similarity
 *   3. Same subtype (e.g. Wizard → Wizard)
 *   4. Rarity quality
 *
 * If the strict filter yields fewer than `limit` results the CMC constraint
 * is relaxed by ±1 to fill remaining slots.
 */

import type { ReplacementStrategy, ReplacementCard } from './lib';
import { rarityRank, sharedKeywords, sharedSubtypes } from './lib';

/** Extract the leading supertype(s) before the em dash, e.g. "Legendary Planeswalker". */
function supertypes(c: ReplacementCard): string[] {
  const beforeDash = c.type.split('—')[0]?.trim() ?? c.type;
  return beforeDash.toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * The "broad role" is the most important type word:
 * planeswalker > creature > instant > sorcery > enchantment > artifact > land
 */
const ROLE_PRIORITY = [
  'planeswalker', 'creature', 'instant', 'sorcery', 'enchantment', 'artifact', 'land',
];
function broadRole(c: ReplacementCard): string {
  const st = supertypes(c);
  return ROLE_PRIORITY.find(r => st.includes(r)) ?? st[0] ?? '';
}

/** Count coloured pips in a mana cost string, e.g. "{2}{U}{U}" → 2. */
function pipCount(manaCost: string | null): number {
  if (!manaCost) return 0;
  const pips = manaCost.match(/\{[WUBRG]\}/g);
  return pips?.length ?? 0;
}

export const recolorV1Strategy: ReplacementStrategy = (ctx, limit) => {
  const { target, candidates } = ctx;

  const targetColorSet = new Set(target.colorIdentity);
  const targetRole     = broadRole(target);
  const targetPips     = pipCount(target.manaCost);

  /**
   * True when the candidate qualifies as a colour-shift of the target:
   * different colour identity, not colourless, same broad role, exact CMC.
   */
  const isStrictRecolor = (c: ReplacementCard): boolean => {
    if (!c.colorIdentity.length) return false;
    if (!c.colorIdentity.some(col => !targetColorSet.has(col))) return false;
    if (broadRole(c) !== targetRole) return false;
    return c.cmc === target.cmc;
  };

  /** Relaxed filter: allows ±1 CMC, still requires role + colour shift. */
  const isRelaxedRecolor = (c: ReplacementCard): boolean => {
    if (!c.colorIdentity.length) return false;
    if (!c.colorIdentity.some(col => !targetColorSet.has(col))) return false;
    if (broadRole(c) !== targetRole) return false;
    return Math.abs(c.cmc - target.cmc) <= 1;
  };

  const score = (c: ReplacementCard): number => {
    let s = 0;

    // ── Pip-count match — 2UU → 2WW is better than 2UU → 4W ──────────────
    const pipDiff = Math.abs(pipCount(c.manaCost) - targetPips);
    if (pipDiff === 0)      s += 10;
    else if (pipDiff === 1) s += 4;
    else                    s -= pipDiff * 3;

    // ── Functional text similarity ─────────────────────────────────────────
    s += sharedKeywords(target, c) * 5;
    s += sharedSubtypes(target, c) * 4;

    // ── Rarity quality proxy ───────────────────────────────────────────────
    s += rarityRank(c.rarity) * 2;

    // ── Minor bonus for partial colour overlap (splash consideration) ──────
    const overlap = c.colorIdentity.filter(col => targetColorSet.has(col)).length;
    s += overlap * 1;

    return s;
  };

  const strict = candidates
    .filter(c => c.scryfallId !== target.scryfallId && isStrictRecolor(c))
    .sort((a, b) => score(b) - score(a));

  if (strict.length >= limit) return strict.slice(0, limit);

  // Fill remaining slots from the ±1 CMC relaxed pool (excluding already found)
  const strictIds = new Set(strict.map(c => c.scryfallId));
  const relaxed = candidates
    .filter(c => c.scryfallId !== target.scryfallId && !strictIds.has(c.scryfallId) && isRelaxedRecolor(c))
    .sort((a, b) => score(b) - score(a));

  return [...strict, ...relaxed].slice(0, limit);
};
