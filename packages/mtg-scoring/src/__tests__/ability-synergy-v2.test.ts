import assert from "node:assert";
import {
  replacementAbilitySynergyV1Strategy,
  replacementAbilitySynergyV2Strategy,
  type ReplacementScoringInputV1,
} from "../index";

console.log("Running Ability Synergy Replacement v2 Tests...");

function inputForCandidate(
  name: string,
  oracleId: string,
  oracleText: string,
  keywords: string[],
  contextOracleText = "Cycling abilities you activate cost {2} less to activate."
): ReplacementScoringInputV1 {
  return {
    source: {
      oracleId: "cancel",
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
      dataVersion: "test",
      priceUsd: null,
      priceSnapshotId: null,
    },
    candidate: {
      oracleId,
      name,
      manaCost: "{1}{U}{U}",
      manaValue: 3,
      colors: ["U"],
      colorIdentity: ["U"],
      typeLine: "Instant",
      oracleText,
      power: null,
      toughness: null,
      keywords,
      dataVersion: "test",
      priceUsd: null,
      priceSnapshotId: null,
    },
    pair: {
      pairAnalysisId: `cancel-${oracleId}`,
      sourceOracleId: "cancel",
      candidateOracleId: oracleId,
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
      parserVersion: "1",
      analysisVersion: "1",
      modelVersion: null,
      analyzedAt: "2026-10-08T00:00:00.000Z",
    },
    runtimeContext: {
      keyword_density: {},
      archetype_signals: [],
      effect_family_distribution: {},
      color_distribution: {},
      mana_curve: {},
      creature_types: [],
      user_tags: [],
      keyword_synergies: [],
      ability_synergy_context_cards: [
        {
          oracle_id: "fluctuator",
          name: "Fluctuator",
          keywords: [],
          oracle_text: contextOracleText,
          data_version: "test",
        },
      ],
    },
  };
}

const dissolveInput = inputForCandidate(
  "Dissolve",
  "dissolve",
  "Counter target spell. Scry 1.",
  ["Scry"]
);
const neutralizeInput = inputForCandidate(
  "Neutralize",
  "neutralize",
  "Counter target spell. Cycling {2}",
  ["Cycling"]
);

const dissolve = replacementAbilitySynergyV2Strategy.score(
  dissolveInput,
  replacementAbilitySynergyV2Strategy.defaultConfig
);
const neutralizeV1 = replacementAbilitySynergyV1Strategy.score(
  neutralizeInput,
  replacementAbilitySynergyV1Strategy.defaultConfig
);
const neutralizeV2 = replacementAbilitySynergyV2Strategy.score(
  neutralizeInput,
  replacementAbilitySynergyV2Strategy.defaultConfig
);

assert.strictEqual(dissolve.diagnostics.abilityTextBenefitDelta, 0);
assert.strictEqual(neutralizeV2.diagnostics.abilityTextBenefitDelta, 16);
assert.strictEqual(
  neutralizeV2.scores.replacement,
  neutralizeV1.scores.replacement + 16
);
assert.ok(
  neutralizeV2.scores.replacement > dissolve.scores.replacement,
  "Fluctuator should make Neutralize score above Dissolve through Cycling support"
);

const hostileCyclingText = inputForCandidate(
  "Neutralize",
  "neutralize-hostile",
  "Counter target spell. Cycling {2}",
  ["Cycling"],
  "Cycling abilities cost {1} more to activate."
);
const hostileResult = replacementAbilitySynergyV2Strategy.score(
  hostileCyclingText,
  replacementAbilitySynergyV2Strategy.defaultConfig
);
assert.strictEqual(hostileResult.diagnostics.abilityTextBenefitDelta, 0);

console.log("✓ All Ability Synergy Replacement v2 Tests passed successfully!");
