/**
 * @repo/mtg-video — MTG Short-Form Video Composition System
 *
 * Core types, interfaces, Zod schemas, and template/generator contracts.
 *
 * Architecture:
 *   Content Generator → VideoComposition → Template → Renderer → MP4
 *
 * Key design decisions:
 *   - Composition describes WHAT appears and WHEN, not HOW to render it.
 *   - Templates describe HOW scenes look (layout, animation, typography).
 *   - Content generators produce content and metadata; they don't know about rendering.
 *   - The renderer consumes a composition + resolved template to produce an MP4.
 *   - This separation allows multiple content types (P1P1, CardComparison, etc.)
 *     to share one rendering pipeline.
 */

import { z } from "zod";

// ─── Video Format ────────────────────────────────────────────────────────────

export const VideoFormatSchema = z.object({
  width: z.number().int().min(360).max(3840).default(1080),
  height: z.number().int().min(360).max(7680).default(1920),
  fps: z.number().int().min(1).max(120).default(30),
  codec: z.string().default("h264"),
  container: z.string().default("mp4"),
});
export type VideoFormat = z.infer<typeof VideoFormatSchema>;

export const DEFAULT_SHORT_FORMAT: VideoFormat = {
  width: 1080,
  height: 1920,
  fps: 30,
  codec: "h264",
  container: "mp4",
};

// ─── Element Types ────────────────────────────────────────────────────────────

export const ElementTypeSchema = z.enum([
  "card_image",
  "card_name",
  "text",
  "heading",
  "subheading",
  "background",
  "badge",
  "timer",
  "number",
  "icon",
  "logo",
  "divider",
  "shape",
  "gradient_overlay",
]);
export type ElementType = z.infer<typeof ElementTypeSchema>;

// ─── Animation ────────────────────────────────────────────────────────────────

export const AnimationNameSchema = z.enum([
  "fade_in",
  "fade_out",
  "slide_in_left",
  "slide_in_right",
  "slide_in_up",
  "slide_in_down",
  "slide_out_left",
  "slide_out_right",
  "slide_out_up",
  "slide_out_down",
  "scale_in",
  "scale_out",
  "card_flip",
  "card_float",
  "stagger_in",
  "countdown_pulse",
  "none",
]);
export type AnimationName = z.infer<typeof AnimationNameSchema>;

export const AnimationSchema = z.object({
  name: AnimationNameSchema,
  duration: z.number().min(0).default(0.3), // seconds
  delay: z.number().min(0).default(0),      // seconds
  easing: z.string().default("ease-out"),
});
export type Animation = z.infer<typeof AnimationSchema>;

// ─── Scene Types ──────────────────────────────────────────────────────────────

export const SceneTypeSchema = z.enum([
  "intro",
  "card_reveal",
  "multi_card",
  "countdown",
  "final_choice",
  "call_to_action",
  "answer_reveal",
  "transition",
]);
export type SceneType = z.infer<typeof SceneTypeSchema>;

// ─── Scene Definition ─────────────────────────────────────────────────────────
//
// A scene is a time-bounded segment of the video.
// Scenes are ordered and must produce a contiguous timeline.

export const SceneSchema = z.object({
  id: z.string(),
  type: SceneTypeSchema,
  /** Start time in seconds from video start */
  start: z.number().min(0),
  /** Duration in seconds */
  duration: z.number().min(0.1),
  /** Template-provided layout hints, serialized as JSON-safe object */
  layout: z.record(z.unknown()).optional(),
  /** Which card indices from composition.content.cards are shown (0-based) */
  cardIndices: z.array(z.number().int().min(0)).optional(),
  /** Arbitrary scene-level data for template use */
  data: z.record(z.unknown()).optional(),
});
export type Scene = z.infer<typeof SceneSchema>;

// ─── Audio Track ─────────────────────────────────────────────────────────────

export const AudioTrackSchema = z.object({
  type: z.enum(["music", "sfx", "voiceover"]),
  /** Asset key relative to the audio asset path — never a raw file path */
  assetKey: z.string().optional(),
  volume: z.number().min(0).max(1).default(0.5),
  fadeIn: z.number().min(0).default(0),
  fadeOut: z.number().min(0).default(0),
});
export type AudioTrack = z.infer<typeof AudioTrackSchema>;

// ─── Composition Content Types ────────────────────────────────────────────────

/**
 * A card reference in a composition.
 * Snapshot of card data at composition-creation time to ensure reproducibility.
 */
export const CompositionCardSchema = z.object({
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
  /** Price at composition time (USD) */
  priceUsd: z.number().nullable().optional(),
});
export type CompositionCard = z.infer<typeof CompositionCardSchema>;

// ─── P1P1 Content ─────────────────────────────────────────────────────────────

export const P1P1ContentSchema = z.object({
  cards: z.array(CompositionCardSchema).min(2).max(8),
  headline: z.string().max(80).default("WHAT'S YOUR P1P1?"),
  subheadline: z.string().max(120).optional(),
  callToAction: z.string().max(120).default("COMMENT YOUR PICK"),
  /** The "correct" / system-preferred card, if available */
  preferredCardId: z.string().optional(),
  preferredExplanation: z.string().max(500).optional(),
  /** Whether to reveal the preferred card in the video */
  revealPreferred: z.boolean().default(false),
});
export type P1P1Content = z.infer<typeof P1P1ContentSchema>;

// ─── Content Type Union ───────────────────────────────────────────────────────
//
// As new content types are added (CardComparison, PriceGuess, etc.) they go here.

export const ContentTypeSchema = z.enum([
  "p1p1",
  "card_comparison",
  "upgrade_or_downgrade",
  "guess_the_price",
  "guess_the_card",
  "top_cards",
  "cube_decision",
  "would_you_cut",
  "would_you_swap",
]);
export type ContentType = z.infer<typeof ContentTypeSchema>;

// Content union — discriminated by the composition's type field
export const CompositionContentSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("p1p1"), data: P1P1ContentSchema }),
  // Future: z.object({ type: z.literal("card_comparison"), data: CardComparisonContentSchema }),
]);
export type CompositionContent = z.infer<typeof CompositionContentSchema>;

// ─── Video Composition ────────────────────────────────────────────────────────

export const CompositionStatusSchema = z.enum(["draft", "ready", "archived"]);
export type CompositionStatus = z.infer<typeof CompositionStatusSchema>;

export const VideoCompositionSchema = z.object({
  /** Internal composition schema version for migration safety */
  schemaVersion: z.number().int().min(1).default(1),
  /** Identifies the content generator type */
  type: ContentTypeSchema,
  /** The template identifier used for rendering */
  templateId: z.string(),
  /** Template-level configuration overrides */
  templateOptions: z.record(z.unknown()).optional(),
  /** Video output format */
  format: VideoFormatSchema.default(DEFAULT_SHORT_FORMAT),
  /** Total video duration in seconds */
  duration: z.number().min(1).max(300),
  /** Ordered scenes making up the video */
  scenes: z.array(SceneSchema).min(1),
  /** The typed content payload */
  content: CompositionContentSchema,
  /** Optional audio tracks */
  audio: z.array(AudioTrackSchema).default([]),
  /** Composition lifecycle status */
  status: CompositionStatusSchema.default("draft"),
  /** Branding configuration */
  branding: z
    .object({
      siteName: z.string().optional(),
      logoUrl: z.string().optional(),
      domainLabel: z.string().optional(),
    })
    .optional(),
});
export type VideoComposition = z.infer<typeof VideoCompositionSchema>;

// ─── Generation Metadata ──────────────────────────────────────────────────────
//
// Automatically generated compositions preserve generation metadata
// for future analysis and algorithm comparison.

export const GenerationMetadataSchema = z.object({
  generatorType: z.string(),
  generatorVersion: z.string(),
  mode: z.enum(["automatic", "manual", "hybrid"]),
  /** Cube/deck/set context used for generation */
  context: z
    .object({
      cubeId: z.string().optional(),
      cubeName: z.string().optional(),
      deckId: z.string().optional(),
      setId: z.string().optional(),
      format: z.string().optional(),
    })
    .optional(),
  /** Per-card scoring signals captured at generation time */
  cardScores: z
    .array(
      z.object({
        scryfallId: z.string(),
        score: z.number().nullable(),
        rank: z.number().nullable(),
        signals: z.record(z.number()).optional(),
      })
    )
    .optional(),
  /** How interesting this scenario is (0-100). Higher = more competitive choices. */
  scenarioInterestingness: z.number().min(0).max(100).optional(),
  /** Random seed used for reproducibility */
  seed: z.string().optional(),
  /** ISO timestamp of generation */
  generatedAt: z.string(),
  /** Cards considered but not selected (for duplicate detection) */
  candidateFingerprint: z.string().optional(),
});
export type GenerationMetadata = z.infer<typeof GenerationMetadataSchema>;

// ─── Render Status ────────────────────────────────────────────────────────────

export const RenderStatusSchema = z.enum([
  "PENDING",
  "RUNNING",
  "COMPLETED",
  "FAILED",
]);
export type RenderStatus = z.infer<typeof RenderStatusSchema>;

export const RenderProgressStageSchema = z.enum([
  "queued",
  "preparing_assets",
  "rendering_scenes",
  "encoding_video",
  "finalizing",
  "completed",
  "failed",
]);
export type RenderProgressStage = z.infer<typeof RenderProgressStageSchema>;

// ─── Template Contract ────────────────────────────────────────────────────────
//
// Templates are pure functions over a VideoComposition that produce
// renderer-ready scene instructions. They do not perform I/O.

export interface VideoTemplate {
  readonly id: string;
  readonly version: number;
  /** Content types this template can render */
  readonly supportedContentTypes: ContentType[];
  /**
   * Build ordered scenes from composition content.
   * Called by both the browser preview and the server renderer.
   * Must be side-effect-free.
   */
  buildScenes(composition: VideoComposition): Scene[];
  /**
   * Validate template-specific options.
   * Returns null if valid, or an error message string.
   */
  validateOptions(options: Record<string, unknown>): string | null;
  /** Human-readable name */
  readonly name: string;
  readonly description: string;
  /** Configurable defaults for template options */
  readonly defaultOptions: Record<string, unknown>;
}

// ─── Content Generator Contract ───────────────────────────────────────────────

export interface GeneratorContext {
  cubeId?: string;
  cubeName?: string;
  deckId?: string;
  setId?: string;
  format?: string;
}

export interface ContentGeneratorResult<T> {
  content: T;
  metadata: GenerationMetadata;
}

/**
 * Content generators produce typed content and generation metadata.
 * They are decoupled from templates and rendering.
 */
export interface ContentGenerator<T extends CompositionContent> {
  readonly type: ContentType;
  readonly generatorVersion: string;

  /**
   * Generate content automatically given available context and cards.
   */
  generateAutomatic(
    cards: CompositionCard[],
    options: Record<string, unknown>,
    context?: GeneratorContext
  ): Promise<ContentGeneratorResult<T>>;

  /**
   * Build a composition from already-selected content + a template.
   * Called after manual selection or after automatic generation.
   */
  buildComposition(
    content: T,
    templateId: string,
    templateOptions?: Record<string, unknown>,
    metadata?: GenerationMetadata
  ): VideoComposition;

  /**
   * Validate that the content is complete and renderable.
   * Returns null if valid, or an error message.
   */
  validate(content: T): string | null;
}

// ─── Template Registry ────────────────────────────────────────────────────────

const _templateRegistry = new Map<string, VideoTemplate>();

export function registerTemplate(template: VideoTemplate): void {
  _templateRegistry.set(template.id, template);
}

export function getTemplate(id: string): VideoTemplate | undefined {
  return _templateRegistry.get(id);
}

export function listTemplates(): VideoTemplate[] {
  return Array.from(_templateRegistry.values());
}

export function listTemplatesForContentType(
  contentType: ContentType
): VideoTemplate[] {
  return Array.from(_templateRegistry.values()).filter((t) =>
    t.supportedContentTypes.includes(contentType)
  );
}

// ─── Generator Registry ───────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const _generatorRegistry = new Map<string, ContentGenerator<any>>();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function registerGenerator(generator: ContentGenerator<any>): void {
  _generatorRegistry.set(generator.type, generator);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getGenerator(type: ContentType): ContentGenerator<any> | undefined {
  return _generatorRegistry.get(type);
}

// ─── Composition Validation ───────────────────────────────────────────────────

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateComposition(
  composition: VideoComposition
): ValidationResult {
  const errors: string[] = [];

  // Schema version
  if (composition.schemaVersion !== 1) {
    errors.push(`Unsupported schema version: ${composition.schemaVersion}`);
  }

  // Template exists
  const template = getTemplate(composition.templateId);
  if (!template) {
    errors.push(`Template not found: ${composition.templateId}`);
  } else {
    // Template supports content type
    if (!template.supportedContentTypes.includes(composition.type)) {
      errors.push(
        `Template ${composition.templateId} does not support content type ${composition.type}`
      );
    }
    // Template options valid
    if (composition.templateOptions) {
      const optErr = template.validateOptions(composition.templateOptions);
      if (optErr) errors.push(`Template options invalid: ${optErr}`);
    }
  }

  // Scenes
  if (composition.scenes.length === 0) {
    errors.push("Composition has no scenes");
  }

  // Scene timing
  let expectedStart = 0;
  for (const scene of composition.scenes) {
    if (scene.start < expectedStart - 0.001) {
      errors.push(
        `Scene ${scene.id} starts at ${scene.start}s but previous scene ends at ${expectedStart}s`
      );
    }
    if (scene.duration <= 0) {
      errors.push(`Scene ${scene.id} has invalid duration: ${scene.duration}`);
    }
    expectedStart = scene.start + scene.duration;
  }

  // Duration matches timeline
  const timelineDuration = composition.scenes.reduce(
    (max, s) => Math.max(max, s.start + s.duration),
    0
  );
  if (Math.abs(timelineDuration - composition.duration) > 0.5) {
    errors.push(
      `Declared duration ${composition.duration}s does not match timeline ${timelineDuration.toFixed(2)}s`
    );
  }

  // Content type specific
  if (composition.content.type === "p1p1") {
    const { cards } = composition.content.data;
    if (cards.length < 2) {
      errors.push("P1P1 requires at least 2 cards");
    }
    if (cards.length > 8) {
      errors.push("P1P1 supports at most 8 cards");
    }
    // No duplicate cards
    const ids = cards.map((c) => c.scryfallId);
    const unique = new Set(ids);
    if (unique.size !== ids.length) {
      errors.push("Duplicate cards detected in P1P1 composition");
    }
  }

  return { valid: errors.length === 0, errors };
}

// ─── Scene Helpers ────────────────────────────────────────────────────────────

export function totalDuration(scenes: Scene[]): number {
  return scenes.reduce((max, s) => Math.max(max, s.start + s.duration), 0);
}

export function makeScene(
  id: string,
  type: SceneType,
  start: number,
  duration: number,
  extras?: Partial<Omit<Scene, "id" | "type" | "start" | "duration">>
): Scene {
  return { id, type, start, duration, ...extras };
}

// ─── Duplicate Detection ──────────────────────────────────────────────────────

/**
 * Produce a canonical fingerprint for a set of card IDs.
 * Ignores order: [A,B,C,D] and [D,C,B,A] produce the same fingerprint.
 */
export function cardSetFingerprint(scryfallIds: string[]): string {
  return [...scryfallIds].sort().join("|");
}

// ─── Video Strategy System ────────────────────────────────────────────────────
//
// The strategy layer sits above the composition system.
// Strategies produce VideoPlan objects; the renderer converts them to VideoCompositions.
//
// Import "@repo/mtg-video/video-strategies" to load and register all built-in strategies.
// Import "@repo/mtg-video/video-strategies/base" for just the types/registry.
//
// Example:
//   import { getVideoStrategy, listVideoStrategies } from "@repo/mtg-video/video-strategies/base";
//   import "@repo/mtg-video/video-strategies"; // registers all 7 strategies
export { p1p1DefaultTemplate } from "./p1p1-default-template";
