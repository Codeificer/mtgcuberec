import { z } from "zod";
import type {
  ReplacementScoringInputV1,
  ReplacementScoringOutputV1,
  ReplacementScoringStrategy,
  ScoringStrategyMeta,
} from "../../types";
import {
  keywordAbilityHierarchyV1ConfigSchema,
  keywordAbilityHierarchyV1Strategy,
} from "../../keyword/ability-hierarchy-v1/index";
import { replacementVectorV1Strategy } from "../vector-v1/index";

export const replacementKeywordStrengthV1ConfigSchema = z.object({
  keyword: keywordAbilityHierarchyV1ConfigSchema.default(
    keywordAbilityHierarchyV1Strategy.defaultConfig
  ),
  strictUpgradeFloor: z.number().min(60).max(100).default(88),
  minimumFunctionalSimilarity: z.number().min(0).max(100).default(60),
});

export type ReplacementKeywordStrengthV1Config = z.output<
  typeof replacementKeywordStrengthV1ConfigSchema
>;

export const replacementKeywordStrengthV1Meta: ScoringStrategyMeta = {
  key: "replacement-keyword-strength-v1",
  family: "replacement-keyword-strength",
  version: "v1",
  label: "Keyword Strength Replacement v1",
  description:
    "Replacement scoring that combines the stored pair vector with directional keyword ability upgrades.",
  strategyType: "replacement-scoring",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-07T00:00:00.000Z",
  updatedAt: "2026-10-07T00:00:00.000Z",
  deprecated: false,
};

export const replacementKeywordStrengthV1DefaultConfig: Readonly<ReplacementKeywordStrengthV1Config> =
  Object.freeze(replacementKeywordStrengthV1ConfigSchema.parse({}));

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function normalizedValues(values: readonly string[]): string[] {
  return [...values].map((value) => value.toUpperCase()).sort();
}

function arraysEqual(left: readonly string[], right: readonly string[]): boolean {
  const normalizedLeft = normalizedValues(left);
  const normalizedRight = normalizedValues(right);
  return (
    normalizedLeft.length === normalizedRight.length &&
    normalizedLeft.every((value, index) => value === normalizedRight[index])
  );
}

function broadType(typeLine: string): string {
  return typeLine.split(/[—-]/, 1)[0]?.trim().toLowerCase() ?? "";
}

function hasEquivalentCardFrame(input: Readonly<ReplacementScoringInputV1>): boolean {
  return (
    input.source.manaValue === input.candidate.manaValue &&
    input.source.manaCost === input.candidate.manaCost &&
    arraysEqual(input.source.colors, input.candidate.colors) &&
    arraysEqual(input.source.colorIdentity, input.candidate.colorIdentity) &&
    broadType(input.source.typeLine) === broadType(input.candidate.typeLine) &&
    input.source.power === input.candidate.power &&
    input.source.toughness === input.candidate.toughness
  );
}

export const replacementKeywordStrengthV1Strategy: ReplacementScoringStrategy<
  ReplacementKeywordStrengthV1Config,
  z.input<typeof replacementKeywordStrengthV1ConfigSchema>
> = {
  meta: replacementKeywordStrengthV1Meta,
  configSchema: replacementKeywordStrengthV1ConfigSchema,
  defaultConfig: replacementKeywordStrengthV1DefaultConfig,
  score(input, config): ReplacementScoringOutputV1 {
    const validatedConfig = replacementKeywordStrengthV1ConfigSchema.parse(config);
    const vectorResult = replacementVectorV1Strategy.score(
      input,
      replacementVectorV1Strategy.defaultConfig
    );
    const keywordResult = keywordAbilityHierarchyV1Strategy.score(
      {
        source: {
          keywords: input.source.keywords,
          oracleText: input.source.oracleText,
        },
        candidate: {
          keywords: input.candidate.keywords,
          oracleText: input.candidate.oracleText,
        },
      },
      validatedConfig.keyword
    );

    const pureKeywordUpgrade =
      keywordResult.upgrades.length > 0 &&
      keywordResult.downgrades.length === 0;
    const clearFrameUpgrade =
      pureKeywordUpgrade &&
      hasEquivalentCardFrame(input) &&
      input.pair.dimensions.functional_similarity >=
        validatedConfig.minimumFunctionalSimilarity;

    let replacementScore = clampScore(
      vectorResult.scores.replacement + keywordResult.delta
    );
    let powerScore = clampScore(vectorResult.scores.power + keywordResult.delta);
    let classification = vectorResult.classification;
    let confidence = vectorResult.confidence;

    if (clearFrameUpgrade) {
      replacementScore = Math.max(
        replacementScore,
        validatedConfig.strictUpgradeFloor
      );
      powerScore = Math.max(powerScore, validatedConfig.strictUpgradeFloor);
      classification = "STRICT_UPGRADE";
      confidence = Math.max(confidence, 0.98);
    } else if (pureKeywordUpgrade) {
      classification =
        replacementScore >= 78
          ? "NEAR_STRICT_UPGRADE"
          : replacementScore >= 60
            ? "ROLE_UPGRADE"
            : classification;
    } else if (keywordResult.classification === "DOWNGRADE") {
      classification = replacementScore >= 60 ? "ROLE_UPGRADE" : "SIMILAR";
    }

    const keywordSummary =
      keywordResult.comparisons.length > 0
        ? keywordResult.comparisons
            .map((comparison) => comparison.explanation)
            .join(" ")
        : "Neither card has a parsed keyword ability.";

    return {
      ...vectorResult,
      scores: {
        ...vectorResult.scores,
        replacement: replacementScore,
        power: powerScore,
      },
      classification,
      confidence,
      reason: {
        ...vectorResult.reason,
        primary: clearFrameUpgrade
          ? `${input.candidate.name} is a strict keyword upgrade over ${input.source.name} with the same cost, colors, type, and stats.`
          : `Keyword-aware replacement score for ${input.source.name} to ${input.candidate.name}.`,
        dimensions: {
          ...vectorResult.reason.dimensions,
          keyword_strength: keywordSummary,
        },
        tradeoffs: [
          ...vectorResult.reason.tradeoffs,
          ...keywordResult.downgrades.map(
            (comparison) => comparison.explanation
          ),
        ],
      },
      components: [
        ...vectorResult.components,
        {
          key: "keyword_strength",
          version: "1.0",
          rawValue: keywordResult.score,
          contribution: replacementScore - vectorResult.scores.replacement,
          explanation: keywordSummary,
        },
      ],
      diagnostics: {
        ...vectorResult.diagnostics,
        keywordStrategyKey: keywordAbilityHierarchyV1Strategy.meta.key,
        keywordClassification: keywordResult.classification,
        keywordDelta: keywordResult.delta,
        keywordComparisons: keywordResult.comparisons,
        equivalentCardFrame: hasEquivalentCardFrame(input),
        clearKeywordUpgrade: clearFrameUpgrade,
      },
    };
  },
};

