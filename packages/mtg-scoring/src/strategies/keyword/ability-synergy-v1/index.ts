import { z } from "zod";
import type {
  KeywordSynergyDefinition,
  KeywordSynergyInputV1,
  KeywordSynergyMatch,
  KeywordSynergyOutputV1,
  KeywordSynergyStrategy,
  KeywordSynergyStrategyMeta,
} from "../../types";

export const keywordAbilitySynergyV1ConfigSchema = z.object({
  preservedSynergyBonus: z.number().min(0).max(25).default(3),
  addedSynergyBonus: z.number().min(0).max(25).default(8),
  lostSynergyPenalty: z.number().min(0).max(25).default(8),
  maximumAdjustment: z.number().min(0).max(50).default(24),
});

export type KeywordAbilitySynergyV1Config = z.output<
  typeof keywordAbilitySynergyV1ConfigSchema
>;

export const keywordAbilitySynergyV1Meta: KeywordSynergyStrategyMeta = {
  key: "keyword-ability-synergy-v1",
  family: "keyword-ability-synergy",
  version: "v1",
  label: "Keyword Ability Synergy v1",
  description:
    "Scores preservation, addition, and loss of database-defined ability synergies anchored to abilities shared by the source and candidate.",
  strategyType: "keyword-synergy",
  inputContractVersion: "keyword-synergy-input-v1",
  outputContractVersion: "keyword-synergy-output-v1",
  createdAt: "2026-10-07T00:00:00.000Z",
  updatedAt: "2026-10-07T00:00:00.000Z",
  deprecated: false,
};

export const keywordAbilitySynergyV1DefaultConfig: Readonly<KeywordAbilitySynergyV1Config> =
  Object.freeze(keywordAbilitySynergyV1ConfigSchema.parse({}));

export function normalizeAbilityName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizedAbilitySet(values: readonly string[]): Set<string> {
  return new Set(values.map(normalizeAbilityName).filter(Boolean));
}

function canonicalPairKey(synergy: KeywordSynergyDefinition): string {
  return [
    normalizeAbilityName(synergy.ability_one),
    normalizeAbilityName(synergy.ability_two),
  ]
    .sort()
    .join("::");
}

function cardHasSynergy(
  abilities: ReadonlySet<string>,
  synergy: KeywordSynergyDefinition
): boolean {
  return (
    abilities.has(normalizeAbilityName(synergy.ability_one)) &&
    abilities.has(normalizeAbilityName(synergy.ability_two))
  );
}

export const keywordAbilitySynergyV1Strategy: KeywordSynergyStrategy<
  KeywordAbilitySynergyV1Config,
  z.input<typeof keywordAbilitySynergyV1ConfigSchema>
> = {
  meta: keywordAbilitySynergyV1Meta,
  configSchema: keywordAbilitySynergyV1ConfigSchema,
  defaultConfig: keywordAbilitySynergyV1DefaultConfig,
  score(input: Readonly<KeywordSynergyInputV1>, config): KeywordSynergyOutputV1 {
    const validatedConfig = keywordAbilitySynergyV1ConfigSchema.parse(config);
    const sourceAbilities = normalizedAbilitySet(input.sourceAbilities);
    const candidateAbilities = normalizedAbilitySet(input.candidateAbilities);
    const sharedAbilities = new Set(
      [...sourceAbilities].filter((ability) => candidateAbilities.has(ability))
    );

    const uniqueSynergies = new Map<string, KeywordSynergyDefinition>();
    for (const synergy of input.synergies) {
      const pairKey = canonicalPairKey(synergy);
      if (pairKey && !uniqueSynergies.has(pairKey)) {
        uniqueSynergies.set(pairKey, synergy);
      }
    }

    const sourceMatches = [...uniqueSynergies.values()].filter((synergy) =>
      cardHasSynergy(sourceAbilities, synergy)
    );
    const candidateMatches = [...uniqueSynergies.values()].filter((synergy) =>
      cardHasSynergy(candidateAbilities, synergy)
    );
    const sourceMatchKeys = new Set(sourceMatches.map(canonicalPairKey));
    const candidateMatchKeys = new Set(candidateMatches.map(canonicalPairKey));
    const matches: KeywordSynergyMatch[] = [];

    for (const synergy of sourceMatches) {
      const pairKey = canonicalPairKey(synergy);
      if (candidateMatchKeys.has(pairKey)) {
        matches.push({
          ...synergy,
          relation: "PRESERVED",
          sharedAnchor: null,
          contribution: validatedConfig.preservedSynergyBonus * synergy.weight,
        });
      } else {
        matches.push({
          ...synergy,
          relation: "LOST",
          sharedAnchor: null,
          contribution: -validatedConfig.lostSynergyPenalty * synergy.weight,
        });
      }
    }

    for (const synergy of candidateMatches) {
      const pairKey = canonicalPairKey(synergy);
      if (sourceMatchKeys.has(pairKey)) continue;

      const normalizedOne = normalizeAbilityName(synergy.ability_one);
      const normalizedTwo = normalizeAbilityName(synergy.ability_two);
      const sharedAnchor = sharedAbilities.has(normalizedOne)
        ? synergy.ability_one
        : sharedAbilities.has(normalizedTwo)
          ? synergy.ability_two
          : null;

      // An unrelated internally-synergistic pair is not a reason to prefer a
      // replacement. At least one side must preserve a source ability.
      if (!sharedAnchor) continue;

      matches.push({
        ...synergy,
        relation: "ADDED",
        sharedAnchor,
        contribution: validatedConfig.addedSynergyBonus * synergy.weight,
      });
    }

    const rawDelta = matches.reduce((sum, match) => sum + match.contribution, 0);
    const delta = Math.max(
      -validatedConfig.maximumAdjustment,
      Math.min(validatedConfig.maximumAdjustment, Math.round(rawDelta))
    );

    return {
      score: Math.max(0, Math.min(100, 50 + delta)),
      delta,
      sourceMatches,
      candidateMatches,
      matches,
      diagnostics: {
        catalogSize: uniqueSynergies.size,
        sharedAbilities: [...sharedAbilities].sort(),
        rawDelta,
      },
    };
  },
};
