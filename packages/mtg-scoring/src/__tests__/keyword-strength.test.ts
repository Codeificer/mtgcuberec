import assert from "node:assert";
import {
  keywordAbilityHierarchyV1Strategy,
  replacementKeywordStrengthV1Strategy,
  type KeywordAbilitySnapshot,
  type ReplacementScoringInputV1,
} from "../index";

console.log("Running Keyword Strength Strategy Tests...");

const directUpgrades: Array<[string, string]> = [
  ["First strike", "Double strike"],
  ["Shroud", "Hexproof"],
  ["Reach", "Flying"],
  ["Fear", "Intimidate"],
  ["Intimidate", "Menace"],
  ["Ward 1", "Ward 2"],
  ["Ward 2", "Ward 3"],
  ["Ward 3", "Ward 4"],
  ["Toxic 1", "Toxic 2"],
  ["Toxic 2", "Toxic 3"],
  ["Toxic 3", "Toxic 4"],
  ["Bushido 1", "Bushido 2"],
  ["Bushido 2", "Bushido 3"],
  ["Bloodthirst 1", "Bloodthirst 2"],
  ["Bloodthirst 2", "Bloodthirst 3"],
  ["Devour 1", "Devour 2"],
  ["Devour 2", "Devour 3"],
  ["Dredge 1", "Dredge 2"],
  ["Dredge 2", "Dredge 3"],
  ["Dredge 3", "Dredge 4"],
  ["Fabricate 1", "Fabricate 2"],
  ["Fabricate 2", "Fabricate 3"],
  ["Modular 1", "Modular 2"],
  ["Modular 2", "Modular 3"],
  ["Rampage 1", "Rampage 2"],
  ["Rampage 2", "Rampage 3"],
  ["Renown 1", "Renown 2"],
  ["Renown 2", "Renown 3"],
  ["Soulshift 1", "Soulshift 2"],
  ["Soulshift 2", "Soulshift 3"],
  ["Toxic 4", "Toxic 5"],
  ["Annihilator 1", "Annihilator 2"],
  ["Annihilator 2", "Annihilator 3"],
  ["Annihilator 3", "Annihilator 4"],
  ["Absorb 1", "Absorb 2"],
  ["Absorb 2", "Absorb 3"],
];

function snapshot(ability: string): KeywordAbilitySnapshot {
  const match = ability.match(/^(.+?)\s+(\d+)$/);
  return match
    ? { keywords: [match[1]!], oracleText: ability }
    : { keywords: [ability], oracleText: ability };
}

for (const [source, candidate] of directUpgrades) {
  const result = keywordAbilityHierarchyV1Strategy.score(
    { source: snapshot(source), candidate: snapshot(candidate) },
    keywordAbilityHierarchyV1Strategy.defaultConfig
  );
  assert.strictEqual(
    result.classification,
    "UPGRADE",
    `${source} -> ${candidate} should be an upgrade`
  );
  assert.ok(result.delta > 0, `${source} -> ${candidate} should add strength`);
  assert.strictEqual(result.upgrades.length, 1);
}

const transitiveResult = keywordAbilityHierarchyV1Strategy.score(
  { source: snapshot("Fear"), candidate: snapshot("Menace") },
  keywordAbilityHierarchyV1Strategy.defaultConfig
);
assert.strictEqual(transitiveResult.classification, "UPGRADE");
assert.strictEqual(transitiveResult.upgrades[0]?.levels, 2);

const reverseResult = keywordAbilityHierarchyV1Strategy.score(
  { source: snapshot("Double strike"), candidate: snapshot("First strike") },
  keywordAbilityHierarchyV1Strategy.defaultConfig
);
assert.strictEqual(reverseResult.classification, "DOWNGRADE");
assert.ok(reverseResult.delta < 0);

const replacementInput: ReplacementScoringInputV1 = {
  source: {
    oracleId: "first-strike-card",
    name: "First-Striker",
    manaCost: "{1}{W}",
    manaValue: 2,
    colors: ["W"],
    colorIdentity: ["W"],
    typeLine: "Creature — Human Soldier",
    oracleText: "First strike",
    power: "2",
    toughness: "2",
    keywords: ["First strike"],
    dataVersion: "test-v1",
    priceUsd: null,
    priceSnapshotId: null,
  },
  candidate: {
    oracleId: "double-strike-card",
    name: "Double-Striker",
    manaCost: "{1}{W}",
    manaValue: 2,
    colors: ["W"],
    colorIdentity: ["W"],
    typeLine: "Creature — Human Soldier",
    oracleText: "Double strike",
    power: "2",
    toughness: "2",
    keywords: ["Double strike"],
    dataVersion: "test-v1",
    priceUsd: null,
    priceSnapshotId: null,
  },
  pair: {
    pairAnalysisId: "keyword-test-pair",
    sourceOracleId: "first-strike-card",
    candidateOracleId: "double-strike-card",
    dimensions: {
      functional_similarity: 95,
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
    parserVersion: "1.0",
    analysisVersion: "1.0",
    modelVersion: null,
    analyzedAt: "2026-10-07T00:00:00.000Z",
  },
  runtimeContext: null,
};

const replacementResult = replacementKeywordStrengthV1Strategy.score(
  replacementInput,
  replacementKeywordStrengthV1Strategy.defaultConfig
);
assert.strictEqual(replacementResult.classification, "STRICT_UPGRADE");
assert.ok(replacementResult.scores.replacement >= 88);

console.log("✓ All Keyword Strength Strategy Tests passed successfully!");

