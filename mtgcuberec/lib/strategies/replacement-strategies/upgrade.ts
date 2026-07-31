/**
 * upgrade-v1 — "Strictly Better" replacement strategy.
 *
 * Finds cards that are objectively stronger than the target while staying
 * in the same functional role.  Scores primarily on rarity (quality proxy),
 * keyword richness, and role similarity — with a moderate CMC preference
 * so we don't suggest wildly different mana costs.
 */

import type { ReplacementStrategy, ReplacementCard } from './lib';
import { rarityRank, sharedKeywords, sharedSubtypes } from './lib';

export const upgradeV1Strategy: ReplacementStrategy = (ctx, limit) => {
  const { target, candidates } = ctx;

  const score = (c: ReplacementCard): number => {
    let s = 0;

    // Quality proxy: higher rarity → likely better card
    s += rarityRank(c.rarity) * 6;

    // Role similarity: keyword & subtype overlap with the target
    s += sharedKeywords(target, c) * 4;
    s += sharedSubtypes(target, c) * 3;

    // Prefer same or close CMC — penalise deviation > 1
    const cmcDiff = Math.abs(c.cmc - target.cmc);
    if (cmcDiff === 0)      s += 6;
    else if (cmcDiff === 1) s += 2;
    else                    s -= cmcDiff * 2;

    // Prefer at least the same rarity or better
    if (rarityRank(c.rarity) < rarityRank(target.rarity)) s -= 10;

    // Same colours preferred
    const sharedColors = c.colors.filter(col => target.colors.includes(col)).length;
    s += sharedColors * 2;

    return s;
  };

  return [...candidates]
    .filter(c => c.scryfallId !== target.scryfallId)
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
};
