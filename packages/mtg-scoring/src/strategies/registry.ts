import type {
  KeywordStrengthStrategy,
  KeywordStrengthStrategyDescriptor,
  KeywordSynergyStrategy,
  KeywordSynergyStrategyDescriptor,
  ModifierStrategyDescriptor,
  ReplacementModifierStrategy,
  ReplacementScoringStrategy,
  ScoringStrategyDescriptor,
} from "./types";
import { replacementLegacyRankingV1Strategy } from "./replacement/legacy-ranking-v1/index";
import { replacementVectorV1Strategy } from "./replacement/vector-v1/index";
import { replacementVectorV2Strategy } from "./replacement/vector-v2/index";
import { replacementCoreTaxonomyV1Strategy } from "./replacement/core-taxonomy-v1/index";
import { replacementKeywordStrengthV1Strategy } from "./replacement/keyword-strength-v1/index";
import { keywordAbilityHierarchyV1Strategy } from "./keyword/ability-hierarchy-v1/index";
import { keywordAbilitySynergyV1Strategy } from "./keyword/ability-synergy-v1/index";
import { replacementAbilitySynergyV1Strategy } from "./replacement/ability-synergy-v1/index";
import { replacementAbilitySynergyV2Strategy } from "./replacement/ability-synergy-v2/index";
import { replacementColorShiftV1Strategy } from "./replacement/color-shift-v1/index";
import { applyUniversalReplacementEligibility } from "./replacement/eligibility";
import { colorShiftModifierV1Strategy } from "./modifier/color-shift-v1/index";
import { abilitySynergyModifierV1Strategy } from "./modifier/synergy-v1/index";
import { abilitySynergyModifierV2Strategy } from "./modifier/synergy-v2/index";
import { hardEligibilityModifierV1Strategy } from "./modifier/hard-eligibility-v1/index";
import { manaCurveFitModifierV1Strategy } from "./modifier/mana-curve-fit-v1/index";
import { budgetEfficiencyModifierV1Strategy } from "./modifier/budget-efficiency-v1/index";
import { valueUpgradeModifierV1Strategy } from "./modifier/value-upgrade-v1/index";
import { blingUpgradeModifierV1Strategy } from "./modifier/bling-upgrade-v1/index";
import { effectCoverageModifierV1Strategy } from "./modifier/effect-coverage-v1/index";
import { colorBalanceModifierV1Strategy } from "./modifier/color-balance-v1/index";
import { rolePreservationModifierV1Strategy } from "./modifier/role-preservation-v1/index";
import { archetypeFitModifierV1Strategy } from "./modifier/archetype-fit-v1/index";
import { typalDensityModifierV1Strategy } from "./modifier/typal-density-v1/index";

const STRATEGY_REGISTRY = new Map<
  string,
  ReplacementScoringStrategy<unknown>
>();
const KEYWORD_STRATEGY_REGISTRY = new Map<
  string,
  KeywordStrengthStrategy<unknown>
>();
const KEYWORD_SYNERGY_STRATEGY_REGISTRY = new Map<
  string,
  KeywordSynergyStrategy<unknown>
>();
const MODIFIER_STRATEGY_REGISTRY = new Map<
  string,
  ReplacementModifierStrategy<unknown>
>();

export class UnknownScoringStrategyError extends Error {
  readonly code = "UNKNOWN_SCORING_STRATEGY";
  constructor(public readonly key: string) {
    super(`Unknown scoring strategy: "${key}"`);
    this.name = "UnknownScoringStrategyError";
  }
}

export class UnknownKeywordStrengthStrategyError extends Error {
  readonly code = "UNKNOWN_KEYWORD_STRENGTH_STRATEGY";
  constructor(public readonly key: string) {
    super(`Unknown keyword strength strategy: "${key}"`);
    this.name = "UnknownKeywordStrengthStrategyError";
  }
}

export class UnknownKeywordSynergyStrategyError extends Error {
  readonly code = "UNKNOWN_KEYWORD_SYNERGY_STRATEGY";
  constructor(public readonly key: string) {
    super(`Unknown keyword synergy strategy: "${key}"`);
    this.name = "UnknownKeywordSynergyStrategyError";
  }
}

export class UnknownModifierStrategyError extends Error {
  readonly code = "UNKNOWN_MODIFIER_STRATEGY";
  constructor(public readonly key: string) {
    super(`Unknown modifier strategy: "${key}"`);
    this.name = "UnknownModifierStrategyError";
  }
}

export function registerReplacementScoringStrategy(
  strategy: ReplacementScoringStrategy<unknown>,
): void {
  if (STRATEGY_REGISTRY.has(strategy.meta.key)) {
    throw new Error(
      `Duplicate scoring strategy key registered: "${strategy.meta.key}"`,
    );
  }
  STRATEGY_REGISTRY.set(strategy.meta.key, {
    ...strategy,
    score(input, config) {
      return applyUniversalReplacementEligibility(
        input,
        strategy.score(input, config),
      );
    },
  });
}

export function registerKeywordStrengthStrategy(
  strategy: KeywordStrengthStrategy<unknown>,
): void {
  if (KEYWORD_STRATEGY_REGISTRY.has(strategy.meta.key)) {
    throw new Error(
      `Duplicate keyword strength strategy key registered: "${strategy.meta.key}"`,
    );
  }
  KEYWORD_STRATEGY_REGISTRY.set(strategy.meta.key, strategy);
}

export function registerKeywordSynergyStrategy(
  strategy: KeywordSynergyStrategy<unknown>,
): void {
  if (KEYWORD_SYNERGY_STRATEGY_REGISTRY.has(strategy.meta.key)) {
    throw new Error(
      `Duplicate keyword synergy strategy key registered: "${strategy.meta.key}"`,
    );
  }
  KEYWORD_SYNERGY_STRATEGY_REGISTRY.set(strategy.meta.key, strategy);
}

export function registerReplacementModifierStrategy(
  strategy: ReplacementModifierStrategy<unknown>,
): void {
  if (MODIFIER_STRATEGY_REGISTRY.has(strategy.meta.key)) {
    throw new Error(
      `Duplicate modifier strategy key registered: "${strategy.meta.key}"`,
    );
  }
  MODIFIER_STRATEGY_REGISTRY.set(strategy.meta.key, strategy);
}

// Register default strategies at module initialization
registerReplacementScoringStrategy(
  replacementLegacyRankingV1Strategy as ReplacementScoringStrategy<unknown>,
);
registerReplacementScoringStrategy(
  replacementVectorV1Strategy as ReplacementScoringStrategy<unknown>,
);
registerReplacementScoringStrategy(
  replacementVectorV2Strategy as ReplacementScoringStrategy<unknown>,
);
registerReplacementScoringStrategy(
  replacementCoreTaxonomyV1Strategy as ReplacementScoringStrategy<unknown>,
);
registerReplacementScoringStrategy(
  replacementKeywordStrengthV1Strategy as ReplacementScoringStrategy<unknown>,
);
registerReplacementScoringStrategy(
  replacementAbilitySynergyV1Strategy as ReplacementScoringStrategy<unknown>,
);
registerReplacementScoringStrategy(
  replacementAbilitySynergyV2Strategy as ReplacementScoringStrategy<unknown>,
);
registerReplacementScoringStrategy(
  replacementColorShiftV1Strategy as ReplacementScoringStrategy<unknown>,
);
registerKeywordStrengthStrategy(
  keywordAbilityHierarchyV1Strategy as KeywordStrengthStrategy<unknown>,
);
registerKeywordSynergyStrategy(
  keywordAbilitySynergyV1Strategy as KeywordSynergyStrategy<unknown>,
);
registerReplacementModifierStrategy(
  hardEligibilityModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  colorShiftModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  abilitySynergyModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  abilitySynergyModifierV2Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  manaCurveFitModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  budgetEfficiencyModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  valueUpgradeModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  blingUpgradeModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  effectCoverageModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  colorBalanceModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  rolePreservationModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  archetypeFitModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);
registerReplacementModifierStrategy(
  typalDensityModifierV1Strategy as ReplacementModifierStrategy<unknown>,
);

export function listReplacementScoringStrategies(): ScoringStrategyDescriptor[] {
  return Array.from(STRATEGY_REGISTRY.values()).map((strat) => ({
    key: strat.meta.key,
    family: strat.meta.family,
    version: strat.meta.version,
    label: strat.meta.label,
    description: strat.meta.description,
    strategyType: strat.meta.strategyType,
    inputContractVersion: strat.meta.inputContractVersion,
    outputContractVersion: strat.meta.outputContractVersion,
    defaultConfig: strat.defaultConfig,
    runtimeContextKeys: strat.meta.runtimeContextKeys,
    deprecated: strat.meta.deprecated ?? false,
  }));
}

export function getReplacementScoringStrategy(
  key: string,
): ReplacementScoringStrategy<unknown> | undefined {
  return STRATEGY_REGISTRY.get(key);
}

export function requireReplacementScoringStrategy(
  key: string,
): ReplacementScoringStrategy<unknown> {
  const strategy = STRATEGY_REGISTRY.get(key);
  if (!strategy) {
    throw new UnknownScoringStrategyError(key);
  }
  return strategy;
}

export function listKeywordStrengthStrategies(): KeywordStrengthStrategyDescriptor[] {
  return Array.from(KEYWORD_STRATEGY_REGISTRY.values()).map((strategy) => ({
    key: strategy.meta.key,
    family: strategy.meta.family,
    version: strategy.meta.version,
    label: strategy.meta.label,
    description: strategy.meta.description,
    strategyType: strategy.meta.strategyType,
    inputContractVersion: strategy.meta.inputContractVersion,
    outputContractVersion: strategy.meta.outputContractVersion,
    defaultConfig: strategy.defaultConfig,
    deprecated: strategy.meta.deprecated ?? false,
  }));
}

export function getKeywordStrengthStrategy(
  key: string,
): KeywordStrengthStrategy<unknown> | undefined {
  return KEYWORD_STRATEGY_REGISTRY.get(key);
}

export function requireKeywordStrengthStrategy(
  key: string,
): KeywordStrengthStrategy<unknown> {
  const strategy = KEYWORD_STRATEGY_REGISTRY.get(key);
  if (!strategy) {
    throw new UnknownKeywordStrengthStrategyError(key);
  }
  return strategy;
}

export function listKeywordSynergyStrategies(): KeywordSynergyStrategyDescriptor[] {
  return Array.from(KEYWORD_SYNERGY_STRATEGY_REGISTRY.values()).map(
    (strategy) => ({
      key: strategy.meta.key,
      family: strategy.meta.family,
      version: strategy.meta.version,
      label: strategy.meta.label,
      description: strategy.meta.description,
      strategyType: strategy.meta.strategyType,
      inputContractVersion: strategy.meta.inputContractVersion,
      outputContractVersion: strategy.meta.outputContractVersion,
      defaultConfig: strategy.defaultConfig,
      deprecated: strategy.meta.deprecated ?? false,
    }),
  );
}

export function requireKeywordSynergyStrategy(
  key: string,
): KeywordSynergyStrategy<unknown> {
  const strategy = KEYWORD_SYNERGY_STRATEGY_REGISTRY.get(key);
  if (!strategy) {
    throw new UnknownKeywordSynergyStrategyError(key);
  }
  return strategy;
}

export function listReplacementModifierStrategies(): ModifierStrategyDescriptor[] {
  return Array.from(MODIFIER_STRATEGY_REGISTRY.values()).map((strategy) => ({
    key: strategy.meta.key,
    family: strategy.meta.family,
    version: strategy.meta.version,
    label: strategy.meta.label,
    description: strategy.meta.description,
    strategyType: strategy.meta.strategyType,
    inputContractVersion: strategy.meta.inputContractVersion,
    outputContractVersion: strategy.meta.outputContractVersion,
    defaultConfig: strategy.defaultConfig,
    runtimeContextKeys: strategy.meta.runtimeContextKeys,
    deprecated: strategy.meta.deprecated ?? false,
  }));
}

export function getReplacementModifierStrategy(
  key: string,
): ReplacementModifierStrategy<unknown> | undefined {
  return MODIFIER_STRATEGY_REGISTRY.get(key);
}

export function requireReplacementModifierStrategy(
  key: string,
): ReplacementModifierStrategy<unknown> {
  const strategy = MODIFIER_STRATEGY_REGISTRY.get(key);
  if (!strategy) throw new UnknownModifierStrategyError(key);
  return strategy;
}
