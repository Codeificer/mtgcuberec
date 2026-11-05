import assert from "node:assert";
import {
  computeLegacyPowerScore,
  computeLegacyClassification,
} from "../strategies/replacement/legacy-ranking-v1/index";
import { derivePowerScore } from "@repo/mtg-domain";
import type { PairAnalysisDimensions } from "@repo/mtg-types";

console.log("Running Legacy SQL vs TS Parity Tests...");

// Test representative dimension fixtures
const fixtures: Array<{
  name: string;
  dims: PairAnalysisDimensions;
  expectedPower: number;
  expectedClass: string;
}> = [
  {
    name: "Perfect Strict Upgrade",
    dims: {
      functional_similarity: 95,
      mana_efficiency_delta: 50,
      effect_magnitude_delta: 50,
      target_flexibility_delta: 10,
      timing_quality_delta: 10,
      reliability_delta: 10,
      additional_upside: 10,
      drawbacks: 0,
      stat_quality_delta: 10,
      keyword_quality_delta: 10,
      modal_flexibility_delta: 10,
      color_relationship: "IDENTICAL",
      color_distance: 0,
      confidence: 0.98,
    },
    expectedPower: 80,
    expectedClass: "STRICT_UPGRADE",
  },
  {
    name: "Neutral Sidegrade (Equivalent)",
    dims: {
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
      confidence: 0.90,
    },
    expectedPower: 50,
    expectedClass: "SIMILAR",
  },
  {
    name: "Major Downgrade",
    dims: {
      functional_similarity: 80,
      mana_efficiency_delta: -50,
      effect_magnitude_delta: -50,
      target_flexibility_delta: -20,
      timing_quality_delta: -20,
      reliability_delta: -20,
      additional_upside: 0,
      drawbacks: 50,
      stat_quality_delta: 0,
      keyword_quality_delta: 0,
      modal_flexibility_delta: 0,
      color_relationship: "IDENTICAL",
      color_distance: 0,
      confidence: 0.95,
    },
    expectedPower: 17,
    expectedClass: "SIMILAR",
  },
];

for (const fix of fixtures) {
  const legacyPower = computeLegacyPowerScore(fix.dims);
  const domainPower = derivePowerScore(fix.dims);
  assert.strictEqual(
    legacyPower,
    domainPower,
    `Power score mismatch for ${fix.name}: legacy=${legacyPower}, domain=${domainPower}`
  );
  assert.strictEqual(
    legacyPower,
    fix.expectedPower,
    `Expected power ${fix.expectedPower} for ${fix.name}, got ${legacyPower}`
  );

  const legacyClass = computeLegacyClassification(legacyPower, fix.dims, fix.dims.confidence);
  assert.strictEqual(
    legacyClass,
    fix.expectedClass,
    `Classification mismatch for ${fix.name}: expected ${fix.expectedClass}, got ${legacyClass}`
  );
}

console.log("✓ All Legacy Parity Tests passed successfully!");
