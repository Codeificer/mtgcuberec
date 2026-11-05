import type {
  PairAnalysisDimensions,
  ReplacementReason,
  RuntimeCubeContext,
} from "@repo/mtg-types";
import { z } from "zod";

export type RuntimeContextKey = keyof RuntimeCubeContext;

export type ScoringStrategyMeta = {
  key: string; // replacement-vector-v1
  family: string; // replacement-vector
  version: string; // v1
  label: string;
  description: string;
  strategyType: "replacement-scoring";
  inputContractVersion: "replacement-scoring-input-v1";
  outputContractVersion: "replacement-scoring-output-v1";
  createdAt: string;
  updatedAt: string;
  deprecated?: boolean;
  runtimeContextKeys?: readonly RuntimeContextKey[];
};

export type ScoringCardSnapshot = {
  oracleId: string;
  name: string;
  manaCost: string | null;
  manaValue: number;
  colors: readonly string[];
  colorIdentity: readonly string[];
  typeLine: string;
  oracleText: string;
  power: string | null;
  toughness: string | null;
  keywords: readonly string[];
  dataVersion: string;
  priceUsd: number | null;
  priceSnapshotId: string | null;
  /** Optional Scryfall fields used by hard-eligibility modifiers. */
  layout?: string | null;
  legalities?: Readonly<Record<string, string>>;
  releasedAt?: string | null;
  games?: readonly string[];
  printingSetCodes?: readonly string[];
};

export type DirectionalPairSnapshot = {
  pairAnalysisId: string;
  sourceOracleId: string;
  candidateOracleId: string;
  dimensions: PairAnalysisDimensions;
  parserVersion: string;
  analysisVersion: string;
  modelVersion: string | null;
  analyzedAt: string;
};

export type ReplacementScoringInputV1 = {
  source: Readonly<ScoringCardSnapshot>;
  candidate: Readonly<ScoringCardSnapshot>;
  pair: Readonly<DirectionalPairSnapshot>;
  runtimeContext: Readonly<RuntimeCubeContext> | null;
};

export type ScoringComponentOutput = {
  key: string;
  version: string;
  rawValue: number | string | boolean | null;
  contribution: number;
  explanation: string;
};

export type ReplacementScoringOutputV1 = {
  eligible: boolean;
  exclusionCodes: string[];
  scores: {
    replacement: number;
    sameColor: number;
    crossColor: number;
    power: number;
    budget: number | null;
    theme: number | null;
  };
  classification:
    | "STRICT_UPGRADE"
    | "NEAR_STRICT_UPGRADE"
    | "ROLE_UPGRADE"
    | "SIMILAR"
    | "UNSURE";
  confidence: number;
  reason: ReplacementReason;
  components: ScoringComponentOutput[];
  diagnostics: Record<string, unknown>;
};

export interface ReplacementScoringStrategy<
  TConfig = unknown,
  TInput = unknown,
> {
  readonly meta: ScoringStrategyMeta;
  readonly configSchema: z.ZodType<TConfig, z.ZodTypeDef, TInput>;
  readonly defaultConfig: Readonly<TConfig>;
  score(
    input: Readonly<ReplacementScoringInputV1>,
    config: Readonly<TConfig>,
  ): ReplacementScoringOutputV1;
}

export type ModifierStrategyMeta = {
  key: string;
  family: string;
  version: string;
  label: string;
  description: string;
  strategyType: "replacement-modifier";
  inputContractVersion: "replacement-scoring-input-v1";
  outputContractVersion: "replacement-scoring-output-v1";
  createdAt: string;
  updatedAt: string;
  runtimeContextKeys?: ScoringStrategyMeta["runtimeContextKeys"];
  deprecated?: boolean;
};

export interface ReplacementModifierStrategy<
  TConfig = unknown,
  TInput = unknown,
> {
  readonly meta: ModifierStrategyMeta;
  readonly configSchema: z.ZodType<TConfig, z.ZodTypeDef, TInput>;
  readonly defaultConfig: Readonly<TConfig>;
  apply(
    input: Readonly<ReplacementScoringInputV1>,
    current: Readonly<ReplacementScoringOutputV1>,
    config: Readonly<TConfig>,
  ): ReplacementScoringOutputV1;
}

export type ModifierStrategyDescriptor = {
  key: string;
  family: string;
  version: string;
  label: string;
  description: string;
  strategyType: "replacement-modifier";
  inputContractVersion: "replacement-scoring-input-v1";
  outputContractVersion: "replacement-scoring-output-v1";
  defaultConfig: unknown;
  runtimeContextKeys?: ScoringStrategyMeta["runtimeContextKeys"];
  deprecated?: boolean;
};

export type ReplacementModifierSelection = {
  strategyKey: string;
  config: unknown;
};

export type ScoringStrategyDescriptor = {
  key: string;
  family: string;
  version: string;
  label: string;
  description: string;
  strategyType: "replacement-scoring";
  inputContractVersion: "replacement-scoring-input-v1";
  outputContractVersion: "replacement-scoring-output-v1";
  defaultConfig: unknown;
  runtimeContextKeys?: readonly RuntimeContextKey[];
  configSchema?: unknown;
  deprecated?: boolean;
};

export type KeywordStrengthStrategyMeta = {
  key: string;
  family: string;
  version: string;
  label: string;
  description: string;
  strategyType: "keyword-strength";
  inputContractVersion: "keyword-strength-input-v1";
  outputContractVersion: "keyword-strength-output-v1";
  createdAt: string;
  updatedAt: string;
  deprecated?: boolean;
};

export type KeywordAbilitySnapshot = {
  keywords: readonly string[];
  oracleText: string;
};

export type KeywordStrengthInputV1 = {
  source: Readonly<KeywordAbilitySnapshot>;
  candidate: Readonly<KeywordAbilitySnapshot>;
};

export type KeywordAbilityComparison = {
  source: string | null;
  candidate: string | null;
  relation: "PRESERVED" | "UPGRADE" | "DOWNGRADE" | "LOST" | "ADDED";
  levels: number;
  contribution: number;
  explanation: string;
};

export type KeywordStrengthOutputV1 = {
  score: number;
  delta: number;
  classification: "UPGRADE" | "DOWNGRADE" | "MIXED" | "EQUIVALENT";
  comparisons: KeywordAbilityComparison[];
  upgrades: KeywordAbilityComparison[];
  downgrades: KeywordAbilityComparison[];
  preserved: string[];
  added: string[];
  lost: string[];
  diagnostics: Record<string, unknown>;
};

export interface KeywordStrengthStrategy<TConfig = unknown, TInput = unknown> {
  readonly meta: KeywordStrengthStrategyMeta;
  readonly configSchema: z.ZodType<TConfig, z.ZodTypeDef, TInput>;
  readonly defaultConfig: Readonly<TConfig>;
  score(
    input: Readonly<KeywordStrengthInputV1>,
    config: Readonly<TConfig>,
  ): KeywordStrengthOutputV1;
}

export type KeywordStrengthStrategyDescriptor = {
  key: string;
  family: string;
  version: string;
  label: string;
  description: string;
  strategyType: "keyword-strength";
  inputContractVersion: "keyword-strength-input-v1";
  outputContractVersion: "keyword-strength-output-v1";
  defaultConfig: unknown;
  deprecated?: boolean;
};

export type KeywordSynergyDefinition = {
  id: string;
  ability_one: string;
  ability_two: string;
  description: string;
  weight: number;
};

export type KeywordSynergyInputV1 = {
  sourceAbilities: readonly string[];
  candidateAbilities: readonly string[];
  synergies: readonly KeywordSynergyDefinition[];
};

export type KeywordSynergyMatch = KeywordSynergyDefinition & {
  relation: "PRESERVED" | "ADDED" | "LOST";
  sharedAnchor: string | null;
  contribution: number;
};

export type KeywordSynergyOutputV1 = {
  score: number;
  delta: number;
  sourceMatches: KeywordSynergyDefinition[];
  candidateMatches: KeywordSynergyDefinition[];
  matches: KeywordSynergyMatch[];
  diagnostics: Record<string, unknown>;
};

export type KeywordSynergyStrategyMeta = {
  key: string;
  family: string;
  version: string;
  label: string;
  description: string;
  strategyType: "keyword-synergy";
  inputContractVersion: "keyword-synergy-input-v1";
  outputContractVersion: "keyword-synergy-output-v1";
  createdAt: string;
  updatedAt: string;
  deprecated?: boolean;
};

export interface KeywordSynergyStrategy<TConfig = unknown, TInput = unknown> {
  readonly meta: KeywordSynergyStrategyMeta;
  readonly configSchema: z.ZodType<TConfig, z.ZodTypeDef, TInput>;
  readonly defaultConfig: Readonly<TConfig>;
  score(
    input: Readonly<KeywordSynergyInputV1>,
    config: Readonly<TConfig>,
  ): KeywordSynergyOutputV1;
}

export type KeywordSynergyStrategyDescriptor = {
  key: string;
  family: string;
  version: string;
  label: string;
  description: string;
  strategyType: "keyword-synergy";
  inputContractVersion: "keyword-synergy-input-v1";
  outputContractVersion: "keyword-synergy-output-v1";
  defaultConfig: unknown;
  deprecated?: boolean;
};
