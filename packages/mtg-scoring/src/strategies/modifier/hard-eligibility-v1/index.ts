import { z } from "zod";
import type {
  ModifierStrategyMeta,
  ReplacementModifierStrategy,
  ReplacementScoringInputV1,
  ReplacementScoringOutputV1,
} from "../../types";
import {
  HARD_ELIGIBILITY_RULES_V1,
  type HardEligibilityRule,
} from "./hard-eligibility-rules";

const hardEligibilityRuleSchema = z.object({
  rule_name: z.string().min(1),
  scope: z.enum(["universal", "format", "deck", "commander", "platform"]),
  rule_type: z.enum(["hard", "dedup"]),
  data_source: z.enum(["scryfall", "derived", "collection"]),
  field: z.string().min(1),
  operator: z.string().min(1),
  value: z.string(),
  enabled_by_default: z.boolean(),
  rejection_code: z.string().min(1),
  description: z.string().min(1),
});

export const hardEligibilityModifierV1ConfigSchema = z.object({
  rules: z
    .array(hardEligibilityRuleSchema)
    .default(HARD_ELIGIBILITY_RULES_V1.map((rule) => ({ ...rule }))),
  disabledRuleNames: z.array(z.string()).default([]),
  enabledRuleNames: z.array(z.string()).default([]),
  format: z.string().trim().min(1).optional(),
  formatCopyLimit: z.number().int().min(1).default(4),
  deckOracleIds: z.array(z.string()).default([]),
  commanderColorIdentity: z.array(z.string()).default([]),
  commanderSingleton: z.boolean().default(false),
  candidateAsCommander: z.boolean().default(false),
  activeCompanion: z.string().optional(),
  companionViolationOracleIds: z.array(z.string()).default([]),
  targetDate: z.string().optional(),
  targetPlatform: z.string().optional(),
  excludedOracleIds: z.array(z.string()).default([]),
  collectionOnly: z.boolean().default(false),
  ownedOracleIds: z.array(z.string()).default([]),
  maxPrice: z.number().nonnegative().optional(),
  allowedSets: z.array(z.string()).default([]),
  excludedSets: z.array(z.string()).default([]),
  allowedColorIdentity: z.array(z.string()).default([]),
  strictManaFeasibility: z.boolean().default(false),
  availableMana: z.array(z.string()).default([]),
  maxManaValue: z.number().nonnegative().optional(),
  allowedCardTypes: z.array(z.string()).default([]),
  excludedCardTypes: z.array(z.string()).default([]),
  customBannedOracleIds: z.array(z.string()).default([]),
  protectedOracleIds: z.array(z.string()).default([]),
  destinationZone: z.string().optional(),
  invalidDestinationZoneOracleIds: z.array(z.string()).default([]),
});

export type HardEligibilityModifierV1Config = z.output<
  typeof hardEligibilityModifierV1ConfigSchema
>;

export const hardEligibilityModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-hard-eligibility-v1",
  family: "modifier-hard-eligibility",
  version: "v1",
  label: "Hard Eligibility Rules v1",
  description:
    "Applies the versioned hard-eligibility rule dataset after base replacement scoring and records every rejection code.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-08T00:00:00.000Z",
  updatedAt: "2026-10-08T00:00:00.000Z",
};

export const hardEligibilityModifierV1DefaultConfig: Readonly<HardEligibilityModifierV1Config> =
  Object.freeze(hardEligibilityModifierV1ConfigSchema.parse({}));

function normalizedSet(values: readonly string[]): Set<string> {
  return new Set(values.map((value) => value.trim().toLowerCase()).filter(Boolean));
}

function inferredLayout(input: Readonly<ReplacementScoringInputV1>): string {
  const explicit = input.candidate.layout?.trim().toLowerCase();
  if (explicit) return explicit;
  if (/\btoken\b/i.test(input.candidate.typeLine)) return "token";
  if (/\bemblem\b/i.test(input.candidate.typeLine)) return "emblem";
  return "normal";
}

function isCommanderEligible(input: Readonly<ReplacementScoringInputV1>): boolean {
  return (
    /\blegendary\b.*\bcreature\b/i.test(input.candidate.typeLine) ||
    /can be your commander/i.test(input.candidate.oracleText) ||
    input.candidate.keywords.some((keyword) =>
      ["partner", "friends forever", "choose a background"].includes(
        keyword.toLowerCase()
      )
    )
  );
}

function countCard(ids: readonly string[], oracleId: string): number {
  return ids.filter((id) => id === oracleId).length;
}

function ruleFails(
  rule: HardEligibilityRule,
  input: Readonly<ReplacementScoringInputV1>,
  config: HardEligibilityModifierV1Config
): boolean {
  const candidate = input.candidate;
  const candidateId = candidate.oracleId;
  const layout = inferredLayout(input);
  const format = config.format?.toLowerCase();
  const legality = format ? candidate.legalities?.[format]?.toLowerCase() : undefined;
  const deckCount = countCard(config.deckOracleIds, candidateId);

  switch (rule.rule_name) {
    case "Exclude tokens":
      return ["token", "emblem"].includes(layout);
    case "Require playable card":
      return ["token", "emblem", "art_series"].includes(layout);
    case "Format legality":
      return Boolean(
        format && !["legal", "restricted"].includes(legality ?? "")
      );
    case "Exclude banned cards":
      return legality === "banned";
    case "Restricted copy limit":
      return legality === "restricted" && deckCount >= 1;
    case "Deck copy limit":
      return (
        config.deckOracleIds.length > 0 &&
        !/a deck can have any number of cards named/i.test(candidate.oracleText) &&
        deckCount >= config.formatCopyLimit
      );
    case "Commander color identity": {
      if (config.commanderColorIdentity.length === 0) return false;
      const allowed = normalizedSet(config.commanderColorIdentity);
      return candidate.colorIdentity.some((color) => !allowed.has(color.toLowerCase()));
    }
    case "Commander singleton":
      return config.commanderSingleton && deckCount >= 1;
    case "Commander eligibility":
      return config.candidateAsCommander && !isCommanderEligible(input);
    case "Companion restriction":
      return Boolean(
        config.activeCompanion &&
          config.companionViolationOracleIds.includes(candidateId)
      );
    case "Exclude same card":
      return candidateId === input.source.oracleId;
    case "Deduplicate printings":
      return false; // Candidate snapshots are already Oracle-card-level records.
    case "Released by target date":
      return Boolean(
        config.targetDate &&
          (!candidate.releasedAt || candidate.releasedAt > config.targetDate)
      );
    case "Platform availability":
      return Boolean(
        config.targetPlatform &&
          (!candidate.games ||
            !normalizedSet(candidate.games).has(config.targetPlatform.toLowerCase()))
      );
    case "Pauper legality":
      return Boolean(
        format === "pauper" &&
          candidate.legalities?.pauper?.toLowerCase() !== "legal"
      );
    case "User excluded card":
      return config.excludedOracleIds.includes(candidateId);
    case "Collection only":
      return config.collectionOnly && !config.ownedOracleIds.includes(candidateId);
    case "Budget maximum":
      return Boolean(
        config.maxPrice !== undefined &&
          (candidate.priceUsd === null || candidate.priceUsd > config.maxPrice)
      );
    case "Allowed sets": {
      if (config.allowedSets.length === 0) return false;
      if (!candidate.printingSetCodes?.length) return true;
      const allowed = normalizedSet(config.allowedSets);
      return !candidate.printingSetCodes.some((set) => allowed.has(set.toLowerCase()));
    }
    case "Excluded sets": {
      if (config.excludedSets.length === 0) return false;
      if (!candidate.printingSetCodes?.length) return true;
      const excluded = normalizedSet(config.excludedSets);
      return candidate.printingSetCodes.every((set) => excluded.has(set.toLowerCase()));
    }
    case "Allowed colors": {
      if (config.allowedColorIdentity.length === 0) return false;
      const allowed = normalizedSet(config.allowedColorIdentity);
      return candidate.colorIdentity.some((color) => !allowed.has(color.toLowerCase()));
    }
    case "Mana feasibility": {
      if (!config.strictManaFeasibility) return false;
      const available = normalizedSet(config.availableMana);
      const coloredPips = (candidate.manaCost?.match(/\{[WUBRG]\}/gi) ?? []).map(
        (pip) => pip.slice(1, -1).toLowerCase()
      );
      return coloredPips.some((color) => !available.has(color));
    }
    case "Maximum mana value":
      return config.maxManaValue !== undefined && candidate.manaValue > config.maxManaValue;
    case "Allowed card types":
      return (
        config.allowedCardTypes.length > 0 &&
        !config.allowedCardTypes.some((type) =>
          candidate.typeLine.toLowerCase().includes(type.toLowerCase())
        )
      );
    case "Excluded card types":
      return config.excludedCardTypes.some((type) =>
        candidate.typeLine.toLowerCase().includes(type.toLowerCase())
      );
    case "Custom ban list":
      return config.customBannedOracleIds.includes(candidateId);
    case "Protected source slot":
      return config.protectedOracleIds.includes(input.source.oracleId);
    case "Destination zone legality":
      return (
        config.invalidDestinationZoneOracleIds.includes(candidateId) ||
        (config.destinationZone?.toLowerCase() === "commander" &&
          !isCommanderEligible(input))
      );
    default:
      return false;
  }
}

export const hardEligibilityModifierV1Strategy: ReplacementModifierStrategy<
  HardEligibilityModifierV1Config,
  z.input<typeof hardEligibilityModifierV1ConfigSchema>
> = {
  meta: hardEligibilityModifierV1Meta,
  configSchema: hardEligibilityModifierV1ConfigSchema,
  defaultConfig: hardEligibilityModifierV1DefaultConfig,
  apply(input, current, config): ReplacementScoringOutputV1 {
    const validated = hardEligibilityModifierV1ConfigSchema.parse(config);
    const disabled = new Set(validated.disabledRuleNames);
    const explicitlyEnabled = new Set(validated.enabledRuleNames);
    const activeRules = validated.rules.filter(
      (rule) =>
        !disabled.has(rule.rule_name) &&
        (rule.enabled_by_default || explicitlyEnabled.has(rule.rule_name))
    );
    const failedRules = activeRules.filter((rule) =>
      ruleFails(rule, input, validated)
    );
    const explanations = failedRules.map(
      (rule) => `${rule.rejection_code}: ${rule.description}`
    );

    return {
      ...current,
      eligible: current.eligible && failedRules.length === 0,
      exclusionCodes: Array.from(
        new Set([
          ...current.exclusionCodes,
          ...failedRules.map((rule) => rule.rejection_code),
        ])
      ),
      reason: {
        ...current.reason,
        dimensions: {
          ...current.reason.dimensions,
          hard_eligibility:
            failedRules.length === 0
              ? `${activeRules.length} active hard rules passed.`
              : explanations.join(" "),
        },
        tradeoffs: [...current.reason.tradeoffs, ...explanations],
      },
      components: [
        ...current.components,
        {
          key: "modifier-hard-eligibility",
          version: "1.0",
          rawValue: failedRules.length === 0,
          contribution: 0,
          explanation:
            failedRules.length === 0
              ? `${activeRules.length} active hard rules passed.`
              : explanations.join(" "),
        },
      ],
      diagnostics: {
        ...current.diagnostics,
        hardEligibilityModifier: {
          datasetVersion: "v1",
          totalRules: validated.rules.length,
          activeRuleCount: activeRules.length,
          failedRules: failedRules.map((rule) => ({
            ruleName: rule.rule_name,
            rejectionCode: rule.rejection_code,
            description: rule.description,
          })),
        },
      },
    };
  },
};
