/**
 * @repo/mtg-types
 * Stable public type contracts for the MTG Analysis Service.
 * These types are shared between the API, workers, admin UI, and consumer sites.
 * They MUST NOT expose internal implementation details.
 */
export type ReplacementClassification = "STRICT_UPGRADE" | "NEAR_STRICT_UPGRADE" | "ROLE_UPGRADE" | "SIMILAR" | "UNSURE";
export type ColorRelationship = "IDENTICAL" | "SUBSET" | "SUPERSET" | "COLOR_SHIFT" | "COLORLESS" | "INCOMPARABLE";
/** Broad effect ontology primitives */
export type EffectType = "DAMAGE" | "DESTROY" | "EXILE" | "COUNTER" | "DRAW" | "DISCARD" | "MILL" | "LIFE_GAIN" | "LIFE_LOSS" | "PUMP" | "DEBUFF" | "BOUNCE" | "TAP" | "UNTAP" | "RAMP" | "MANA" | "TUTOR" | "REANIMATE" | "TOKEN_CREATE" | "COPY" | "SACRIFICE" | "PROTECTION" | "PREVENT_DAMAGE" | "GRANT_KEYWORD" | "ADD_COUNTER" | "REMOVE_COUNTER" | "CONTROL_CHANGE" | "OTHER";
export type JobStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";
export type AnalysisStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "PARTIAL";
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
/** Atomic dimensions of a single card-vs-card comparison. */
export interface PairAnalysisDimensions {
    functional_similarity: number;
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
    color_distance: number;
    color_relationship: ColorRelationship;
    confidence: number;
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
    replacement: number;
    same_color: number;
    cross_color: number;
    power: number;
    budget: number | null;
    theme: number | null;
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
export interface ChangeVector {
    id: string;
    version: string;
    label: string;
    description: string;
    weight: number;
    /** If true, acts as a hard filter rather than a soft scoring modifier */
    is_hard_constraint: boolean;
    constraint_value?: unknown;
}
export interface ScoringProfile {
    id: string;
    version: string;
    name: string;
    vectors: ChangeVector[];
    color_change_penalty: number;
    confidence_threshold: number;
    recommendation_threshold: number;
    max_results: number;
}
export interface CubeAnalysisRequest {
    card_list: string;
    cube_size?: number;
    sections?: Record<string, string[]>;
    scoring_profile?: Partial<ScoringProfile>;
    target_colors?: string[];
    excluded_colors?: string[];
    preserve_colors?: string[];
    allow_colorless?: boolean;
    budget_ceiling?: number;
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
export interface Job {
    job_id: string;
    type: string;
    status: JobStatus;
    progress: number;
    submitted_at: string;
    started_at: string | null;
    completed_at: string | null;
    error: string | null;
    result_ids: string[];
    client_id: string | null;
    external_reference: string | null;
}
export type WebhookEventType = "card.updated" | "card.rankings.updated" | "set.ingestion.completed" | "scoring.version.published" | "price.snapshot.updated" | "analysis.completed" | "analysis.failed";
export interface WebhookEvent {
    event_type: WebhookEventType;
    event_id: string;
    timestamp: string;
    payload: Record<string, unknown>;
    /** HMAC-SHA256 signature of the serialized payload */
    signature: string;
}
export interface ApiError {
    code: string;
    message: string;
    details?: unknown;
    request_id?: string;
}
export interface PaginatedResponse<T> {
    items: T[];
    total: number;
    page: number;
    page_size: number;
    has_next: boolean;
}
//# sourceMappingURL=index.d.ts.map