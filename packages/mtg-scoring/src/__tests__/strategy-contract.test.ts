import assert from "node:assert";
import {
  listReplacementScoringStrategies,
  getReplacementScoringStrategy,
  requireReplacementScoringStrategy,
  UnknownScoringStrategyError,
  computeStrategyFingerprint,
  computePairInputFingerprint,
  canonicalJson,
  replacementLegacyRankingV1Strategy,
  replacementVectorV1Strategy,
  replacementCoreTaxonomyV1Strategy,
  replacementKeywordStrengthV1Strategy,
  listKeywordSynergyStrategies,
  requireKeywordSynergyStrategy,
  listKeywordStrengthStrategies,
  requireKeywordStrengthStrategy,
  listReplacementModifierStrategies,
  requireReplacementModifierStrategy,
  HARD_ELIGIBILITY_RULES_V1,
  CORE_REPLACEMENT_TAXONOMY_ANCHORS,
  type ReplacementScoringInputV1,
} from "../index";

console.log("Running Strategy Foundation & Contract Tests...");

// 1. Registry & Strategies Listing
const strats = listReplacementScoringStrategies();
assert.ok(strats.length >= 5, "Expected at least 5 registered strategies");
const legacyDescriptor = strats.find(
  (s) => s.key === "replacement-legacy-ranking-v1",
);
const vectorDescriptor = strats.find((s) => s.key === "replacement-vector-v1");
const vectorV2Descriptor = strats.find(
  (s) => s.key === "replacement-vector-v2",
);
const taxonomyDescriptor = strats.find(
  (s) => s.key === "replacement-core-taxonomy-v1",
);
const keywordReplacementDescriptor = strats.find(
  (s) => s.key === "replacement-keyword-strength-v1",
);
const colorShiftDescriptor = strats.find(
  (s) => s.key === "replacement-color-shift-v1",
);
assert.ok(legacyDescriptor, "Legacy descriptor found");
assert.ok(vectorDescriptor, "Vector descriptor found");
assert.ok(vectorV2Descriptor, "Vector v2 descriptor found");
assert.ok(taxonomyDescriptor, "Core taxonomy descriptor found");
assert.ok(keywordReplacementDescriptor, "Keyword replacement descriptor found");
assert.ok(colorShiftDescriptor, "Intentional color shift descriptor found");

// 2. Strict Resolver
assert.ok(requireReplacementScoringStrategy("replacement-legacy-ranking-v1"));
assert.ok(requireReplacementScoringStrategy("replacement-vector-v1"));
assert.ok(requireReplacementScoringStrategy("replacement-vector-v2"));
assert.ok(requireReplacementScoringStrategy("replacement-core-taxonomy-v1"));
assert.ok(requireReplacementScoringStrategy("replacement-keyword-strength-v1"));
assert.ok(requireReplacementScoringStrategy("replacement-ability-synergy-v1"));
assert.ok(requireReplacementScoringStrategy("replacement-ability-synergy-v2"));
assert.ok(requireReplacementScoringStrategy("replacement-color-shift-v1"));
assert.strictEqual(listKeywordStrengthStrategies().length, 1);
assert.ok(requireKeywordStrengthStrategy("keyword-ability-hierarchy-v1"));
assert.strictEqual(listKeywordSynergyStrategies().length, 1);
assert.ok(requireKeywordSynergyStrategy("keyword-ability-synergy-v1"));
assert.strictEqual(listReplacementModifierStrategies().length, 13);
assert.ok(requireReplacementModifierStrategy("modifier-hard-eligibility-v1"));
assert.ok(requireReplacementModifierStrategy("modifier-color-shift-v1"));
assert.ok(requireReplacementModifierStrategy("modifier-synergy-v1"));
for (const modifierKey of [
  "modifier-synergy-v2",
  "modifier-mana-curve-fit-v1",
  "modifier-budget-efficiency-v1",
  "modifier-value-upgrade-v1",
  "modifier-bling-upgrade-v1",
  "modifier-effect-coverage-v1",
  "modifier-color-balance-v1",
  "modifier-role-preservation-v1",
  "modifier-archetype-fit-v1",
  "modifier-typal-density-v1",
]) {
  assert.ok(
    requireReplacementModifierStrategy(modifierKey),
    `${modifierKey} registered`,
  );
}
assert.strictEqual(HARD_ELIGIBILITY_RULES_V1.length, 28);
assert.throws(() => {
  requireReplacementScoringStrategy("non-existent-strategy");
}, UnknownScoringStrategyError);

// 3. Immutability & Canonical JSON Fingerprints
const configA = { b: 2, a: 1 };
const configB = { a: 1, b: 2 };
assert.strictEqual(canonicalJson(configA), canonicalJson(configB));
assert.strictEqual(
  computeStrategyFingerprint(
    "replacement-vector-v1",
    "replacement-scoring-input-v1",
    configA,
  ),
  computeStrategyFingerprint(
    "replacement-vector-v1",
    "replacement-scoring-input-v1",
    configB,
  ),
);

// 4. Strategy Scoring Test (Vector-v1)
const mockInput: ReplacementScoringInputV1 = {
  source: {
    oracleId: "card-a",
    name: "Cancel",
    manaCost: "{1}{U}{U}",
    manaValue: 3,
    colors: ["U"],
    colorIdentity: ["U"],
    typeLine: "Instant",
    oracleText: "Counter target spell.",
    power: null,
    toughness: null,
    keywords: [],
    dataVersion: "dv1",
    priceUsd: 0.25,
    priceSnapshotId: "ps1",
  },
  candidate: {
    oracleId: "card-b",
    name: "Counterspell",
    manaCost: "{U}{U}",
    manaValue: 2,
    colors: ["U"],
    colorIdentity: ["U"],
    typeLine: "Instant",
    oracleText: "Counter target spell.",
    power: null,
    toughness: null,
    keywords: [],
    dataVersion: "dv1",
    priceUsd: 1.5,
    priceSnapshotId: "ps1",
  },
  pair: {
    pairAnalysisId: "pa1",
    sourceOracleId: "card-a",
    candidateOracleId: "card-b",
    dimensions: {
      functional_similarity: 95,
      mana_efficiency_delta: 50,
      effect_magnitude_delta: 50,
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
      confidence: 0.98,
    },
    parserVersion: "1.0",
    analysisVersion: "1.0",
    modelVersion: null,
    analyzedAt: "2026-10-07T00:00:00.000Z",
  },
  runtimeContext: null,
};

const vectorResult = replacementVectorV1Strategy.score(
  mockInput,
  replacementVectorV1Strategy.defaultConfig,
);
assert.strictEqual(vectorResult.eligible, true);
assert.strictEqual(vectorResult.classification, "STRICT_UPGRADE");
assert.ok(
  vectorResult.scores.replacement > 50,
  "Counterspell should score > 50 as replacement for Cancel",
);

const legacyResult = replacementLegacyRankingV1Strategy.score(
  mockInput,
  replacementLegacyRankingV1Strategy.defaultConfig,
);
assert.strictEqual(legacyResult.eligible, true);
assert.strictEqual(legacyResult.classification, "STRICT_UPGRADE");
assert.ok(legacyResult.scores.replacement > 50);

// Universal eligibility rules apply consistently through the strategy registry.
const guardedLegacyStrategy = requireReplacementScoringStrategy(
  "replacement-legacy-ranking-v1",
);
const tokenCandidateResult = guardedLegacyStrategy.score(
  {
    ...mockInput,
    candidate: {
      ...mockInput.candidate,
      name: "Illusion Token",
      typeLine: "Token Creature — Illusion",
    },
  },
  guardedLegacyStrategy.defaultConfig,
);
assert.strictEqual(tokenCandidateResult.eligible, false);
assert.ok(
  tokenCandidateResult.exclusionCodes.includes(
    "TOKEN_CANDIDATE_FOR_NON_TOKEN_SOURCE",
  ),
);

const tokenForTokenResult = guardedLegacyStrategy.score(
  {
    ...mockInput,
    source: {
      ...mockInput.source,
      name: "Soldier Token",
      typeLine: "Token Creature — Soldier",
    },
    candidate: {
      ...mockInput.candidate,
      name: "Illusion Token",
      typeLine: "Token Creature — Illusion",
    },
  },
  guardedLegacyStrategy.defaultConfig,
);
assert.strictEqual(tokenForTokenResult.eligible, true);

const hardEligibilityModifier = requireReplacementModifierStrategy(
  "modifier-hard-eligibility-v1",
);
const sameCardResult = hardEligibilityModifier.apply(
  {
    ...mockInput,
    candidate: {
      ...mockInput.candidate,
      oracleId: mockInput.source.oracleId,
    },
  },
  legacyResult,
  hardEligibilityModifier.defaultConfig,
);
assert.strictEqual(sameCardResult.eligible, false);
assert.ok(sameCardResult.exclusionCodes.includes("SAME_CARD"));

const colorShiftModifier = requireReplacementModifierStrategy(
  "modifier-color-shift-v1",
);
const colorShiftResult = colorShiftModifier.apply(
  {
    ...mockInput,
    candidate: {
      ...mockInput.candidate,
      colors: ["B"],
      colorIdentity: ["B"],
    },
  },
  legacyResult,
  { targetColors: ["B"] },
);
assert.strictEqual(colorShiftResult.eligible, true);
assert.ok(
  colorShiftResult.scores.replacement >= legacyResult.scores.replacement,
);

// 5. Every Core Replacement Taxonomy source -> candidate is a valid,
// non-downgrade replacement under the example-calibrated strategy.
assert.strictEqual(CORE_REPLACEMENT_TAXONOMY_ANCHORS.length, 51);
for (const [
  sourceName,
  candidateName,
  label,
] of CORE_REPLACEMENT_TAXONOMY_ANCHORS) {
  const taxonomyResult = replacementCoreTaxonomyV1Strategy.score(
    {
      ...mockInput,
      source: { ...mockInput.source, name: sourceName },
      candidate: { ...mockInput.candidate, name: candidateName },
    },
    replacementCoreTaxonomyV1Strategy.defaultConfig,
  );
  assert.strictEqual(
    taxonomyResult.eligible,
    true,
    `${sourceName} -> ${candidateName} should be eligible`,
  );
  assert.ok(
    taxonomyResult.scores.replacement >= 60,
    `${sourceName} -> ${candidateName} (${label}) should score as a useful replacement`,
  );
  assert.notStrictEqual(
    taxonomyResult.classification,
    "UNSURE",
    `${sourceName} -> ${candidateName} should not be uncertain`,
  );
  assert.strictEqual(taxonomyResult.diagnostics.anchorMatched, true);
}

// Direction matters: the reverse of an anchor uses the structural fallback.
const reverseTaxonomyResult = replacementCoreTaxonomyV1Strategy.score(
  {
    ...mockInput,
    source: { ...mockInput.source, name: "Elite Vanguard" },
    candidate: { ...mockInput.candidate, name: "Eager Cadet" },
  },
  replacementCoreTaxonomyV1Strategy.defaultConfig,
);
assert.strictEqual(reverseTaxonomyResult.diagnostics.anchorMatched, false);

const nestRobberResult = replacementCoreTaxonomyV1Strategy.score(
  {
    ...mockInput,
    source: { ...mockInput.source, name: "Goblin Piker" },
    candidate: { ...mockInput.candidate, name: "Nest Robber" },
  },
  replacementCoreTaxonomyV1Strategy.defaultConfig,
);
assert.strictEqual(
  nestRobberResult.diagnostics.taxonomyLabel,
  "strict_with_type_caveat",
);
assert.strictEqual(nestRobberResult.classification, "NEAR_STRICT_UPGRADE");

// 6. A keyword-only frame change is a clear strict replacement upgrade.
const keywordReplacementResult = replacementKeywordStrengthV1Strategy.score(
  {
    ...mockInput,
    source: {
      ...mockInput.source,
      name: "First-Striker",
      manaCost: "{1}{W}",
      manaValue: 2,
      colors: ["W"],
      colorIdentity: ["W"],
      typeLine: "Creature — Human Soldier",
      power: "2",
      toughness: "2",
      keywords: ["First strike"],
      oracleText: "First strike",
    },
    candidate: {
      ...mockInput.candidate,
      name: "Double-Striker",
      manaCost: "{1}{W}",
      manaValue: 2,
      colors: ["W"],
      colorIdentity: ["W"],
      typeLine: "Creature — Human Soldier",
      power: "2",
      toughness: "2",
      keywords: ["Double strike"],
      oracleText: "Double strike",
    },
  },
  replacementKeywordStrengthV1Strategy.defaultConfig,
);
assert.strictEqual(keywordReplacementResult.classification, "STRICT_UPGRADE");
assert.ok(keywordReplacementResult.scores.replacement >= 88);
assert.strictEqual(
  keywordReplacementResult.diagnostics.clearKeywordUpgrade,
  true,
);

console.log("✓ All Strategy Foundation & Contract Tests passed successfully!");
