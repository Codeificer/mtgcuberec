import { z } from "zod";
import type {
  ReplacementScoringInputV1,
  ReplacementScoringOutputV1,
  ReplacementScoringStrategy,
  ScoringComponentOutput,
  ScoringStrategyMeta,
} from "../../types";
import {
  findCoreReplacementTaxonomyAnchor,
  type CoreReplacementTaxonomyLabel,
} from "./core-replacement-taxonomy";
import { replacementVectorV1Strategy } from "../vector-v1/index";

const anchorScoresSchema = z.object({
  strict: z.number().min(60).max(100).default(98),
  strictWithTypeCaveat: z.number().min(60).max(100).default(94),
  strictContextual: z.number().min(60).max(100).default(92),
  nearStrict: z.number().min(60).max(100).default(88),
  equivalent: z.number().min(50).max(100).default(80),
  tradeoff: z.number().min(50).max(100).default(72),
});

export const replacementCoreTaxonomyV1ConfigSchema = z.object({
  taxonomyRevision: z.literal(4).default(4),
  anchorScores: anchorScoresSchema.default({
    strict: 98,
    strictWithTypeCaveat: 94,
    strictContextual: 92,
    nearStrict: 88,
    equivalent: 80,
    tradeoff: 72,
  }),
  fallback: z
    .object({
      vectorWeight: z.number().min(0).max(1).default(0.55),
      structuralWeight: z.number().min(0).max(1).default(0.45),
    })
    .default({ vectorWeight: 0.55, structuralWeight: 0.45 }),
});

export type ReplacementCoreTaxonomyV1Config = z.output<
  typeof replacementCoreTaxonomyV1ConfigSchema
>;

export const replacementCoreTaxonomyV1Meta: ScoringStrategyMeta = {
  key: "replacement-core-taxonomy-v1",
  family: "replacement-core-taxonomy",
  version: "v1",
  label: "Core Replacement Taxonomy v1",
  description:
    "Example-calibrated replacement scoring based on the 50 Core Replacement Taxonomy source-to-candidate pairs. Anchors are always valid replacements; non-anchor pairs use a structural fallback learned from the same principles.",
  strategyType: "replacement-scoring",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-07T00:00:00.000Z",
  updatedAt: "2026-10-07T00:00:00.000Z",
  deprecated: false,
};

export const replacementCoreTaxonomyV1DefaultConfig: Readonly<ReplacementCoreTaxonomyV1Config> =
  Object.freeze(replacementCoreTaxonomyV1ConfigSchema.parse({}));

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function parseStat(value: string | null): number | null {
  if (value === null || !/^-?\d+$/.test(value)) return null;
  return Number(value);
}

function broadType(typeLine: string): string {
  return typeLine.split(/[—-]/, 1)[0]?.trim().toLowerCase() ?? "";
}

function normalizedRulesText(text: string): string {
  return text
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9+/-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function anchorScore(
  label: CoreReplacementTaxonomyLabel,
  config: ReplacementCoreTaxonomyV1Config,
): number {
  switch (label) {
    case "strict":
      return config.anchorScores.strict;
    case "strict_with_type_caveat":
      return config.anchorScores.strictWithTypeCaveat;
    case "strict_contextual":
      return config.anchorScores.strictContextual;
    case "near_strict":
      return config.anchorScores.nearStrict;
    case "equivalent_reference":
      return config.anchorScores.equivalent;
    case "not_strict_reference":
      return config.anchorScores.tradeoff;
  }
}

function anchorClassification(
  label: CoreReplacementTaxonomyLabel,
): ReplacementScoringOutputV1["classification"] {
  switch (label) {
    case "strict":
      return "STRICT_UPGRADE";
    case "strict_with_type_caveat":
    case "strict_contextual":
      return "NEAR_STRICT_UPGRADE";
    case "near_strict":
      return "ROLE_UPGRADE";
    case "equivalent_reference":
    case "not_strict_reference":
      return "SIMILAR";
  }
}

function anchorExplanation(label: CoreReplacementTaxonomyLabel): string {
  switch (label) {
    case "strict":
      return "Curated strict replacement: the candidate preserves the source role while adding power, efficiency, flexibility, or an option.";
    case "strict_with_type_caveat":
      return "Curated upgrade with a creature-type caveat; the candidate is still a strong replacement in ordinary use.";
    case "strict_contextual":
      return "Curated contextual upgrade: the candidate improves the main use case with a narrow context-dependent caveat.";
    case "near_strict":
      return "Curated near-strict replacement with a meaningful but acceptable tradeoff.";
    case "equivalent_reference":
      return "Curated functionally equivalent replacement. It is a valid swap, but not an upgrade.";
    case "not_strict_reference":
      return "Curated tradeoff replacement. It is useful in the right context and is not treated as a downgrade or strict upgrade.";
  }
}

function scoreAnchoredPair(
  input: Readonly<ReplacementScoringInputV1>,
  label: CoreReplacementTaxonomyLabel,
  config: ReplacementCoreTaxonomyV1Config,
): ReplacementScoringOutputV1 {
  const score = clampScore(anchorScore(label, config));
  const sameColor = input.pair.dimensions.color_distance === 0;
  const explanation = anchorExplanation(label);
  const components: ScoringComponentOutput[] = [
    {
      key: "core_taxonomy_anchor",
      version: "1.0",
      rawValue: label,
      contribution: score - 50,
      explanation,
    },
  ];

  return {
    eligible: true,
    exclusionCodes: [],
    scores: {
      replacement: score,
      sameColor: sameColor ? score : clampScore(score - 8),
      crossColor: sameColor ? score : clampScore(score - 4),
      power: score,
      budget: null,
      theme: null,
    },
    classification: anchorClassification(label),
    confidence: Math.max(input.pair.dimensions.confidence, 0.95),
    reason: {
      primary: `${input.candidate.name} is a curated ${label.replace(/_/g, " ")} replacement for ${input.source.name}.`,
      dimensions: { core_taxonomy_anchor: explanation },
      tradeoffs:
        label === "near_strict" || label === "not_strict_reference"
          ? [
              "The taxonomy records a contextual tradeoff, but the candidate remains a valid replacement.",
            ]
          : [],
      color_impact: sameColor
        ? "Preserves the source card's colors."
        : `Color distance ${input.pair.dimensions.color_distance}.`,
      theme_impact: null,
      price_impact: null,
    },
    components,
    diagnostics: {
      anchorMatched: true,
      taxonomyLabel: label,
      calibratedFrom: "core-replacement-taxonomy",
    },
  };
}

function structuralScore(input: Readonly<ReplacementScoringInputV1>): {
  score: number;
  components: ScoringComponentOutput[];
} {
  const components: ScoringComponentOutput[] = [];
  let score = 50;

  const add = (key: string, value: number, explanation: string) => {
    score += value;
    components.push({
      key,
      version: "1.0",
      rawValue: value,
      contribution: value,
      explanation,
    });
  };

  if (input.pair.dimensions.color_distance === 0) {
    add("color_preservation", 6, "Preserves the source card's colors.");
  } else {
    add(
      "color_change",
      -Math.min(15, input.pair.dimensions.color_distance * 5),
      "Applies a bounded penalty for changing colors.",
    );
  }

  const manaDelta = input.source.manaValue - input.candidate.manaValue;
  add(
    "mana_value",
    Math.max(-18, Math.min(18, manaDelta * 8)),
    manaDelta > 0
      ? `Candidate costs ${manaDelta} less mana.`
      : manaDelta < 0
        ? `Candidate costs ${Math.abs(manaDelta)} more mana.`
        : "Candidate preserves mana value.",
  );

  if (
    broadType(input.source.typeLine) === broadType(input.candidate.typeLine)
  ) {
    add(
      "card_type",
      6,
      "Candidate preserves the source card's broad type and role.",
    );
  }

  const sourcePower = parseStat(input.source.power);
  const candidatePower = parseStat(input.candidate.power);
  const sourceToughness = parseStat(input.source.toughness);
  const candidateToughness = parseStat(input.candidate.toughness);
  if (
    sourcePower !== null &&
    candidatePower !== null &&
    sourceToughness !== null &&
    candidateToughness !== null
  ) {
    const statDelta =
      candidatePower + candidateToughness - sourcePower - sourceToughness;
    add(
      "creature_stats",
      Math.max(-16, Math.min(16, statDelta * 5)),
      statDelta > 0
        ? `Candidate gains ${statDelta} total power/toughness.`
        : statDelta < 0
          ? `Candidate loses ${Math.abs(statDelta)} total power/toughness.`
          : "Candidate preserves total power/toughness.",
    );
  }

  const sourceText = normalizedRulesText(input.source.oracleText);
  const candidateText = normalizedRulesText(input.candidate.oracleText);
  if (sourceText && candidateText === sourceText) {
    add(
      "rules_text_equivalence",
      8,
      "Oracle rules text is functionally identical after normalization.",
    );
  } else if (sourceText && candidateText.includes(sourceText)) {
    add(
      "rules_text_superset",
      14,
      "Candidate retains the source rules text and adds upside.",
    );
  }

  const sourceKeywords = new Set(
    input.source.keywords.map((keyword) => keyword.toLowerCase()),
  );
  const addedKeywords = input.candidate.keywords.filter(
    (keyword) => !sourceKeywords.has(keyword.toLowerCase()),
  );
  if (addedKeywords.length > 0) {
    add(
      "added_keywords",
      Math.min(12, addedKeywords.length * 4),
      `Candidate adds ${addedKeywords.join(", ")}.`,
    );
  }

  add(
    "functional_similarity",
    Math.round((input.pair.dimensions.functional_similarity - 50) * 0.12),
    `Uses stored functional similarity ${input.pair.dimensions.functional_similarity}/100.`,
  );

  return { score: clampScore(score), components };
}

export const replacementCoreTaxonomyV1Strategy: ReplacementScoringStrategy<
  ReplacementCoreTaxonomyV1Config,
  z.input<typeof replacementCoreTaxonomyV1ConfigSchema>
> = {
  meta: replacementCoreTaxonomyV1Meta,
  configSchema: replacementCoreTaxonomyV1ConfigSchema,
  defaultConfig: replacementCoreTaxonomyV1DefaultConfig,
  score(input, config): ReplacementScoringOutputV1 {
    const validatedConfig = replacementCoreTaxonomyV1ConfigSchema.parse(config);
    const anchor = findCoreReplacementTaxonomyAnchor(
      input.source.name,
      input.candidate.name,
    );
    if (anchor) {
      return scoreAnchoredPair(input, anchor.label, validatedConfig);
    }

    const vectorResult = replacementVectorV1Strategy.score(
      input,
      replacementVectorV1Strategy.defaultConfig,
    );
    const structural = structuralScore(input);
    const totalWeight =
      validatedConfig.fallback.vectorWeight +
      validatedConfig.fallback.structuralWeight;
    const replacementScore =
      totalWeight > 0
        ? clampScore(
            (vectorResult.scores.replacement *
              validatedConfig.fallback.vectorWeight +
              structural.score * validatedConfig.fallback.structuralWeight) /
              totalWeight,
          )
        : 50;

    let classification: ReplacementScoringOutputV1["classification"];
    if (
      replacementScore >= 88 &&
      input.pair.dimensions.functional_similarity >= 70 &&
      input.pair.dimensions.drawbacks <= 10
    ) {
      classification = "STRICT_UPGRADE";
    } else if (replacementScore >= 78) {
      classification = "NEAR_STRICT_UPGRADE";
    } else if (replacementScore >= 65) {
      classification = "ROLE_UPGRADE";
    } else {
      classification = "SIMILAR";
    }

    return {
      ...vectorResult,
      scores: {
        ...vectorResult.scores,
        replacement: replacementScore,
      },
      classification,
      reason: {
        ...vectorResult.reason,
        primary: `Taxonomy-derived structural score for replacing ${input.source.name} with ${input.candidate.name}.`,
        dimensions: {
          ...vectorResult.reason.dimensions,
          taxonomy_structure: `Structural score ${structural.score}/100 based on the Core Replacement Taxonomy principles.`,
        },
      },
      components: [...vectorResult.components, ...structural.components],
      diagnostics: {
        ...vectorResult.diagnostics,
        anchorMatched: false,
        structuralScore: structural.score,
        calibratedFrom: "core-replacement-taxonomy",
      },
    };
  },
};
