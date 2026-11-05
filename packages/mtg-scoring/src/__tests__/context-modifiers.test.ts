import assert from "node:assert";
import {
  requireReplacementModifierStrategy,
  type ReplacementScoringInputV1,
  type ReplacementScoringOutputV1,
} from "../index";

console.log("Running Context Modifier Tests...");

const baseInput: ReplacementScoringInputV1 = {
  source: {
    oracleId: "source",
    name: "Source Card",
    manaCost: "{4}{R}",
    manaValue: 5,
    colors: ["R"],
    colorIdentity: ["R"],
    typeLine: "Creature — Human",
    oracleText: "",
    power: "3",
    toughness: "3",
    keywords: [],
    dataVersion: "v1",
    priceUsd: 20,
    priceSnapshotId: "price-source",
  },
  candidate: {
    oracleId: "candidate",
    name: "Candidate Card",
    manaCost: "{1}{W}",
    manaValue: 2,
    colors: ["W"],
    colorIdentity: ["W"],
    typeLine: "Artifact Creature — Elf",
    oracleText: "When Candidate Card enters, draw a card.",
    power: "2",
    toughness: "2",
    keywords: [],
    dataVersion: "v1",
    priceUsd: 5,
    priceSnapshotId: "price-candidate",
  },
  pair: {
    pairAnalysisId: "pair",
    sourceOracleId: "source",
    candidateOracleId: "candidate",
    dimensions: {
      functional_similarity: 80,
      mana_efficiency_delta: 20,
      effect_magnitude_delta: 0,
      target_flexibility_delta: 0,
      timing_quality_delta: 0,
      reliability_delta: 0,
      additional_upside: 0,
      drawbacks: 0,
      stat_quality_delta: 0,
      keyword_quality_delta: 0,
      modal_flexibility_delta: 0,
      color_distance: 1,
      color_relationship: "COLOR_SHIFT",
      confidence: 0.9,
    },
    parserVersion: "v1",
    analysisVersion: "v1",
    modelVersion: null,
    analyzedAt: "2026-10-12T00:00:00.000Z",
  },
  runtimeContext: {
    keyword_density: {},
    archetype_signals: ["artifacts"],
    effect_family_distribution: {
      removal: 3,
      "card draw": 2,
      ramp: 3,
      "mana fixing": 2,
      "board wipe": 2,
      "graveyard recursion": 1,
    },
    color_distribution: { W: 1, U: 5, B: 5, R: 5, G: 5 },
    mana_curve: { 1: 1, 2: 2, 3: 4, 4: 4, 5: 5 },
    creature_types: ["elf", "elf", "elf", "human"],
    user_tags: [],
    context_cards: [
      {
        oracle_id: "source",
        name: "Source Card",
        keywords: [],
        oracle_text: "",
        data_version: "v1",
        quantity: 1,
        mana_value: 5,
        color_identity: ["R"],
        type_line: "Creature — Human",
      },
    ],
  },
};

const baseOutput: ReplacementScoringOutputV1 = {
  eligible: true,
  exclusionCodes: [],
  scores: {
    replacement: 60,
    sameColor: 60,
    crossColor: 60,
    power: 60,
    budget: null,
    theme: null,
  },
  classification: "ROLE_UPGRADE",
  confidence: 0.9,
  reason: {
    primary: "Test replacement",
    dimensions: {},
    tradeoffs: [],
    color_impact: null,
    theme_impact: null,
    price_impact: null,
  },
  components: [],
  diagnostics: {},
};

for (const modifierKey of [
  "modifier-mana-curve-fit-v1",
  "modifier-budget-efficiency-v1",
  "modifier-effect-coverage-v1",
  "modifier-color-balance-v1",
  "modifier-archetype-fit-v1",
  "modifier-typal-density-v1",
]) {
  const modifier = requireReplacementModifierStrategy(modifierKey);
  const result = modifier.apply(baseInput, baseOutput, modifier.defaultConfig);
  assert.ok(
    result.scores.replacement > baseOutput.scores.replacement,
    `${modifierKey} should reward the contextual improvement`,
  );
  assert.strictEqual(result.components.at(-1)?.contribution! > 0, true);
}

const roleModifier = requireReplacementModifierStrategy(
  "modifier-role-preservation-v1",
);
const roleResult = roleModifier.apply(
  {
    ...baseInput,
    pair: {
      ...baseInput.pair,
      dimensions: { ...baseInput.pair.dimensions, functional_similarity: 20 },
    },
  },
  baseOutput,
  {
    ...(roleModifier.defaultConfig as Record<string, unknown>),
    hardExcludeBelowMinimum: true,
  },
);
assert.ok(roleResult.scores.replacement < baseOutput.scores.replacement);
assert.strictEqual(roleResult.eligible, false);
assert.ok(roleResult.exclusionCodes.includes("ROLE_PRESERVATION_FAILED"));

const budgetModifier = requireReplacementModifierStrategy(
  "modifier-budget-efficiency-v1",
);

const valueUpgradeModifier = requireReplacementModifierStrategy(
  "modifier-value-upgrade-v1",
);
const valueUpgradeResult = valueUpgradeModifier.apply(
  baseInput,
  baseOutput,
  valueUpgradeModifier.defaultConfig,
);
assert.ok(
  valueUpgradeResult.scores.replacement > baseOutput.scores.replacement,
);
assert.strictEqual(
  (
    valueUpgradeResult.diagnostics.valueUpgradeModifier as {
      maximumPremiumUsd: number;
    }
  ).maximumPremiumUsd,
  10,
);

const blingUpgradeModifier = requireReplacementModifierStrategy(
  "modifier-bling-upgrade-v1",
);
const blingUpgradeResult = blingUpgradeModifier.apply(baseInput, baseOutput, {
  ...(blingUpgradeModifier.defaultConfig as Record<string, unknown>),
  priceOverridesUsd: { "Source Card": 5, "Candidate Card": 250 },
  releaseYearOverrides: { "Candidate Card": 1994 },
  availabilityOverrides: { "Candidate Card": 0.8 },
});
assert.ok(
  blingUpgradeResult.scores.replacement > baseOutput.scores.replacement,
);
const scarceBlingResult = blingUpgradeModifier.apply(baseInput, baseOutput, {
  ...(blingUpgradeModifier.defaultConfig as Record<string, unknown>),
  priceOverridesUsd: { "Source Card": 5, "Candidate Card": 1000 },
  releaseYearOverrides: { "Candidate Card": 1993 },
  availabilityOverrides: { "Candidate Card": 0.05 },
});
assert.ok(scarceBlingResult.scores.replacement < baseOutput.scores.replacement);
const guardedBudgetResult = budgetModifier.apply(
  baseInput,
  { ...baseOutput, scores: { ...baseOutput.scores, replacement: 30 } },
  budgetModifier.defaultConfig,
);
assert.strictEqual(guardedBudgetResult.scores.replacement, 30);
assert.strictEqual(
  (
    guardedBudgetResult.diagnostics.budgetEfficiencyModifier as {
      positiveAdjustmentSuppressed: boolean;
    }
  ).positiveAdjustmentSuppressed,
  true,
);

const archetypeModifier = requireReplacementModifierStrategy(
  "modifier-archetype-fit-v1",
);
const configuredArchetypeResult = archetypeModifier.apply(
  {
    ...baseInput,
    source: {
      ...baseInput.source,
      typeLine: "Sorcery",
      oracleText: "Draw two cards.",
    },
    candidate: {
      ...baseInput.candidate,
      typeLine: "Instant",
      oracleText:
        "Create a blue creature token. Sacrifice it at the beginning of the next end step.",
    },
    runtimeContext: {
      ...baseInput.runtimeContext!,
      archetype_signals: ["artifacts", "sacrifice", "spellslinger", "tokens"],
    },
  },
  baseOutput,
  {
    ...(archetypeModifier.defaultConfig as Record<string, unknown>),
    activeArchetypes: ["artifacts"],
  },
);
assert.strictEqual(
  configuredArchetypeResult.scores.replacement,
  baseOutput.scores.replacement,
);
assert.deepStrictEqual(
  (
    configuredArchetypeResult.diagnostics.archetypeFitModifier as {
      activeArchetypes: string[];
    }
  ).activeArchetypes,
  ["artifacts"],
);

const typalModifier = requireReplacementModifierStrategy(
  "modifier-typal-density-v1",
);
const offTypeResult = typalModifier.apply(
  {
    ...baseInput,
    source: {
      ...baseInput.source,
      typeLine: "Creature — Goblin Warrior",
    },
    candidate: {
      ...baseInput.candidate,
      typeLine: "Creature — Dinosaur",
    },
  },
  baseOutput,
  {
    ...(typalModifier.defaultConfig as Record<string, unknown>),
    targetCreatureTypes: ["goblin"],
    hardExcludeOffType: true,
  },
);
assert.strictEqual(offTypeResult.eligible, false);
assert.ok(offTypeResult.exclusionCodes.includes("TYPAL_MEMBERSHIP_REQUIRED"));

console.log("Context Modifier Tests Passed!");
