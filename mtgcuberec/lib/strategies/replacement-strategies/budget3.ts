/**
 * budget-v3 — "Cheaper Version" replacement strategy.
 *
 * Extends v2's savings-first scoring while giving a much stronger bias to
 * candidates that share the target's mana value, card types, and subtypes.
 * Alternate printings are kept in the result set by default, and callers may
 * opt out when they want only the cheapest printing of each card.
 */

import type { ReplacementCard, ReplacementContext } from './lib';
import { rarityRank, sharedKeywords, sharedSubtypes, usdPrice } from './lib';

export type BudgetV3Options = {
  /** Include cheaper alternate printings of the target card. */
  includeTargetVersions?: boolean;
  /** Include alternate printings of suggested cards instead of one per name. */
  showOtherVersions?: boolean;
};

const DEFAULT_OPTIONS: Required<BudgetV3Options> = {
  includeTargetVersions: true,
  showOtherVersions: true,
};

function normaliseName(card: ReplacementCard): string {
  return card.name.trim().toLowerCase();
}

function typeParts(card: ReplacementCard): { types: Set<string>; subtypes: Set<string> } {
  const [typePart = '', subtypePart = ''] = card.type.split(/\s+[—-]\s+/, 2);

  return {
    types: new Set(
      typePart
        .toLowerCase()
        .split(/\s+/)
        .map((part) => part.trim())
        .filter(Boolean)
    ),
    subtypes: new Set(
      subtypePart
        .toLowerCase()
        .split(/\s+/)
        .map((part) => part.trim())
        .filter(Boolean)
    ),
  };
}

function intersectionSize(a: Set<string>, b: Set<string>): number {
  return [...a].filter((value) => b.has(value)).length;
}

function sameSet(a: Set<string>, b: Set<string>): boolean {
  return a.size === b.size && intersectionSize(a, b) === a.size;
}

/**
 * This remains assignable to ReplacementStrategy: the third argument is
 * optional, so the registry can continue to invoke strategies with two args.
 */
export function budgetV3Strategy(
  ctx: ReplacementContext,
  limit: number,
  options: BudgetV3Options = {}
): ReplacementCard[] {
  if (limit <= 0) return [];

  const { target, candidates } = ctx;
  const settings = { ...DEFAULT_OPTIONS, ...options };
  const targetPrice = usdPrice(target);
  const targetName = normaliseName(target);
  const targetParts = typeParts(target);

  const cheaperCandidates = candidates.filter(
    (candidate) => candidate.scryfallId !== target.scryfallId && usdPrice(candidate) < targetPrice
  );

  // An alternate printing of the target is useful on its own, so keep those
  // suggestions ahead of replacements when requested.
  const targetVersions = settings.includeTargetVersions
    ? cheaperCandidates
        .filter((candidate) => normaliseName(candidate) === targetName)
        .sort((a, b) => usdPrice(a) - usdPrice(b))
    : [];

  const targetVersionIds = new Set(targetVersions.map((card) => card.scryfallId));

  const scored = cheaperCandidates
    .filter(
      (candidate) =>
        normaliseName(candidate) !== targetName && !targetVersionIds.has(candidate.scryfallId)
    )
    .map((candidate) => {
      const price = usdPrice(candidate);
      const candidateParts = typeParts(candidate);
      const sharedTypes = intersectionSize(targetParts.types, candidateParts.types);
      const subtypeOverlap = sharedSubtypes(target, candidate);
      const cmcDiff = Math.abs(candidate.cmc - target.cmc);

      let score = 0;

      // Keep v2's preference for meaningful dollar savings.
      const absoluteSavings = targetPrice - price;
      const percentageSavings = targetPrice > 0 ? absoluteSavings / targetPrice : 0;
      score += absoluteSavings * 8;
      score += percentageSavings * 12;

      // V3's primary role signals: mana value, card type, and subtype.
      if (cmcDiff === 0) score += 24;
      else if (cmcDiff === 1) score += 6;
      else score -= cmcDiff * 4;

      score += sharedTypes * 12;
      if (sameSet(targetParts.types, candidateParts.types)) score += 12;

      score += subtypeOverlap * 14;
      if (targetParts.subtypes.size > 0 && sameSet(targetParts.subtypes, candidateParts.subtypes)) {
        score += 10;
      }

      // Oracle role and rarity remain useful secondary signals from v2.
      score += sharedKeywords(target, candidate) * 4;
      const rarity = rarityRank(candidate.rarity);
      if (rarity >= 3) score += 4;
      else if (rarity === 2) score += 1;

      return { card: candidate, score };
    })
    .sort((a, b) => b.score - a.score || usdPrice(a.card) - usdPrice(b.card));

  const roleSimilar = settings.showOtherVersions
    ? scored.map(({ card }) => card)
    : [
        ...scored
          .reduce((byName, entry) => {
            const name = normaliseName(entry.card);
            if (!byName.has(name)) byName.set(name, entry);
            return byName;
          }, new Map<string, (typeof scored)[number]>())
          .values(),
      ].map(({ card }) => card);

  return [...targetVersions, ...roleSimilar].slice(0, limit);
}
