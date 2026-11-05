import assert from "node:assert";
import {
  keywordAbilitySynergyV1Strategy,
  abilitySynergyModifierV1Strategy,
  abilitySynergyModifierV2Strategy,
  replacementAbilitySynergyV1Strategy,
  replacementVectorV1Strategy,
  type KeywordSynergyDefinition,
  type ReplacementScoringInputV1,
} from "../index";

console.log("Running Ability Synergy Strategy Tests...");

const synergies: KeywordSynergyDefinition[] = [
  {
    id: "deathtouch-trample",
    ability_one: "Deathtouch",
    ability_two: "Trample",
    description: "Only lethal damage must be assigned before excess damage tramples over.",
    weight: 1,
  },
  {
    id: "flying-vigilance",
    ability_one: "Flying",
    ability_two: "Vigilance",
    description: "Evasive offense remains available to block.",
    weight: 1,
  },
];

const added = keywordAbilitySynergyV1Strategy.score(
  {
    sourceAbilities: ["Deathtouch"],
    candidateAbilities: ["deathtouch", "Trample"],
    synergies,
  },
  keywordAbilitySynergyV1Strategy.defaultConfig
);
assert.strictEqual(added.delta, 8);
assert.strictEqual(added.matches[0]?.relation, "ADDED");
assert.strictEqual(added.matches[0]?.sharedAnchor, "Deathtouch");

const unrelated = keywordAbilitySynergyV1Strategy.score(
  {
    sourceAbilities: ["Deathtouch"],
    candidateAbilities: ["Flying", "Vigilance"],
    synergies,
  },
  keywordAbilitySynergyV1Strategy.defaultConfig
);
assert.strictEqual(unrelated.delta, 0, "Unrelated synergy must not bias a replacement");

const preserved = keywordAbilitySynergyV1Strategy.score(
  {
    sourceAbilities: ["Deathtouch", "Trample"],
    candidateAbilities: ["Deathtouch", "Trample"],
    synergies,
  },
  keywordAbilitySynergyV1Strategy.defaultConfig
);
assert.strictEqual(preserved.delta, 3);
assert.strictEqual(preserved.matches[0]?.relation, "PRESERVED");

const lost = keywordAbilitySynergyV1Strategy.score(
  {
    sourceAbilities: ["Deathtouch", "Trample"],
    candidateAbilities: ["Deathtouch"],
    synergies,
  },
  keywordAbilitySynergyV1Strategy.defaultConfig
);
assert.strictEqual(lost.delta, -8);
assert.strictEqual(lost.matches[0]?.relation, "LOST");

const replacementInput: ReplacementScoringInputV1 = {
  source: {
    oracleId: "source",
    name: "Source",
    manaCost: "{2}{B}",
    manaValue: 3,
    colors: ["B"],
    colorIdentity: ["B"],
    typeLine: "Creature",
    oracleText: "Deathtouch",
    power: "2",
    toughness: "2",
    keywords: ["Deathtouch"],
    dataVersion: "test",
    priceUsd: null,
    priceSnapshotId: null,
  },
  candidate: {
    oracleId: "candidate",
    name: "Candidate",
    manaCost: "{2}{B}",
    manaValue: 3,
    colors: ["B"],
    colorIdentity: ["B"],
    typeLine: "Creature",
    oracleText: "Deathtouch, trample",
    power: "2",
    toughness: "2",
    keywords: ["Deathtouch", "Trample"],
    dataVersion: "test",
    priceUsd: null,
    priceSnapshotId: null,
  },
  pair: {
    pairAnalysisId: "pair",
    sourceOracleId: "source",
    candidateOracleId: "candidate",
    dimensions: {
      functional_similarity: 90,
      mana_efficiency_delta: 0,
      effect_magnitude_delta: 0,
      target_flexibility_delta: 0,
      timing_quality_delta: 0,
      reliability_delta: 0,
      additional_upside: 0,
      drawbacks: 0,
      stat_quality_delta: 0,
      keyword_quality_delta: 0,
      modal_flexibility_delta: 0,
      color_relationship: "IDENTICAL",
      color_distance: 0,
      confidence: 0.95,
    },
    parserVersion: "1",
    analysisVersion: "1",
    modelVersion: null,
    analyzedAt: "2026-10-07T00:00:00.000Z",
  },
  runtimeContext: {
    keyword_density: {},
    archetype_signals: [],
    effect_family_distribution: {},
    color_distribution: {},
    mana_curve: {},
    creature_types: [],
    user_tags: [],
    keyword_synergies: synergies,
  },
};

const base = replacementVectorV1Strategy.score(
  replacementInput,
  replacementVectorV1Strategy.defaultConfig
);
const replacement = replacementAbilitySynergyV1Strategy.score(
  replacementInput,
  replacementAbilitySynergyV1Strategy.defaultConfig
);
assert.strictEqual(replacement.scores.replacement, base.scores.replacement + 8);
assert.strictEqual(replacement.diagnostics.keywordSynergyDelta, 8);

const contextBiasedInput: ReplacementScoringInputV1 = {
  ...replacementInput,
  candidate: {
    ...replacementInput.candidate,
    name: "Flying Candidate",
    keywords: ["Flying"],
  },
  runtimeContext: {
    ...replacementInput.runtimeContext!,
    ability_synergy_context_cards: [
      {
        oracle_id: "context-vigilance",
        name: "Vigilance Context Card",
        keywords: ["Vigilance"],
        data_version: "test",
      },
    ],
  },
};
const contextBase = replacementVectorV1Strategy.score(
  contextBiasedInput,
  replacementVectorV1Strategy.defaultConfig
);
const contextBiased = replacementAbilitySynergyV1Strategy.score(
  contextBiasedInput,
  replacementAbilitySynergyV1Strategy.defaultConfig
);
assert.strictEqual(contextBiased.scores.replacement, contextBase.scores.replacement + 2);
assert.strictEqual(contextBiased.diagnostics.abilitySynergyContextDelta, 2);
assert.strictEqual(contextBiased.diagnostics.abilitySynergyCandidateContextAffinity, 1);

const deckAwareInput: ReplacementScoringInputV1 = {
  ...contextBiasedInput,
  runtimeContext: {
    ...contextBiasedInput.runtimeContext!,
    ability_synergy_context_cards: [
      {
        oracle_id: "vigilance-one",
        name: "Vigilance Support One",
        keywords: ["Vigilance"],
        data_version: "test",
        quantity: 1,
      },
      {
        oracle_id: "vigilance-two",
        name: "Vigilance Support Two",
        keywords: ["Vigilance"],
        data_version: "test",
        quantity: 1,
      },
      {
        oracle_id: "vigilance-three",
        name: "Vigilance Support Three",
        keywords: ["Vigilance"],
        data_version: "test",
        quantity: 1,
      },
    ],
  },
};
const deckBase = replacementVectorV1Strategy.score(
  deckAwareInput,
  replacementVectorV1Strategy.defaultConfig
);
const deckModified = abilitySynergyModifierV1Strategy.apply(
  deckAwareInput,
  deckBase,
  abilitySynergyModifierV1Strategy.defaultConfig
);
const deckDiagnostics = deckModified.diagnostics.abilitySynergyModifier as {
  candidateSupportingCardCount: number;
  candidateDeckAffinity: number;
};
assert.strictEqual(deckModified.scores.replacement, deckBase.scores.replacement + 5);
assert.strictEqual(
  deckDiagnostics.candidateSupportingCardCount,
  3
);
assert.ok(
  deckDiagnostics.candidateDeckAffinity > 2,
  "Multiple distinct support cards should improve deck affinity with diminishing returns"
);

const cyclingInput: ReplacementScoringInputV1 = {
  ...replacementInput,
  source: {
    ...replacementInput.source,
    oracleId: "cancel",
    name: "Cancel",
    manaCost: "{1}{U}{U}",
    colors: ["U"],
    colorIdentity: ["U"],
    typeLine: "Instant",
    oracleText: "Counter target spell.",
    power: null,
    toughness: null,
    keywords: [],
  },
  candidate: {
    ...replacementInput.candidate,
    oracleId: "neutralize",
    name: "Neutralize",
    manaCost: "{1}{U}{U}",
    colors: ["U"],
    colorIdentity: ["U"],
    typeLine: "Instant",
    oracleText: "Counter target spell. Cycling {2}.",
    power: null,
    toughness: null,
    keywords: ["Cycling"],
  },
  runtimeContext: {
    ...replacementInput.runtimeContext!,
    keyword_synergies: [],
    ability_synergy_context_cards: [
      {
        oracle_id: "fluctuator",
        name: "Fluctuator",
        keywords: [],
        oracle_text: "Cycling abilities you activate cost {2} less to activate.",
        data_version: "test",
        quantity: 1,
      },
    ],
  },
};
const cyclingBase = replacementVectorV1Strategy.score(
  cyclingInput,
  replacementVectorV1Strategy.defaultConfig
);
const cyclingModified = abilitySynergyModifierV2Strategy.apply(
  cyclingInput,
  cyclingBase,
  abilitySynergyModifierV2Strategy.defaultConfig
);
const cyclingDiagnostics = cyclingModified.diagnostics.abilitySynergyModifier as {
  abilityTextAdjustment: number;
  candidateTextDeckAffinity: number;
  candidateTextMatches: Array<{ contextCardName: string; ability: string }>;
};
assert.strictEqual(cyclingDiagnostics.abilityTextAdjustment, 16);
assert.strictEqual(cyclingDiagnostics.candidateTextDeckAffinity, 1);
assert.strictEqual(cyclingDiagnostics.candidateTextMatches[0]?.contextCardName, "Fluctuator");
assert.strictEqual(cyclingDiagnostics.candidateTextMatches[0]?.ability, "Cycling");
assert.strictEqual(
  cyclingModified.scores.replacement,
  Math.min(100, cyclingBase.scores.replacement + 16),
  "Fluctuator should reward a Cycling candidate through the generic synergy modifier"
);

const lowQualityCyclingBase = {
  ...cyclingBase,
  scores: { ...cyclingBase.scores, replacement: 48 },
};
const guardedCycling = abilitySynergyModifierV2Strategy.apply(
  cyclingInput,
  lowQualityCyclingBase,
  abilitySynergyModifierV2Strategy.defaultConfig
);
const guardedDiagnostics = guardedCycling.diagnostics.abilitySynergyModifier as {
  positiveSynergySuppressed: boolean;
  rawTotalAdjustment: number;
  totalAdjustment: number;
};
assert.strictEqual(guardedCycling.scores.replacement, 48);
assert.strictEqual(guardedDiagnostics.rawTotalAdjustment, 16);
assert.strictEqual(guardedDiagnostics.totalAdjustment, 0);
assert.strictEqual(guardedDiagnostics.positiveSynergySuppressed, true);

console.log("✓ All Ability Synergy Strategy Tests passed successfully!");
