/**
 * Video Strategies Barrel
 *
 * Imports all strategy modules and registers them in the VideoStrategy registry.
 * Import this module once at application startup to enable all strategies.
 *
 * Adding a new strategy:
 *   1. Create its directory under video-strategies/
 *   2. Implement the VideoStrategy interface
 *   3. Export it from its own index.ts
 *   4. Add a registerVideoStrategy() call below
 *
 * No other file should need to change.
 */

import { registerVideoStrategy } from "./base/registry";

// ─── Strategy Imports ─────────────────────────────────────────────────────────

import { upgradeThisCardStrategy } from "./upgrade-this-card/strategy";
import { threeCardsOneCutStrategy } from "./three-cards-one-cut/strategy";
import { sameEffectDifferentColorStrategy } from "./same-effect-different-color/strategy";
import { budgetUpgradesStrategy } from "./budget-upgrades/strategy";
import { topFiveStrategy } from "./top-five/strategy";
import { hiddenGemStrategy } from "./hidden-gem/strategy";
import { overplayedUnderplayedStrategy } from "./overplayed-underplayed/strategy";

// ─── Registration ─────────────────────────────────────────────────────────────
//
// Each strategy registers itself under its stable id.
// Failures in one strategy registration do NOT affect others.

const STRATEGIES = [
  upgradeThisCardStrategy,
  threeCardsOneCutStrategy,
  sameEffectDifferentColorStrategy,
  budgetUpgradesStrategy,
  topFiveStrategy,
  hiddenGemStrategy,
  overplayedUnderplayedStrategy,
] as const;

for (const strategy of STRATEGIES) {
  try {
    registerVideoStrategy(strategy);
  } catch (err) {
    // Already registered — safe to ignore (e.g. hot-reload or duplicate import)
    if (!(err instanceof Error && err.message.includes("already registered"))) {
      throw err;
    }
  }
}

// ─── Re-exports ───────────────────────────────────────────────────────────────
//
// Re-export base types so consumers can import from one place.

export * from "./base/index";

// Strategy instances (for direct use without going through the registry)
export { upgradeThisCardStrategy } from "./upgrade-this-card/strategy";
export { threeCardsOneCutStrategy } from "./three-cards-one-cut/strategy";
export { sameEffectDifferentColorStrategy } from "./same-effect-different-color/strategy";
export { budgetUpgradesStrategy } from "./budget-upgrades/strategy";
export { topFiveStrategy } from "./top-five/strategy";
export { hiddenGemStrategy } from "./hidden-gem/strategy";
export { overplayedUnderplayedStrategy } from "./overplayed-underplayed/strategy";

// Config/data type re-exports
export type { UpgradeThisCardData, UpgradeThisCardConfig } from "./upgrade-this-card/strategy";
export type { ThreeCardsOneCutData, ThreeCardsOneCutConfig } from "./three-cards-one-cut/strategy";
export type { SameEffectDifferentColorData, SameEffectDifferentColorConfig } from "./same-effect-different-color/strategy";
export type { BudgetUpgradesData, BudgetUpgradesConfig, BudgetTier } from "./budget-upgrades/strategy";
export type { TopFiveData, TopFiveConfig, TopFiveFilter } from "./top-five/strategy";
export type { HiddenGemData, HiddenGemConfig } from "./hidden-gem/strategy";
export type { OverplayedUnderplayedData, OverplayedUnderplayedConfig } from "./overplayed-underplayed/strategy";
