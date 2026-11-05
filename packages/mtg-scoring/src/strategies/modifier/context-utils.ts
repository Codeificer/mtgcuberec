import type { ReplacementScoringOutputV1 } from "../types";

export type ContextCardLike = {
  typeLine?: string | null;
  oracleText?: string | null;
  keywords?: readonly string[];
};

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

export function clampScore(value: number): number {
  return clamp(Math.round(value), 0, 100);
}

export function normalizeLabel(value: string): string {
  return value.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

export function normalizedNumberRecord(
  record: Readonly<Record<string | number, number>> | undefined,
): Record<string, number> {
  const output: Record<string, number> = {};
  for (const [key, value] of Object.entries(record ?? {})) {
    if (Number.isFinite(value)) output[normalizeLabel(key)] = value;
  }
  return output;
}

export function gatePositiveAdjustment(
  adjustment: number,
  baseScore: number,
  minimumBaseScore: number,
): { adjustment: number; suppressed: boolean } {
  const suppressed = adjustment > 0 && baseScore < minimumBaseScore;
  return { adjustment: suppressed ? 0 : adjustment, suppressed };
}

export function applyScoreModifier(
  current: Readonly<ReplacementScoringOutputV1>,
  options: {
    componentKey: string;
    dimensionKey: string;
    diagnosticKey: string;
    adjustment: number;
    rawValue: number | string | boolean | null;
    explanation: string;
    diagnostics: Record<string, unknown>;
    budgetScore?: number | null;
    themeScore?: number | null;
    priceImpact?: string | null;
    themeImpact?: string | null;
    tradeoffOnPenalty?: boolean;
  },
): ReplacementScoringOutputV1 {
  const tradeoffs =
    options.tradeoffOnPenalty !== false && options.adjustment < 0
      ? [...current.reason.tradeoffs, options.explanation]
      : [...current.reason.tradeoffs];

  return {
    ...current,
    scores: {
      ...current.scores,
      replacement: clampScore(current.scores.replacement + options.adjustment),
      budget:
        options.budgetScore === undefined
          ? current.scores.budget
          : options.budgetScore,
      theme:
        options.themeScore === undefined
          ? current.scores.theme
          : options.themeScore,
    },
    reason: {
      ...current.reason,
      dimensions: {
        ...current.reason.dimensions,
        [options.dimensionKey]: options.explanation,
      },
      tradeoffs,
      price_impact:
        options.priceImpact === undefined
          ? current.reason.price_impact
          : options.priceImpact,
      theme_impact:
        options.themeImpact === undefined
          ? current.reason.theme_impact
          : options.themeImpact,
    },
    components: [
      ...current.components,
      {
        key: options.componentKey,
        version: "1.0",
        rawValue: options.rawValue,
        contribution: options.adjustment,
        explanation: options.explanation,
      },
    ],
    diagnostics: {
      ...current.diagnostics,
      [options.diagnosticKey]: options.diagnostics,
    },
  };
}

export function manaCurveBucket(manaValue: number): number {
  const normalized = Math.max(0, Math.floor(manaValue));
  return Math.min(6, normalized);
}

export function extractCreatureTypes(
  typeLine: string | null | undefined,
): string[] {
  if (!typeLine || !/\b(creature|kindred|tribal)\b/i.test(typeLine)) return [];
  const separator = typeLine.match(/[—–]/);
  if (!separator || separator.index === undefined) return [];
  return typeLine
    .slice(separator.index + separator[0].length)
    .split(/\s+/)
    .map((value) => normalizeLabel(value.replace(/[^a-zA-Z'-]/g, "")))
    .filter(Boolean);
}

export function isChangeling(card: ContextCardLike): boolean {
  return (
    (card.keywords ?? []).some(
      (keyword) => normalizeLabel(keyword) === "changeling",
    ) ||
    /\bchangeling\b|\bis every creature type\b/i.test(card.oracleText ?? "")
  );
}

export function inferEffectFamilies(card: ContextCardLike): string[] {
  const text = (card.oracleText ?? "").toLowerCase();
  const type = (card.typeLine ?? "").toLowerCase();
  const families = new Set<string>();
  if (/\bcounter target\b/.test(text)) families.add("counterspell");
  if (/\bdraw (?:a|two|three|four|five|x|that many|\d+) cards?\b/.test(text)) {
    families.add("card draw");
  }
  if (
    /\badd \{?[wubrgc]\}?|add (?:one|two|three|x) mana|search your library for (?:a|up to \w+) (?:basic )?land|put (?:a|that) land card .* battlefield/.test(
      text,
    )
  ) {
    families.add("ramp");
  }
  if (
    /\bmana of any color\b|\bone mana of any type\b|\badd one mana of the chosen color\b/.test(
      text,
    )
  ) {
    families.add("mana fixing");
  }
  if (
    /\b(?:destroy|exile) all\b|\beach creature gets -\d+\/-\d+\b|\bdamage to each creature\b/.test(
      text,
    )
  ) {
    families.add("board wipe");
  }
  if (
    /\b(?:destroy|exile) target\b|\btarget creature gets -\d+\/-\d+\b|\bdeals? \d+ damage to target\b|\breturn target (?:creature|permanent).*owner'?s hand\b/.test(
      text,
    )
  ) {
    families.add("removal");
  }
  if (
    /\breturn target .* card from your graveyard\b|\breturn .* from your graveyard to the battlefield\b/.test(
      text,
    )
  ) {
    families.add("graveyard recursion");
  }
  if (/\btarget (?:opponent|player) discards?\b/.test(text))
    families.add("discard");
  if (/\bcreate (?:a|an|two|three|\d+|x|that many).* tokens?\b/.test(text)) {
    families.add("token production");
  }
  if (/\byou gain (?:\d+|x|that much) life\b|\blifelink\b/.test(text)) {
    families.add("life gain");
  }
  if (/\bartifact\b/.test(type) && /\badd .*mana\b/.test(text))
    families.add("ramp");
  return [...families].sort();
}

const ARCHETYPE_ALIASES: Readonly<Record<string, string>> = {
  artifact: "artifacts",
  artifacts: "artifacts",
  enchantment: "enchantments",
  enchantments: "enchantments",
  spells: "spellslinger",
  spellslinger: "spellslinger",
  "spells matter": "spellslinger",
  sacrifice: "sacrifice",
  aristocrats: "sacrifice",
  graveyard: "graveyard",
  reanimator: "graveyard",
  recursion: "graveyard",
  token: "tokens",
  tokens: "tokens",
  counters: "counters",
  "+1/+1 counters": "counters",
  blink: "blink",
  flicker: "blink",
  landfall: "lands",
  lands: "lands",
  discard: "discard",
  madness: "discard",
  cycling: "cycling",
  lifegain: "lifegain",
  "life gain": "lifegain",
  equipment: "equipment",
  aura: "auras",
  auras: "auras",
};

export function canonicalArchetype(value: string): string {
  const normalized = normalizeLabel(value);
  return ARCHETYPE_ALIASES[normalized] ?? normalized;
}

export function inferArchetypeSignals(card: ContextCardLike): string[] {
  const text = (card.oracleText ?? "").toLowerCase();
  const type = (card.typeLine ?? "").toLowerCase();
  const keywords = (card.keywords ?? []).map(normalizeLabel);
  const signals = new Set<string>();
  if (/\bartifact\b/.test(type) || /\bartifact/.test(text))
    signals.add("artifacts");
  if (/\benchantment\b/.test(type) || /\benchantment/.test(text))
    signals.add("enchantments");
  if (
    /\binstant\b|\bsorcery\b/.test(type) ||
    /\bnoncreature spell\b|\binstant or sorcery\b/.test(text) ||
    keywords.some((k) => k === "prowess" || k === "magecraft")
  )
    signals.add("spellslinger");
  if (/\bsacrifice\b|\bdies\b/.test(text)) signals.add("sacrifice");
  if (/\bgraveyard\b|\bsurveil\b|\bmill\b/.test(text)) signals.add("graveyard");
  if (/\bcreate .* tokens?\b|\bpopulate\b/.test(text)) signals.add("tokens");
  if (/\b\+1\/\+1 counter\b|\bproliferate\b/.test(text))
    signals.add("counters");
  if (/\bexile .* return .* battlefield\b|\bflicker\b/.test(text))
    signals.add("blink");
  if (/\blandfall\b|\bland card\b|\blands? you control\b/.test(text))
    signals.add("lands");
  if (/\bdiscard\b|\bmadness\b/.test(text) || keywords.includes("madness"))
    signals.add("discard");
  if (/\bcycling\b/.test(text) || keywords.includes("cycling"))
    signals.add("cycling");
  if (
    /\bgain .*life\b|\blifelink\b/.test(text) ||
    keywords.includes("lifelink")
  )
    signals.add("lifegain");
  if (/\bequipment\b/.test(type) || /\bequip\b/.test(text))
    signals.add("equipment");
  if (/\baura\b/.test(type) || /\benchanted creature\b/.test(text))
    signals.add("auras");
  return [...signals].sort();
}
