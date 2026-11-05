import { z } from "zod";
import type {
  KeywordAbilityComparison,
  KeywordAbilitySnapshot,
  KeywordStrengthInputV1,
  KeywordStrengthOutputV1,
  KeywordStrengthStrategy,
  KeywordStrengthStrategyMeta,
} from "../../types";
import {
  NAMED_KEYWORD_UPGRADE_EDGES,
  ORDERED_NUMERIC_KEYWORDS,
  type OrderedNumericKeyword,
} from "./keyword-hierarchy";

export const keywordAbilityHierarchyV1ConfigSchema = z.object({
  namedUpgradeStep: z.number().min(1).max(50).default(14),
  numericUpgradeStep: z.number().min(1).max(25).default(6),
  downgradeStep: z.number().min(1).max(50).default(14),
  lostKeywordPenalty: z.number().min(0).max(50).default(12),
  maximumAdjustment: z.number().min(1).max(50).default(40),
});

export type KeywordAbilityHierarchyV1Config = z.output<
  typeof keywordAbilityHierarchyV1ConfigSchema
>;

export const keywordAbilityHierarchyV1Meta: KeywordStrengthStrategyMeta = {
  key: "keyword-ability-hierarchy-v1",
  family: "keyword-ability-hierarchy",
  version: "v1",
  label: "Keyword Ability Hierarchy v1",
  description:
    "Directional comparison of named keyword upgrades and ordered numeric keyword abilities.",
  strategyType: "keyword-strength",
  inputContractVersion: "keyword-strength-input-v1",
  outputContractVersion: "keyword-strength-output-v1",
  createdAt: "2026-10-07T00:00:00.000Z",
  updatedAt: "2026-10-07T00:00:00.000Z",
  deprecated: false,
};

export const keywordAbilityHierarchyV1DefaultConfig: Readonly<KeywordAbilityHierarchyV1Config> =
  Object.freeze(keywordAbilityHierarchyV1ConfigSchema.parse({}));

type ParsedAbility = {
  canonical: string;
  family: OrderedNumericKeyword | null;
  value: number | null;
};

function normalizeKeyword(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[{}]/g, "")
    .replace(/[—–-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function displayKeyword(canonical: string): string {
  return canonical.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function parseNumericKeyword(value: string): ParsedAbility | null {
  const normalized = normalizeKeyword(value);
  for (const family of ORDERED_NUMERIC_KEYWORDS) {
    const match = normalized.match(new RegExp(`^${family}\\s+(\\d+)$`, "i"));
    if (match) {
      const numericValue = Number(match[1]);
      return {
        canonical: `${family} ${numericValue}`,
        family,
        value: numericValue,
      };
    }
  }
  return null;
}

export function extractKeywordAbilities(
  snapshot: Readonly<KeywordAbilitySnapshot>
): ParsedAbility[] {
  const abilities = new Map<string, ParsedAbility>();
  const genericNumericFamilies = new Set<OrderedNumericKeyword>();

  for (const rawKeyword of snapshot.keywords) {
    const numeric = parseNumericKeyword(rawKeyword);
    if (numeric) {
      abilities.set(numeric.canonical, numeric);
      continue;
    }

    const normalized = normalizeKeyword(rawKeyword);
    if (!normalized) continue;
    if ((ORDERED_NUMERIC_KEYWORDS as readonly string[]).includes(normalized)) {
      genericNumericFamilies.add(normalized as OrderedNumericKeyword);
    } else {
      abilities.set(normalized, {
        canonical: normalized,
        family: null,
        value: null,
      });
    }
  }

  for (const family of ORDERED_NUMERIC_KEYWORDS) {
    const pattern = new RegExp(`\\b${family}\\s+(?:\\{\\s*)?(\\d+)(?:\\s*\\})?`, "gi");
    let foundNumericValue = false;
    for (const match of snapshot.oracleText.matchAll(pattern)) {
      const numericValue = Number(match[1]);
      const canonical = `${family} ${numericValue}`;
      abilities.set(canonical, { canonical, family, value: numericValue });
      foundNumericValue = true;
    }
    if (!foundNumericValue && genericNumericFamilies.has(family)) {
      abilities.set(family, { canonical: family, family: null, value: null });
    }
  }

  return [...abilities.values()].sort((a, b) =>
    a.canonical.localeCompare(b.canonical)
  );
}

const NAMED_UPGRADES = new Map<string, string[]>();
for (const [source, candidate] of NAMED_KEYWORD_UPGRADE_EDGES) {
  const existing = NAMED_UPGRADES.get(source) ?? [];
  existing.push(candidate);
  NAMED_UPGRADES.set(source, existing);
}

function namedUpgradeDistance(source: string, candidate: string): number | null {
  if (source === candidate) return 0;
  const queue: Array<{ ability: string; distance: number }> = [
    { ability: source, distance: 0 },
  ];
  const visited = new Set<string>([source]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of NAMED_UPGRADES.get(current.ability) ?? []) {
      if (next === candidate) return current.distance + 1;
      if (!visited.has(next)) {
        visited.add(next);
        queue.push({ ability: next, distance: current.distance + 1 });
      }
    }
  }
  return null;
}

/** Positive means candidate is stronger; negative means candidate is weaker. */
function strengthDistance(source: ParsedAbility, candidate: ParsedAbility): number | null {
  if (source.canonical === candidate.canonical) return 0;
  if (
    source.family &&
    candidate.family === source.family &&
    source.value !== null &&
    candidate.value !== null
  ) {
    return candidate.value - source.value;
  }

  const upgradeDistance = namedUpgradeDistance(source.canonical, candidate.canonical);
  if (upgradeDistance !== null) return upgradeDistance;
  const downgradeDistance = namedUpgradeDistance(candidate.canonical, source.canonical);
  if (downgradeDistance !== null) return -downgradeDistance;
  return null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export const keywordAbilityHierarchyV1Strategy: KeywordStrengthStrategy<
  KeywordAbilityHierarchyV1Config,
  z.input<typeof keywordAbilityHierarchyV1ConfigSchema>
> = {
  meta: keywordAbilityHierarchyV1Meta,
  configSchema: keywordAbilityHierarchyV1ConfigSchema,
  defaultConfig: keywordAbilityHierarchyV1DefaultConfig,
  score(input, config): KeywordStrengthOutputV1 {
    const validatedConfig = keywordAbilityHierarchyV1ConfigSchema.parse(config);
    const sourceAbilities = extractKeywordAbilities(input.source);
    const candidateAbilities = extractKeywordAbilities(input.candidate);
    const unusedCandidateIndexes = new Set(
      candidateAbilities.map((_, index) => index)
    );
    const comparisons: KeywordAbilityComparison[] = [];

    for (const source of sourceAbilities) {
      const exactIndex = candidateAbilities.findIndex(
        (candidate, index) =>
          unusedCandidateIndexes.has(index) &&
          candidate.canonical === source.canonical
      );
      if (exactIndex >= 0) {
        unusedCandidateIndexes.delete(exactIndex);
        comparisons.push({
          source: displayKeyword(source.canonical),
          candidate: displayKeyword(source.canonical),
          relation: "PRESERVED",
          levels: 0,
          contribution: 0,
          explanation: `${displayKeyword(source.canonical)} is preserved.`,
        });
        continue;
      }

      const related = [...unusedCandidateIndexes]
        .map((index) => ({
          index,
          candidate: candidateAbilities[index]!,
          distance: strengthDistance(source, candidateAbilities[index]!),
        }))
        .filter(
          (item): item is { index: number; candidate: ParsedAbility; distance: number } =>
            item.distance !== null && item.distance !== 0
        )
        .sort((a, b) => {
          if (a.distance > 0 && b.distance < 0) return -1;
          if (a.distance < 0 && b.distance > 0) return 1;
          return Math.abs(a.distance) - Math.abs(b.distance);
        });

      const match = related[0];
      if (match) {
        unusedCandidateIndexes.delete(match.index);
        const isUpgrade = match.distance > 0;
        const levels = Math.abs(match.distance);
        const step = source.family
          ? validatedConfig.numericUpgradeStep
          : isUpgrade
            ? validatedConfig.namedUpgradeStep
            : validatedConfig.downgradeStep;
        const contribution = (isUpgrade ? 1 : -1) * levels * step;
        comparisons.push({
          source: displayKeyword(source.canonical),
          candidate: displayKeyword(match.candidate.canonical),
          relation: isUpgrade ? "UPGRADE" : "DOWNGRADE",
          levels,
          contribution,
          explanation: `${displayKeyword(match.candidate.canonical)} is ${levels === 1 ? "a direct" : `a ${levels}-step`} ${isUpgrade ? "upgrade over" : "downgrade from"} ${displayKeyword(source.canonical)}.`,
        });
        continue;
      }

      comparisons.push({
        source: displayKeyword(source.canonical),
        candidate: null,
        relation: "LOST",
        levels: 1,
        contribution: -validatedConfig.lostKeywordPenalty,
        explanation: `${displayKeyword(source.canonical)} is not preserved by the candidate.`,
      });
    }

    for (const index of unusedCandidateIndexes) {
      const candidate = candidateAbilities[index]!;
      comparisons.push({
        source: null,
        candidate: displayKeyword(candidate.canonical),
        relation: "ADDED",
        levels: 0,
        contribution: 0,
        explanation: `${displayKeyword(candidate.canonical)} is added, but has no configured source relationship.`,
      });
    }

    const upgrades = comparisons.filter((item) => item.relation === "UPGRADE");
    const downgrades = comparisons.filter(
      (item) => item.relation === "DOWNGRADE" || item.relation === "LOST"
    );
    const rawDelta = comparisons.reduce(
      (total, comparison) => total + comparison.contribution,
      0
    );
    const delta = clamp(
      rawDelta,
      -validatedConfig.maximumAdjustment,
      validatedConfig.maximumAdjustment
    );
    const classification =
      upgrades.length > 0 && downgrades.length === 0
        ? "UPGRADE"
        : upgrades.length === 0 && downgrades.length > 0
          ? "DOWNGRADE"
          : upgrades.length > 0 && downgrades.length > 0
            ? "MIXED"
            : "EQUIVALENT";

    return {
      score: clamp(50 + delta, 0, 100),
      delta,
      classification,
      comparisons,
      upgrades,
      downgrades,
      preserved: comparisons
        .filter((item) => item.relation === "PRESERVED")
        .map((item) => item.source!),
      added: comparisons
        .filter((item) => item.relation === "ADDED")
        .map((item) => item.candidate!),
      lost: comparisons
        .filter((item) => item.relation === "LOST")
        .map((item) => item.source!),
      diagnostics: {
        rawDelta,
        sourceAbilities: sourceAbilities.map((item) => item.canonical),
        candidateAbilities: candidateAbilities.map((item) => item.canonical),
      },
    };
  },
};

