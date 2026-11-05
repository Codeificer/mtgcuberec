import { z } from "zod";
import type {
  AnalysisJobType,
  ReplacementClassification,
  ColorRelationship,
  EffectType,
  JobStatus,
  AnalysisStatus,
} from "@repo/mtg-types";

export const AnalysisJobTypeSchema = z.enum([
  "scryfall_sync", "ingest_set", "parse_card", "embed_card", "analyze_pair",
  "recalculate_rankings", "cube_optimize", "reprocess_cards", "new_card_impact",
  "ontology_discover", "evaluation_run", "evaluation_prepare",
] satisfies [AnalysisJobType, ...AnalysisJobType[]]);

export const AnalysisJobPayloadSchemas = {
  scryfall_sync: z.object({ bulkDataType: z.string().optional() }),
  ingest_set: z.object({ setCode: z.string().min(1) }),
  parse_card: z.object({ oracle_id: z.string().min(1), reason: z.string().optional() }),
  embed_card: z.object({ oracle_id: z.string().min(1) }),
  analyze_pair: z.object({ card_a_oracle_id: z.string().min(1), card_b_oracle_id: z.string().min(1) }),
  recalculate_rankings: z.object({ oracle_ids: z.array(z.string()).optional(), reason: z.string().optional() }),
  cube_optimize: z.object({ analysisId: z.string().min(1), projectId: z.string().min(1) }),
  reprocess_cards: z.object({ oracle_ids: z.array(z.string()).min(1), reason: z.string().optional() }),
  new_card_impact: z.object({ new_oracle_id: z.string().min(1), candidate_ids: z.array(z.string()).optional(), reason: z.string().optional() }),
  ontology_discover: z.object({ reason: z.string().optional() }),
  evaluation_run: z.object({ runId: z.string().min(1) }),
  evaluation_prepare: z.object({ datasetId: z.string().min(1), force: z.boolean().optional() }),
} satisfies Record<AnalysisJobType, z.ZodTypeAny>;

export function parseAnalysisJobPayload<T extends AnalysisJobType>(type: T, payload: unknown) {
  return AnalysisJobPayloadSchemas[type].parse(payload);
}

// ── Zod schemas for request/response validation ───────────────────────────────

export const CardPricesSchema = z.object({
  usd: z.number().nullable(),
  usd_foil: z.number().nullable(),
  eur: z.number().nullable(),
  eur_foil: z.number().nullable(),
  tix: z.number().nullable(),
});

export const ChangeVectorSchema = z.object({
  id: z.string(),
  version: z.string(),
  label: z.string(),
  description: z.string(),
  weight: z.number().min(0).max(1),
  is_hard_constraint: z.boolean(),
  constraint_value: z.unknown().optional(),
});

export const ScoringProfileSchema = z.object({
  id: z.string().optional(),
  version: z.string().optional(),
  name: z.string().optional(),
  vectors: z.array(ChangeVectorSchema).optional(),
  color_change_penalty: z.number().min(0).max(1).optional(),
  confidence_threshold: z.number().min(0).max(1).optional(),
  recommendation_threshold: z.number().min(0).max(100).optional(),
  max_results: z.number().int().min(1).max(50).optional(),
});

export const CubeAnalysisRequestSchema = z.object({
  card_list: z.string().min(1),
  cube_size: z.number().int().min(1).optional(),
  sections: z.record(z.array(z.string())).optional(),
  scoring_profile: ScoringProfileSchema.optional(),
  target_colors: z.array(z.string()).optional(),
  excluded_colors: z.array(z.string()).optional(),
  preserve_colors: z.array(z.string()).optional(),
  allow_colorless: z.boolean().optional(),
  budget_ceiling: z.number().positive().optional(),
  total_budget_ceiling: z.number().positive().optional(),
  theme_tags: z.array(z.string()).optional(),
  locked_card_oracle_ids: z.array(z.string()).optional(),
  required_card_oracle_ids: z.array(z.string()).optional(),
});

export const ReplacementQuerySchema = z.object({
  oracle_id: z.string().min(1),
  same_color_only: z.boolean().optional(),
  allow_color_change: z.boolean().optional(),
  target_colors: z.array(z.string()).optional(),
  excluded_colors: z.array(z.string()).optional(),
  budget_ceiling: z.number().positive().optional(),
  theme_tags: z.array(z.string()).optional(),
  scoring_profile: ScoringProfileSchema.optional(),
  page: z.number().int().min(1).optional(),
  page_size: z.number().int().min(1).max(100).optional(),
});

export const AnalysisDecisionSchema = z.object({
  recommendation_id: z.string(),
  decision: z.enum(["ACCEPTED", "REJECTED", "PINNED"]),
  note: z.string().optional(),
});

// ── Card eligibility utilities ───────────────────────────────────────────────

/** True for token game objects such as "Token Creature — Goblin". */
export function isTokenTypeLine(typeLine: string): boolean {
  return /\bToken\b/i.test(typeLine);
}

/**
 * Tokens may replace other tokens, but they are not castable cards and cannot
 * be offered as replacements for normal cards.
 */
export function isViableReplacementTypeLine(
  sourceTypeLine: string,
  candidateTypeLine: string
): boolean {
  return isTokenTypeLine(sourceTypeLine) || !isTokenTypeLine(candidateTypeLine);
}

// ── Color utilities ───────────────────────────────────────────────────────────

const COLOR_ORDER = ["W", "U", "B", "R", "G"] as const;
export type MtgColor = (typeof COLOR_ORDER)[number];

export function normalizeColors(colors: string[]): MtgColor[] {
  return COLOR_ORDER.filter((c) => colors.includes(c));
}

export function colorRelationship(
  sourceColors: string[],
  candidateColors: string[]
): ColorRelationship {
  const src = new Set(normalizeColors(sourceColors));
  const cnd = new Set(normalizeColors(candidateColors));

  if (src.size === 0 && cnd.size === 0) return "COLORLESS";
  if (src.size === 0 || cnd.size === 0) return "COLOR_SHIFT";

  const srcArr = [...src];
  const cndArr = [...cnd];

  if (srcArr.every((c) => cnd.has(c)) && cndArr.every((c) => src.has(c))) {
    return "IDENTICAL";
  }
  if (srcArr.every((c) => cnd.has(c)) && cnd.size > src.size) {
    return "SUPERSET";
  }
  if (cndArr.every((c) => src.has(c)) && src.size > cnd.size) {
    return "SUBSET";
  }
  // Some overlap but neither is a subset
  const overlap = srcArr.filter((c) => cnd.has(c));
  if (overlap.length > 0) return "COLOR_SHIFT";
  return "COLOR_SHIFT";
}

export function colorDistance(
  sourceColors: string[],
  candidateColors: string[]
): number {
  const src = new Set(normalizeColors(sourceColors));
  const cnd = new Set(normalizeColors(candidateColors));
  const added = [...cnd].filter((c) => !src.has(c)).length;
  const removed = [...src].filter((c) => !cnd.has(c)).length;
  return added + removed;
}

// ── Mana value utilities ──────────────────────────────────────────────────────

/**
 * Parse a mana cost string like "{2}{R}" into component parts.
 * Returns { generic, colored } counts.
 */
export function parseManaComponents(manaCost: string | null): {
  generic: number;
  colored: Record<string, number>;
  total: number;
} {
  if (!manaCost) return { generic: 0, colored: {}, total: 0 };

  const pips = (manaCost.match(/\{[^}]+\}/g) ?? []).map((p) =>
    p.slice(1, -1)
  );
  const colored: Record<string, number> = {};
  let generic = 0;

  for (const pip of pips) {
    const n = parseInt(pip, 10);
    if (!isNaN(n)) {
      generic += n;
    } else if (pip === "X") {
      // X treated as 0 for base comparisons
    } else {
      colored[pip] = (colored[pip] ?? 0) + 1;
    }
  }

  return {
    generic,
    colored,
    total: generic + Object.values(colored).reduce((a, b) => a + b, 0),
  };
}

// ── Effect ontology helpers ───────────────────────────────────────────────────

/** Check if effectB is in the same family as effectA (for candidate filtering). */
export function effectFamilyMatch(a: EffectType, b: EffectType): boolean {
  const families: EffectType[][] = [
    ["DAMAGE", "DESTROY", "EXILE"],
    ["COUNTER"],
    ["DRAW", "TUTOR", "MILL"],
    ["DISCARD"],
    ["LIFE_GAIN", "LIFE_LOSS", "PREVENT_DAMAGE"],
    ["PUMP", "DEBUFF", "ADD_COUNTER", "REMOVE_COUNTER"],
    ["BOUNCE", "TAP", "UNTAP"],
    ["RAMP", "MANA"],
    ["REANIMATE", "COPY"],
    ["TOKEN_CREATE"],
    ["SACRIFICE", "CONTROL_CHANGE"],
    ["PROTECTION", "GRANT_KEYWORD"],
  ];
  return families.some((f) => f.includes(a) && f.includes(b));
}

// ── Card list parsing ─────────────────────────────────────────────────────────

export interface ParsedCardEntry {
  quantity: number;
  name: string;
  set?: string;
  collector_number?: string;
}

/**
 * Parse a plain-text card list in common MTG formats:
 * "4 Lightning Bolt", "1x Counterspell", "Shock", "1 [LEA] Black Lotus"
 */
export function parseCardList(raw: string): ParsedCardEntry[] {
  const lines = raw
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("//") && !l.startsWith("#"));

  const entries: ParsedCardEntry[] = [];

  for (const line of lines) {
    // Match: "4x Card Name [SET] #001" or "4 Card Name (SET) 001"
    const m = line.match(
      /^(\d+)x?\s+(.+?)(?:\s+\[([A-Z0-9]{2,5})\](?:\s+#?(\S+))?)?(?:\s+\(([A-Z0-9]{2,5})\)(?:\s+(\S+))?)?$/i
    );
    if (m) {
      entries.push({
        quantity: parseInt(m[1], 10),
        name: m[2].trim(),
        set: m[3] ?? m[5],
        collector_number: m[4] ?? m[6],
      });
    } else {
      // No quantity prefix — assume 1
      entries.push({ quantity: 1, name: line });
    }
  }

  return entries;
}

// ── Score derivation helpers ──────────────────────────────────────────────────

export interface ScoreWeights {
  mana_efficiency: number;
  effect_magnitude: number;
  target_flexibility: number;
  timing: number;
  reliability: number;
  upside: number;
  drawbacks: number;
  stats: number;
  keywords: number;
  modal: number;
}

export const DEFAULT_SCORE_WEIGHTS: ScoreWeights = {
  mana_efficiency: 0.25,
  effect_magnitude: 0.25,
  target_flexibility: 0.1,
  timing: 0.1,
  reliability: 0.1,
  upside: 0.08,
  drawbacks: 0.05,
  stats: 0.04,
  keywords: 0.02,
  modal: 0.01,
};

/** Derive a 0-100 power score from atomic pair dimensions. */
export function derivePowerScore(
  dims: {
    mana_efficiency_delta: number;
    effect_magnitude_delta: number;
    target_flexibility_delta: number;
    timing_quality_delta: number;
    reliability_delta: number;
    additional_upside: number;
    drawbacks: number;
    stat_quality_delta: number;
    keyword_quality_delta: number;
    modal_flexibility_delta: number;
  },
  weights: ScoreWeights = DEFAULT_SCORE_WEIGHTS
): number {
  const signed =
    dims.mana_efficiency_delta * weights.mana_efficiency +
    dims.effect_magnitude_delta * weights.effect_magnitude +
    dims.target_flexibility_delta * weights.target_flexibility +
    dims.timing_quality_delta * weights.timing +
    dims.reliability_delta * weights.reliability +
    dims.additional_upside * weights.upside -
    dims.drawbacks * weights.drawbacks +
    dims.stat_quality_delta * weights.stats +
    dims.keyword_quality_delta * weights.keywords +
    dims.modal_flexibility_delta * weights.modal;

  // Clamp to 0-100
  return Math.max(0, Math.min(100, Math.round(50 + signed)));
}
