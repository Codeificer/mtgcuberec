import type { AbilitySynergyContextCard } from "@repo/mtg-types";

export type AbilityTextBenefitCue =
  | "COST_REDUCTION"
  | "ACTIVATION_SUPPORT"
  | "TRIGGERED_REWARD"
  | "ABILITY_AMPLIFIER";

export type AbilityTextBenefitMatch = {
  ability: string;
  contextCardOracleId: string;
  contextCardName: string;
  cue: AbilityTextBenefitCue;
  confidence: number;
  excerpt: string;
};

function normalizeAbility(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function abilityMentionPattern(ability: string): RegExp {
  const escaped = escapeRegExp(normalizeAbility(ability)).replace(/\s+/g, "\\s+");
  return new RegExp(`\\b${escaped}\\b`, "i");
}

function splitOracleText(text: string): string[] {
  return text
    .split(/\n|[.!?]\s+/)
    .map((clause) => clause.trim())
    .filter(Boolean);
}

function classifyBenefitClause(clause: string): {
  cue: AbilityTextBenefitCue;
  confidence: number;
} | null {
  const normalized = clause.toLowerCase();
  const negativeCue =
    /\b(?:can't|cannot|doesn't|do not|prevent|counter target)\b/.test(normalized) ||
    /\bcosts?\b.{0,80}\bmore\b/.test(normalized);
  if (negativeCue) return null;

  if (
    /\bcosts?\b.{0,100}\bless\b/.test(normalized) ||
    /\breduce\b.{0,100}\bcost\b/.test(normalized) ||
    /\bwithout paying\b/.test(normalized)
  ) {
    return { cue: "COST_REDUCTION", confidence: 1 };
  }

  if (
    /\b(?:activate|activation|activated)\b/.test(normalized) &&
    /\b(?:additional|another|any time|copy|twice|rather than|as though)\b/.test(
      normalized
    )
  ) {
    return { cue: "ACTIVATION_SUPPORT", confidence: 0.9 };
  }

  if (
    /\b(?:when|whenever|if|each time)\b/.test(normalized) &&
    /\b(?:draw|create|gain|put|add|copy|untap|return|deal|counter|may)\b/.test(
      normalized
    )
  ) {
    return { cue: "TRIGGERED_REWARD", confidence: 0.8 };
  }

  if (
    /\b(?:additional|another|twice|double|instead|as though|gain|have)\b/.test(
      normalized
    )
  ) {
    return { cue: "ABILITY_AMPLIFIER", confidence: 0.7 };
  }

  return null;
}

export function findAbilityTextBenefits(
  abilities: readonly string[],
  contextCards: readonly AbilitySynergyContextCard[],
  excludedOracleIds: ReadonlySet<string>
): AbilityTextBenefitMatch[] {
  const uniqueAbilities = new Map<string, string>();
  for (const ability of abilities) {
    const normalized = normalizeAbility(ability);
    if (normalized && !uniqueAbilities.has(normalized)) {
      uniqueAbilities.set(normalized, ability.trim());
    }
  }

  const matches: AbilityTextBenefitMatch[] = [];
  for (const contextCard of contextCards) {
    if (excludedOracleIds.has(contextCard.oracle_id) || !contextCard.oracle_text) {
      continue;
    }

    const clauses = splitOracleText(contextCard.oracle_text);
    for (const [normalizedAbility, displayAbility] of uniqueAbilities) {
      const mentionPattern = abilityMentionPattern(normalizedAbility);
      for (const clause of clauses) {
        if (!mentionPattern.test(clause)) continue;
        const benefit = classifyBenefitClause(clause);
        if (!benefit) continue;

        matches.push({
          ability: displayAbility,
          contextCardOracleId: contextCard.oracle_id,
          contextCardName: contextCard.name,
          cue: benefit.cue,
          confidence: benefit.confidence,
          excerpt: clause.slice(0, 240),
        });
        break;
      }
    }
  }

  return matches;
}
