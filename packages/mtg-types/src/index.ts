/**
 * @repo/mtg-types
 * Stable public type contracts for the MTG Analysis Service.
 * These types are shared between the API, workers, admin UI, and consumer sites.
 * They MUST NOT expose internal implementation details.
 */

// ── Enumerations ──────────────────────────────────────────────────────────────

export type ReplacementClassification =
  | "STRICT_UPGRADE"
  | "NEAR_STRICT_UPGRADE"
  | "ROLE_UPGRADE"
  | "SIMILAR"
  | "UNSURE";

export type ColorRelationship =
  | "IDENTICAL"
  | "SUBSET"
  | "SUPERSET"
  | "COLOR_SHIFT"
  | "COLORLESS"
  | "INCOMPARABLE";

/** Broad effect ontology primitives */
export type EffectType =
  | "DAMAGE"
  | "DESTROY"
  | "EXILE"
  | "COUNTER"
  | "DRAW"
  | "DISCARD"
  | "MILL"
  | "LIFE_GAIN"
  | "LIFE_LOSS"
  | "PUMP"
  | "DEBUFF"
  | "BOUNCE"
  | "TAP"
  | "UNTAP"
  | "RAMP"
  | "MANA"
  | "TUTOR"
  | "REANIMATE"
  | "TOKEN_CREATE"
  | "COPY"
  | "SACRIFICE"
  | "PROTECTION"
  | "PREVENT_DAMAGE"
  | "GRANT_KEYWORD"
  | "ADD_COUNTER"
  | "REMOVE_COUNTER"
  | "CONTROL_CHANGE"
  | "OTHER";

export type JobStatus =
  "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";

export type AnalysisStatus =
  "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "PARTIAL";

export type AnalysisJobType =
  | "scryfall_sync"
  | "ingest_set"
  | "parse_card"
  | "embed_card"
  | "analyze_pair"
  | "recalculate_rankings"
  | "cube_optimize"
  | "reprocess_cards"
  | "new_card_impact"
  | "ontology_discover"
  | "evaluation_run"
  | "evaluation_prepare";

export interface AnalysisJobPayloadMap {
  scryfall_sync: { bulkDataType?: string };
  ingest_set: { setCode: string };
  parse_card: { oracle_id: string; reason?: string };
  embed_card: { oracle_id: string };
  analyze_pair: { card_a_oracle_id: string; card_b_oracle_id: string };
  recalculate_rankings: { oracle_ids?: string[]; reason?: string };
  cube_optimize: { analysisId: string; projectId: string };
  reprocess_cards: { oracle_ids: string[]; reason?: string };
  new_card_impact: { new_oracle_id: string; candidate_ids?: string[]; reason?: string };
  ontology_discover: { reason?: string };
  evaluation_run: { runId: string };
  evaluation_prepare: { datasetId: string; force?: boolean };
}

export type AnalysisJobPayload<T extends AnalysisJobType> = AnalysisJobPayloadMap[T];

// ── Card types ────────────────────────────────────────────────────────────────

/** Oracle-level card identity (gameplay-stable, shared across all printings). */
export interface OracleCard {
  oracle_id: string;
  name: string;
  mana_cost: string | null;
  mana_value: number;
  colors: string[];
  color_identity: string[];
  type_line: string;
  oracle_text: string | null;
  power: string | null;
  toughness: string | null;
  loyalty: string | null;
  defense: string | null;
  keywords: string[];
  legalities: Record<string, string>;
  /** Latest canonical Scryfall data version hash */
  data_version: string;
}

/** Printing-level card data (set/art/price specific). */
export interface CardPrinting {
  scryfall_id: string;
  oracle_id: string;
  set_code: string;
  set_name: string;
  collector_number: string;
  rarity: string;
  image_uri: string | null;
  prices: CardPrices;
  released_at: string;
  frame: string | null;
  full_art: boolean;
  promo: boolean;
  digital: boolean;
}

export interface CardPrices {
  usd: number | null;
  usd_foil: number | null;
  eur: number | null;
  eur_foil: number | null;
  tix: number | null;
}

// ── Semantic representation ───────────────────────────────────────────────────

export interface CardEffect {
  effect_type: EffectType;
  amount: string | null;
  targets: string[];
  timing: "instant" | "sorcery" | "triggered" | "activated" | "static" | "etb";
  conditions: string[];
  duration: string | null;
  optional: boolean;
  additional_cost: string | null;
}

export interface CardSemantics {
  oracle_id: string;
  effects: CardEffect[];
  mana_representation: string;
  /** Parser version that produced this semantic */
  parser_version: string;
  /** Ontology version in effect when parsed */
  ontology_version: string;
  /** Whether a human has reviewed/overridden this parse */
  has_human_override: boolean;
  /** NEEDS_REVIEW = automation could not confidently parse */
  parse_status: "OK" | "PARTIAL" | "NEEDS_REVIEW" | "UNSUPPORTED";
  parsed_at: string;
}

// ── Pair analysis ─────────────────────────────────────────────────────────────

/** Atomic dimensions of a single card-vs-card comparison. */
export interface PairAnalysisDimensions {
  functional_similarity: number; // 0-100
  mana_efficiency_delta: number; // negative = source is cheaper
  effect_magnitude_delta: number;
  target_flexibility_delta: number; // broader target = positive
  timing_quality_delta: number;
  reliability_delta: number;
  additional_upside: number; // 0-100
  drawbacks: number; // 0-100 (higher = more drawbacks on B)
  stat_quality_delta: number;
  keyword_quality_delta: number;
  modal_flexibility_delta: number;
  color_distance: number; // 0 = same color; higher = more change
  color_relationship: ColorRelationship;
  confidence: number; // 0-1
}

/** Stored result of a pair comparison (directional: source → candidate). */
export interface ReplacementEdge {
  source_oracle_id: string;
  candidate_oracle_id: string;
  classification: ReplacementClassification;
  dimensions: PairAnalysisDimensions;
  /** Composite scores derived from dimensions. */
  scores: ReplacementScores;
  price_delta: number | null;
  color_relationship: ColorRelationship;
  confidence: number;
  /** Human-readable reason tokens */
  reason: ReplacementReason;
  versions: AnalysisVersions;
}

export interface ReplacementScores {
  replacement: number; // 0-100 generic replacement quality
  same_color: number; // 0-100 same-color-weighted score
  cross_color: number; // 0-100 cross-color-weighted score
  power: number; // 0-100
  budget: number | null; // 0-100 if price available
  theme: number | null; // 0-100 if theme context provided
}

export interface ReplacementReason {
  primary: string;
  dimensions: Record<string, string>;
  tradeoffs: string[];
  color_impact: string | null;
  theme_impact: string | null;
  price_impact: string | null;
}

export interface AnalysisVersions {
  card_data: string;
  pair_analysis: string;
  scoring: string;
  ontology?: string;
  embedding?: string;
  model?: string;
}

// ── Scoring vectors / profiles ────────────────────────────────────────────────

export interface ChangeVector {
  id: string;
  version: string;
  label: string;
  description: string;
  weight: number; // 0-1 user-configured importance
  /** If true, acts as a hard filter rather than a soft scoring modifier */
  is_hard_constraint: boolean;
  constraint_value?: unknown;
}

export interface ScoringProfile {
  id: string;
  version: string;
  name: string;
  vectors: ChangeVector[];
  color_change_penalty: number; // 0-1
  confidence_threshold: number; // minimum confidence to include in results
  recommendation_threshold: number; // minimum score to recommend
  max_results: number;
}

// ── Cube / deck analysis ──────────────────────────────────────────────────────

export interface CubeAnalysisRequest {
  card_list: string; // raw pasted list or parsed array
  cube_size?: number;
  sections?: Record<string, string[]>;
  scoring_profile?: Partial<ScoringProfile>;
  target_colors?: string[];
  excluded_colors?: string[];
  preserve_colors?: string[];
  allow_colorless?: boolean;
  budget_ceiling?: number; // per-card USD
  total_budget_ceiling?: number;
  theme_tags?: string[];
  locked_card_oracle_ids?: string[];
  required_card_oracle_ids?: string[];
  context?: RuntimeCubeContext;
}

export interface RuntimeCubeContext {
  keyword_density: Record<string, number>;
  archetype_signals: string[];
  effect_family_distribution: Record<string, number>;
  color_distribution: Record<string, number>;
  mana_curve: Record<number, number>;
  creature_types: string[];
  user_tags: string[];
  /** Deck/cube cards used to derive contextual modifier aggregates. */
  context_cards?: RuntimeContextCard[];
  /** Cards that must not be selected as outgoing automatic deck changes. */
  locked_card_oracle_ids?: string[];
  keyword_synergies?: KeywordAbilitySynergyDefinition[];
  ability_synergy_context_cards?: AbilitySynergyContextCard[];
}

export interface RuntimeContextCard {
  oracle_id: string;
  name: string;
  keywords: string[];
  oracle_text?: string;
  data_version: string;
  /** Number of copies in the submitted deck. Defaults to one. */
  quantity?: number;
  mana_value?: number;
  color_identity?: string[];
  type_line?: string;
  power?: string | null;
  toughness?: string | null;
}

export interface AbilitySynergyContextCard extends RuntimeContextCard {}

export interface KeywordAbilitySynergyDefinition {
  id: string;
  ability_one: string;
  ability_two: string;
  description: string;
  weight: number;
}

export interface CubeRecommendation {
  source_oracle_id: string;
  source_name: string;
  candidates: CubeSwapCandidate[];
  cube_context_applied: boolean;
}

export interface CubeSwapCandidate {
  candidate_oracle_id: string;
  candidate_name: string;
  classification: ReplacementClassification;
  scores: ReplacementScores;
  price_delta: number | null;
  color_impact: string;
  theme_impact: string;
  confidence: number;
  reason: ReplacementReason;
  context_bonuses: ContextBonus[];
  versions: AnalysisVersions;
}

export interface ContextBonus {
  signal: string;
  bonus: number;
  description: string;
}

// ── Job / async operations ────────────────────────────────────────────────────

export interface Job {
  job_id: string;
  type: AnalysisJobType;
  status: JobStatus;
  progress: number; // 0-100
  submitted_at: string;
  started_at: string | null;
  completed_at: string | null;
  error: string | null;
  result_ids: string[];
  client_id: string | null;
  external_reference: string | null;
}

// ── Webhook events ────────────────────────────────────────────────────────────

export type WebhookEventType =
  | "card.updated"
  | "card.rankings.updated"
  | "set.ingestion.completed"
  | "scoring.version.published"
  | "price.snapshot.updated"
  | "analysis.completed"
  | "analysis.failed";

export interface WebhookEvent {
  event_type: WebhookEventType;
  event_id: string;
  timestamp: string;
  payload: Record<string, unknown>;
  /** HMAC-SHA256 signature of the serialized payload */
  signature: string;
}

// ── Error responses ───────────────────────────────────────────────────────────

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
  request_id?: string;
}

// ── Pagination ────────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  has_next: boolean;
}
