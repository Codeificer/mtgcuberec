import assert from "node:assert";
import {
  replacementColorShiftV1Strategy,
  type ReplacementScoringInputV1,
} from "../index";

console.log("Running Intentional Color Shift v1 Tests...");

const grizzlyBears: ReplacementScoringInputV1["source"] = {
  oracleId: "grizzly-bears",
  name: "Grizzly Bears",
  manaCost: "{1}{G}",
  manaValue: 2,
  colors: ["G"],
  colorIdentity: ["G"],
  typeLine: "Creature — Bear",
  oracleText: "",
  power: "2",
  toughness: "2",
  keywords: [],
  dataVersion: "test",
  priceUsd: null,
  priceSnapshotId: null,
};

function inputForCandidate(
  name: string,
  oracleId: string,
  manaCost: string,
  colors: string[],
  colorIdentity: string[]
): ReplacementScoringInputV1 {
  return {
    source: grizzlyBears,
    candidate: {
      ...grizzlyBears,
      oracleId,
      name,
      manaCost,
      colors,
      colorIdentity,
      typeLine: "Creature — Zombie",
    },
    pair: {
      pairAnalysisId: `${grizzlyBears.oracleId}-${oracleId}`,
      sourceOracleId: grizzlyBears.oracleId,
      candidateOracleId: oracleId,
      dimensions: {
        functional_similarity: 100,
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
        color_relationship: "COLOR_SHIFT",
        color_distance: 1,
        confidence: 1,
      },
      parserVersion: "test",
      analysisVersion: "test",
      modelVersion: null,
      analyzedAt: "2026-10-08T00:00:00.000Z",
    },
    runtimeContext: null,
  };
}

const blackConfig = replacementColorShiftV1Strategy.configSchema.parse({
  targetColors: ["B"],
  matchPolicy: "WITHIN_SELECTED",
  requireMatch: true,
  matchBonus: 24,
  mismatchPenalty: 24,
});

const walkingCorpse = replacementColorShiftV1Strategy.score(
  inputForCandidate("Walking Corpse", "walking-corpse", "{1}{B}", ["B"], ["B"]),
  blackConfig
);
const greenBear = replacementColorShiftV1Strategy.score(
  inputForCandidate("Runeclaw Bear", "runeclaw-bear", "{1}{G}", ["G"], ["G"]),
  blackConfig
);

assert.strictEqual(walkingCorpse.eligible, true);
assert.strictEqual(walkingCorpse.diagnostics.targetColorMatches, true);
assert.strictEqual(walkingCorpse.diagnostics.targetColorFitScore, 100);
assert.strictEqual(walkingCorpse.diagnostics.targetColorAdjustment, 24);
assert.strictEqual(greenBear.eligible, false);
assert.ok(greenBear.exclusionCodes.includes("TARGET_COLOR_MISMATCH"));
assert.ok(walkingCorpse.scores.replacement > greenBear.scores.replacement);

const blueBlackCandidate = replacementColorShiftV1Strategy.score(
  inputForCandidate("Dimir Bear", "dimir-bear", "{U}{B}", ["U", "B"], ["U", "B"]),
  { ...blackConfig, matchPolicy: "ANY_SELECTED", requireMatch: false }
);
assert.strictEqual(blueBlackCandidate.eligible, true);
assert.strictEqual(blueBlackCandidate.diagnostics.targetColorMatches, true);
assert.ok(
  (blueBlackCandidate.diagnostics.targetColorFitScore as number) < 100,
  "An off-target second color should receive only a partial match score"
);

console.log("✓ All Intentional Color Shift v1 Tests passed successfully!");
