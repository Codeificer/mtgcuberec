import type { AbilitySynergyContextCard } from "@repo/mtg-types";
import { z } from "zod";
import type {
  ReplacementScoringInputV1,
  ReplacementScoringOutputV1,
  ReplacementScoringStrategy,
  ScoringStrategyMeta,
} from "../../types";
import {
  replacementAbilitySynergyV1ConfigSchema,
  replacementAbilitySynergyV1Strategy,
} from "../ability-synergy-v1/index";
import {
  findAbilityTextBenefits,
  type AbilityTextBenefitMatch,
} from "./ability-text-benefit";

export const replacementAbilitySynergyV2ConfigSchema = z.object({
  base: replacementAbilitySynergyV1ConfigSchema.default(
    replacementAbilitySynergyV1Strategy.defaultConfig
  ),
  addedTextBenefitBonus: z.number().min(0).max(40).default(16),
  lostTextBenefitPenalty: z.number().min(0).max(40).default(16),
  maximumTextAdjustment: z.number().min(0).max(50).default(32),
  minimumTextConfidence: z.number().min(0).max(1).default(0.7),
});

export type ReplacementAbilitySynergyV2Config = z.output<
  typeof replacementAbilitySynergyV2ConfigSchema
>;

export const replacementAbilitySynergyV2Meta: ScoringStrategyMeta = {
  key: "replacement-ability-synergy-v2",
  family: "replacement-ability-synergy",
  version: "v2",
  label: "Ability Synergy Replacement v2",
  description:
    "Extends v1 with oracle-text analysis that rewards candidate abilities explicitly supported by selected context cards, such as Fluctuator reducing Cycling costs.",
  strategyType: "replacement-scoring",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  runtimeContextKeys: ["keyword_synergies", "ability_synergy_context_cards"],
  createdAt: "2026-10-08T00:00:00.000Z",
  updatedAt: "2026-10-08T00:00:00.000Z",
  deprecated: false,
};

export const replacementAbilitySynergyV2DefaultConfig: Readonly<ReplacementAbilitySynergyV2Config> =
  Object.freeze(replacementAbilitySynergyV2ConfigSchema.parse({}));

type ScoredTextBenefitMatch = AbilityTextBenefitMatch & {
  relation: "ADDED" | "PRESERVED" | "LOST";
  contribution: number;
};

function matchKey(match: AbilityTextBenefitMatch): string {
  return `${match.contextCardOracleId}::${match.ability.trim().toLowerCase()}`;
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export const replacementAbilitySynergyV2Strategy: ReplacementScoringStrategy<
  ReplacementAbilitySynergyV2Config,
  z.input<typeof replacementAbilitySynergyV2ConfigSchema>
> = {
  meta: replacementAbilitySynergyV2Meta,
  configSchema: replacementAbilitySynergyV2ConfigSchema,
  defaultConfig: replacementAbilitySynergyV2DefaultConfig,
  score(input: Readonly<ReplacementScoringInputV1>, config): ReplacementScoringOutputV1 {
    const validatedConfig = replacementAbilitySynergyV2ConfigSchema.parse(config);
    const baseResult = replacementAbilitySynergyV1Strategy.score(
      input,
      validatedConfig.base
    );
    const contextCards = (input.runtimeContext?.ability_synergy_context_cards ??
      []) as readonly AbilitySynergyContextCard[];
    const excludedOracleIds = new Set([
      input.source.oracleId,
      input.candidate.oracleId,
    ]);
    const sourceBenefits = findAbilityTextBenefits(
      input.source.keywords,
      contextCards,
      excludedOracleIds
    ).filter((match) => match.confidence >= validatedConfig.minimumTextConfidence);
    const candidateBenefits = findAbilityTextBenefits(
      input.candidate.keywords,
      contextCards,
      excludedOracleIds
    ).filter((match) => match.confidence >= validatedConfig.minimumTextConfidence);
    const sourceByKey = new Map(sourceBenefits.map((match) => [matchKey(match), match]));
    const candidateByKey = new Map(
      candidateBenefits.map((match) => [matchKey(match), match])
    );
    const matches: ScoredTextBenefitMatch[] = [];

    for (const [key, match] of sourceByKey) {
      if (candidateByKey.has(key)) {
        matches.push({ ...match, relation: "PRESERVED", contribution: 0 });
      } else {
        matches.push({
          ...match,
          relation: "LOST",
          contribution: -validatedConfig.lostTextBenefitPenalty * match.confidence,
        });
      }
    }
    for (const [key, match] of candidateByKey) {
      if (sourceByKey.has(key)) continue;
      matches.push({
        ...match,
        relation: "ADDED",
        contribution: validatedConfig.addedTextBenefitBonus * match.confidence,
      });
    }

    const rawTextDelta = matches.reduce(
      (sum, match) => sum + match.contribution,
      0
    );
    const textDelta = Math.round(
      Math.max(
        -validatedConfig.maximumTextAdjustment,
        Math.min(validatedConfig.maximumTextAdjustment, rawTextDelta)
      )
    );
    const replacementScore = clampScore(
      baseResult.scores.replacement + textDelta
    );
    const changedMatches = matches.filter((match) => match.relation !== "PRESERVED");
    const textSummary = changedMatches.length
      ? changedMatches
          .map(
            (match) =>
              `${match.relation.toLowerCase()}: ${match.contextCardName} supports ${match.ability} via ${match.cue.toLowerCase().replace(/_/g, " ")} (${match.contribution >= 0 ? "+" : ""}${match.contribution.toFixed(1)}).`
          )
          .join(" ")
      : "No selected context-card text changes the value of this candidate's abilities.";

    return {
      ...baseResult,
      scores: {
        ...baseResult.scores,
        replacement: replacementScore,
      },
      reason: {
        ...baseResult.reason,
        primary: `Text-aware ability-synergy replacement score for ${input.source.name} to ${input.candidate.name}.`,
        dimensions: {
          ...baseResult.reason.dimensions,
          ability_text_benefit: textSummary,
        },
        tradeoffs: [
          ...baseResult.reason.tradeoffs,
          ...matches
            .filter((match) => match.relation === "LOST")
            .map(
              (match) =>
                `Loses ${match.contextCardName}'s support for ${match.ability}: ${match.excerpt}`
            ),
        ],
      },
      components: [
        ...baseResult.components,
        {
          key: "ability_text_benefit",
          version: "1.0",
          rawValue: candidateBenefits.length,
          contribution: textDelta,
          explanation: textSummary,
        },
      ],
      diagnostics: {
        ...baseResult.diagnostics,
        abilityTextBenefitDelta: textDelta,
        abilityTextBenefitRawDelta: rawTextDelta,
        abilityTextBenefitSourceMatches: sourceBenefits,
        abilityTextBenefitCandidateMatches: candidateBenefits,
        abilityTextBenefitMatches: matches,
      },
    };
  },
};
