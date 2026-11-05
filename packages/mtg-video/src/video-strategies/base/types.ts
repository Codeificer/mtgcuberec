/**
 * Video Strategy — Shared Types and Interfaces
 *
 * Architecture:
 *   VideoStrategy → VideoCandidate → VideoPlan → Shared Renderer → MP4
 *
 * Strategies own: candidate discovery, scoring, validation, plan assembly.
 * Strategies do NOT own: FFmpeg, encoding, image fetching, output storage.
 *
 * Design invariants:
 *   - Every strategy implements the VideoStrategy interface.
 *   - Candidate discovery is cheap and separate from rendering.
 *   - A VideoPlan is the stable contract between strategy and renderer.
 *   - Seeded RNG ensures deterministic generation given the same inputs.
 */

import { z } from "zod";

// ─── Strategy Context ─────────────────────────────────────────────────────────
//
// Context provided to strategies for candidate discovery.
// Not every strategy uses every field — all optional.

export const StrategyContextSchema = z.object({
  /** Operating against a specific cube */
  cubeId: z.string().optional(),
  /** Operating against a specific deck */
  deckId: z.string().optional(),
  /** Format restriction (e.g. "legacy", "modern", "cube") */
  format: z.string().optional(),
  /** Color filter (e.g. ["R", "B"]) */
  colors: z.array(z.string()).optional(),
  /** Effect/role filter (e.g. ["removal", "counter"]) */
  effects: z.array(z.string()).optional(),
  /** Price range constraint */
  priceRange: z.object({ min: z.number(), max: z.number() }).optional(),
  /** Random seed for deterministic generation */
  seed: z.string().optional(),
  /** ISO timestamp of request (for duplicate cooldown calculations) */
  requestedAt: z.string().optional(),
});
export type StrategyContext = z.infer<typeof StrategyContextSchema>;

// ─── Card Reference ───────────────────────────────────────────────────────────

/**
 * Lightweight card reference used within strategy candidate data.
 * Intentionally mirrors CompositionCard but carries additional strategy-relevant fields.
 */
export const StrategyCardSchema = z.object({
  scryfallId: z.string(),
  oracleId: z.string().optional(),
  name: z.string(),
  manaCost: z.string().nullable().optional(),
  cmc: z.number(),
  colors: z.array(z.string()),
  colorIdentity: z.array(z.string()),
  type: z.string(),
  oracleText: z.string().nullable().optional(),
  rarity: z.string(),
  set: z.string(),
  collectorNumber: z.string(),
  imageUrl: z.string().nullable().optional(),
  priceUsd: z.number().nullable().optional(),
});
export type StrategyCard = z.infer<typeof StrategyCardSchema>;

// ─── Validation Result ────────────────────────────────────────────────────────

export type CandidateValidationResult =
  | { valid: true }
  | { valid: false; reason: string };

// ─── Video Candidate ──────────────────────────────────────────────────────────
//
// A candidate is a cheap description of a possible video BEFORE rendering.
// Strategies can discover hundreds of candidates and only render the best.

export interface VideoCandidate<TData = Record<string, unknown>> {
  /** Which strategy produced this candidate */
  strategyId: string;
  /** Cards that are the primary subject of this video */
  primaryCards: StrategyCard[];
  /** Supporting or comparison cards */
  secondaryCards?: StrategyCard[];
  /** 0–1 overall candidate quality score */
  score: number;
  /** Human-readable primary reason this candidate was selected */
  reason: string;
  /**
   * Explainability breakdown.
   * Named factors used to derive the overall score.
   * Persisted in video metadata for debugging and analytics.
   */
  factors: Record<string, number>;
  /** Strategy-specific structured data (type-safe via TData) */
  data: TData;
  /**
   * Stable fingerprint for duplicate detection.
   * Computed from: strategy + sorted card IDs + relevant configuration.
   */
  fingerprint: string;
}

// ─── Video Scene Specification ────────────────────────────────────────────────
//
// Strategies compose scenes by name rather than emitting raw FFmpeg instructions.
// The renderer converts these into actual video frames.

export type SceneSpec =
  | { type: "hook"; text: string; subtext?: string; durationSeconds?: number }
  | { type: "card_reveal"; card: StrategyCard; label?: string; durationSeconds?: number }
  | { type: "card_pair"; cardA: StrategyCard; cardB: StrategyCard; vsLabel?: string; durationSeconds?: number }
  | { type: "card_grid"; cards: StrategyCard[]; title?: string; durationSeconds?: number }
  | { type: "countdown"; from: number; durationSeconds?: number }
  | { type: "price_reveal"; card: StrategyCard; price: string; tier?: string; durationSeconds?: number }
  | { type: "stat_reveal"; card: StrategyCard; statLabel: string; statValue: string; durationSeconds?: number }
  | { type: "ranked_reveal"; rank: number; card: StrategyCard; durationSeconds?: number }
  | { type: "question"; text: string; durationSeconds?: number }
  | { type: "answer_reveal"; card: StrategyCard; explanation?: string; durationSeconds?: number }
  | { type: "reason_list"; reasons: string[]; durationSeconds?: number }
  | { type: "cta"; primaryText: string; secondaryText?: string; durationSeconds?: number };

// ─── Video Plan ───────────────────────────────────────────────────────────────
//
// The stable contract between a strategy and the renderer.
// Strategies produce a VideoPlan; the renderer turns it into a VideoComposition.

export interface VideoPlan {
  /** Strategy that generated this plan */
  strategyId: string;
  /** Strategy version that generated this plan */
  strategyVersion: number;
  /** Generated video title */
  title: string;
  /** Ordered sequence of scenes */
  scenes: SceneSpec[];
  /** Structured metadata for persistence, analytics, and social posting */
  metadata: VideoPlanMetadata;
}

export interface VideoPlanMetadata {
  /** All card IDs referenced in this video */
  cards: StrategyCard[];
  /** Primary human-readable reason for card selection */
  reason?: string;
  /** Named score factors (from VideoCandidate.factors) */
  scores?: Record<string, number>;
  /** Content tags for social media */
  tags?: string[];
  /** Strategy-specific extra data */
  sourceData?: Record<string, unknown>;
  /** Candidate fingerprint (for duplicate prevention) */
  candidateFingerprint: string;
  /** Social content hints */
  social?: {
    hook?: string;
    question?: string;
    result?: string;
  };
}

// ─── Strategy Configuration ───────────────────────────────────────────────────

export interface BaseStrategyConfig {
  /** Whether this strategy is enabled */
  enabled: boolean;
  /** Minimum candidate score (0–1) to proceed with rendering */
  minimumScore: number;
  /** Minimum price for card candidates (USD) */
  minimumPrice: number;
  /** Maximum price for card candidates (USD, 0 = no limit) */
  maximumPrice: number;
  /** Scryfall IDs of cards to always exclude */
  excludedCards: string[];
  /** Set codes to always exclude */
  excludedSets: string[];
  /** Target video duration in seconds */
  durationTarget: number;
  /** Days before the same candidate fingerprint can appear again */
  duplicateCooldownDays: number;
}

export const DEFAULT_BASE_STRATEGY_CONFIG: BaseStrategyConfig = {
  enabled: true,
  minimumScore: 0.60,
  minimumPrice: 0,
  maximumPrice: 0,
  excludedCards: [],
  excludedSets: [],
  durationTarget: 25,
  duplicateCooldownDays: 30,
};

// ─── Strategy Metadata ────────────────────────────────────────────────────────
//
// Exposed so frontends and admin UIs can discover available strategies.

export interface VideoStrategyMetadata {
  /** Stable strategy identifier (kebab-case) */
  id: string;
  /** Human-readable display name */
  name: string;
  /** Short description for the admin UI */
  description: string;
  /** Current version number — stored with generated video metadata */
  version: number;
  /** Whether batch generation is supported */
  supportsBatch: boolean;
  /** Whether the strategy accepts a single card as the primary input */
  supportsCardInput: boolean;
  /** Whether the strategy can operate against a specific cube */
  supportsCubeInput: boolean;
}

// ─── Video Strategy Interface ─────────────────────────────────────────────────

export interface VideoStrategy<
  TData = Record<string, unknown>,
  TConfig extends BaseStrategyConfig = BaseStrategyConfig,
> {
  /** Strategy metadata (id, name, version, capabilities) */
  readonly metadata: VideoStrategyMetadata;
  /** Default configuration — can be overridden at call time */
  readonly defaultConfig: TConfig;

  /**
   * Discover candidate videos from the given card pool.
   * This is intentionally cheap: no rendering, no heavy I/O.
   * May return an empty array if no suitable candidates exist.
   */
  discoverCandidates(
    cards: StrategyCard[],
    context: StrategyContext,
    config?: Partial<TConfig>
  ): Promise<VideoCandidate<TData>[]>;

  /**
   * Validate a candidate before committing to rendering.
   * Called after discovery; a failed validation causes the candidate to be
   * skipped (not the entire run).
   */
  validateCandidate(
    candidate: VideoCandidate<TData>,
    context?: StrategyContext
  ): CandidateValidationResult;

  /**
   * Convert a valid candidate into a renderer-ready VideoPlan.
   * This is where strategy-specific scene composition happens.
   */
  buildVideoPlan(
    candidate: VideoCandidate<TData>,
    context: StrategyContext,
    config?: Partial<TConfig>
  ): VideoPlan;

  /**
   * Optional: prepare resources needed across multiple calls in a batch.
   * Called once before discoverCandidates in batch mode.
   */
  prepare?(context: StrategyContext): Promise<void>;

  /**
   * Optional: release resources after a batch run.
   */
  cleanup?(): Promise<void>;
}

// ─── Batch Generation Request / Result ───────────────────────────────────────

export interface BatchGenerateOptions<TConfig extends BaseStrategyConfig = BaseStrategyConfig> {
  strategyId: string;
  /** Maximum candidates to discover */
  discoverLimit: number;
  /** How many of the top candidates to actually build plans for */
  planLimit: number;
  context: StrategyContext;
  config?: Partial<TConfig>;
  /** Fingerprints of recently generated candidates to exclude */
  recentFingerprints?: string[];
}

export interface BatchGenerateResult<TData = Record<string, unknown>> {
  strategyId: string;
  /** All discovered candidates (pre-filtering) */
  candidates: VideoCandidate<TData>[];
  /** Candidates that passed validation */
  validCandidates: VideoCandidate<TData>[];
  /** Plans built from the top valid candidates */
  plans: VideoPlan[];
  /** Structured log of the run */
  log: BatchRunLog;
}

export interface BatchRunLog {
  strategyId: string;
  discoveredCount: number;
  filteredCount: number;
  validationFailures: Array<{ fingerprint: string; reason: string }>;
  duplicatesExcluded: number;
  plansBuilt: number;
  errors: string[];
}
