/**
 * P1P1 Content Generator
 *
 * Generates "Pack 1 Pick 1" scenarios from a pool of cards.
 * Supports automatic (scored) and manual selection modes.
 *
 * This generator is decoupled from templates and renderers.
 * It produces a VideoComposition that any compatible template can render.
 */

import {
  type CompositionCard,
  type CompositionContent,
  type ContentGenerator,
  type ContentGeneratorResult,
  type GenerationMetadata,
  type GeneratorContext,
  type VideoComposition,
  P1P1ContentSchema,
  VideoCompositionSchema,
  type P1P1Content,
  cardSetFingerprint,
  DEFAULT_SHORT_FORMAT,
  ContentTypeSchema,
} from "./index";

const GENERATOR_VERSION = "p1p1-generator-v1";
const CONTENT_TYPE = "p1p1" as const;

// ─── Scoring Helpers ──────────────────────────────────────────────────────────

/**
 * Compute a rough power-level proxy from card attributes.
 * This is a lightweight heuristic used when the full MTG analysis API
 * is unavailable. It considers rarity, CMC, and card type.
 * The actual MTG analysis scores (from packages/mtg-scoring) are preferred
 * when available via context.
 */
function heuristicCardScore(card: CompositionCard): number {
  let score = 50; // baseline

  // Rarity adjustment
  const rarityBonus: Record<string, number> = {
    mythic: 20,
    rare: 12,
    uncommon: 4,
    common: 0,
    special: 8,
    bonus: 8,
  };
  score += rarityBonus[card.rarity.toLowerCase()] ?? 0;

  // CMC sweet spot (3-4 is "efficient")
  const cmc = card.cmc;
  if (cmc >= 1 && cmc <= 2) score += 8;
  else if (cmc >= 3 && cmc <= 4) score += 5;
  else if (cmc >= 5) score -= (cmc - 4) * 3;

  // Color-identity breadth bonus (more colors = more interesting)
  score += Math.min(card.colorIdentity.length * 2, 6);

  // Presence of useful card types
  const typeLower = card.type.toLowerCase();
  if (typeLower.includes("instant")) score += 4;
  if (typeLower.includes("planeswalker")) score += 8;
  if (typeLower.includes("creature")) score += 2;

  return Math.max(0, Math.min(100, score));
}

/**
 * Compute interestingness of a card set.
 * A scenario is interesting when the scores are close together (competitive),
 * the colors are diverse, and multiple card types are present.
 */
function computeInterestingness(
  cards: CompositionCard[],
  scores: number[]
): number {
  if (scores.length < 2) return 0;

  const sorted = [...scores].sort((a, b) => b - a);
  const max = sorted[0];
  const min = sorted[sorted.length - 1];
  const spread = max - min;

  // Low spread (< 15 points) = very competitive = high interestingness
  const competitivenessScore = Math.max(0, 100 - spread * 2.5);

  // Color diversity bonus
  const colorSet = new Set(cards.flatMap((c) => c.colorIdentity));
  const colorDiversityScore = Math.min(colorSet.size * 12, 40);

  // Type diversity (creature vs non-creature mix)
  const hasCreature = cards.some((c) =>
    c.type.toLowerCase().includes("creature")
  );
  const hasNonCreature = cards.some(
    (c) => !c.type.toLowerCase().includes("creature") && !c.type.toLowerCase().includes("land")
  );
  const typeDiversityScore = hasCreature && hasNonCreature ? 15 : 0;

  return Math.min(
    100,
    competitivenessScore * 0.6 + colorDiversityScore * 0.25 + typeDiversityScore * 0.15
  );
}

/**
 * Fisher-Yates shuffle with optional seed (simple deterministic LCG).
 */
function shuffleCards<T>(cards: T[], seed?: string): T[] {
  const arr = [...cards];
  let rng: () => number;

  if (seed) {
    let s = seed
      .split("")
      .reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) >>> 0, 0);
    rng = () => {
      s = ((s * 1664525) + 1013904223) >>> 0;
      return s / 0x100000000;
    };
  } else {
    rng = Math.random;
  }

  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ─── Candidate Selection ──────────────────────────────────────────────────────

interface ScoredCard {
  card: CompositionCard;
  score: number;
}

/**
 * Select a diverse, interesting set of N candidates from a card pool.
 *
 * Algorithm:
 * 1. Score all candidate cards.
 * 2. From the top 30 scored cards, attempt to select a diverse set
 *    that maximizes interestingness (competitive scores + color diversity).
 * 3. If not enough high-scoring cards, fall back to random selection.
 */
function selectInterestingCandidates(
  pool: CompositionCard[],
  count: number,
  seed?: string
): { cards: CompositionCard[]; scores: ScoredCard[] } {
  if (pool.length <= count) {
    const scores = pool.map((c) => ({ card: c, score: heuristicCardScore(c) }));
    return { cards: pool, scores };
  }

  // Score every card
  const scored: ScoredCard[] = pool.map((c) => ({
    card: c,
    score: heuristicCardScore(c),
  }));

  // Take top 40 candidates (or all if pool is small)
  const topN = Math.min(40, pool.length);
  const top = [...scored].sort((a, b) => b.score - a.score).slice(0, topN);

  // Try to build diverse selection: maximize color uniqueness and competitive scoring
  let best: ScoredCard[] = [];
  let bestInterestingness = -1;

  // Run multiple random selections from top pool and pick the most interesting
  const iterations = Math.min(20, topN);
  for (let i = 0; i < iterations; i++) {
    const shuffled = shuffleCards(top, seed ? `${seed}-${i}` : undefined);
    const selected = shuffled.slice(0, count);

    // Diversity boost: prefer selections with multiple colors
    const colorsSeen = new Set<string>();
    const diverse = [...selected];

    for (const entry of diverse) {
      for (const c of entry.card.colorIdentity) colorsSeen.add(c);
    }

    const interestingness = computeInterestingness(
      selected.map((s) => s.card),
      selected.map((s) => s.score)
    );

    if (interestingness > bestInterestingness) {
      bestInterestingness = interestingness;
      best = selected;
    }
  }

  if (best.length < count) {
    // Fallback: just take top scored
    best = top.slice(0, count);
  }

  return {
    cards: best.map((b) => b.card),
    scores: best,
  };
}

// ─── P1P1 Generator ───────────────────────────────────────────────────────────

export interface P1P1GeneratorOptions {
  /** Number of candidate cards to show (default: 4) */
  candidateCount?: number;
  /** Optional random seed for reproducibility */
  seed?: string;
  /** Headline override */
  headline?: string;
  /** CTA override */
  callToAction?: string;
  /** Whether to emit prefer pick data (requires scores) */
  includePreferredPick?: boolean;
}

class P1P1Generator
  implements ContentGenerator<Extract<CompositionContent, { type: "p1p1" }>>
{
  readonly type = CONTENT_TYPE;
  readonly generatorVersion = GENERATOR_VERSION;

  async generateAutomatic(
    cards: CompositionCard[],
    options: P1P1GeneratorOptions,
    context?: GeneratorContext
  ): Promise<
    ContentGeneratorResult<Extract<CompositionContent, { type: "p1p1" }>>
  > {
    const count = options.candidateCount ?? 4;
    const seed = options.seed ?? String(Date.now());

    if (cards.length < count) {
      throw new Error(
        `Need at least ${count} cards to generate a P1P1 scenario, got ${cards.length}`
      );
    }

    const { cards: selected, scores } = selectInterestingCandidates(
      cards,
      count,
      seed
    );

    const allScores = scores.map((s) => s.score);
    const interestingness = computeInterestingness(selected, allScores);

    // Identify preferred card (highest heuristic score)
    const topScore = scores.reduce(
      (best, s) => (s.score > best.score ? s : best),
      scores[0]
    );

    const contentData: P1P1Content = {
      cards: selected,
      headline: options.headline ?? "WHAT'S YOUR P1P1?",
      callToAction: options.callToAction ?? "COMMENT YOUR PICK",
      preferredCardId: options.includePreferredPick
        ? topScore.card.scryfallId
        : undefined,
      revealPreferred: false,
    };

    // Validate
    const parsed = P1P1ContentSchema.safeParse(contentData);
    if (!parsed.success) {
      throw new Error(`P1P1 content validation failed: ${parsed.error.message}`);
    }

    const metadata: GenerationMetadata = {
      generatorType: CONTENT_TYPE,
      generatorVersion: GENERATOR_VERSION,
      mode: "automatic",
      context: context
        ? {
            cubeId: context.cubeId,
            cubeName: context.cubeName,
            deckId: context.deckId,
            setId: context.setId,
            format: context.format,
          }
        : undefined,
      cardScores: scores.map((s) => ({
        scryfallId: s.card.scryfallId,
        score: s.score,
        rank: null,
        signals: undefined,
      })),
      scenarioInterestingness: interestingness,
      seed,
      generatedAt: new Date().toISOString(),
      candidateFingerprint: cardSetFingerprint(selected.map((c) => c.scryfallId)),
    };

    return {
      content: { type: "p1p1", data: parsed.data },
      metadata,
    };
  }

  buildComposition(
    content: Extract<CompositionContent, { type: "p1p1" }>,
    templateId: string,
    templateOptions?: Record<string, unknown>,
    _metadata?: GenerationMetadata
  ): VideoComposition {
    const cardCount = content.data.cards.length;

    // Build default P1P1 timeline:
    //   0-2s:   intro
    //   2s + N*2s:  card reveals
    //   +3s:   all cards
    //   +3s:   CTA
    const introDuration = 2;
    const revealDuration = 2;
    const allCardsDuration = 3;
    const ctaDuration = 3;

    const scenes = [];
    let t = 0;

    // Scene: intro
    scenes.push({
      id: "scene-intro",
      type: "intro" as const,
      start: t,
      duration: introDuration,
    });
    t += introDuration;

    // Scenes: card reveals
    for (let i = 0; i < cardCount; i++) {
      scenes.push({
        id: `scene-card-${i}`,
        type: "card_reveal" as const,
        start: t,
        duration: revealDuration,
        cardIndices: [i],
        data: { pickNumber: i + 1, totalCards: cardCount },
      });
      t += revealDuration;
    }

    // Scene: all cards
    scenes.push({
      id: "scene-all-cards",
      type: "multi_card" as const,
      start: t,
      duration: allCardsDuration,
      cardIndices: content.data.cards.map((_, i) => i),
    });
    t += allCardsDuration;

    // Scene: CTA
    scenes.push({
      id: "scene-cta",
      type: "call_to_action" as const,
      start: t,
      duration: ctaDuration,
    });
    t += ctaDuration;

    const totalDuration = t;

    const composition: VideoComposition = {
      schemaVersion: 1,
      type: CONTENT_TYPE,
      templateId,
      templateOptions,
      format: DEFAULT_SHORT_FORMAT,
      duration: totalDuration,
      scenes,
      content,
      audio: [],
      status: "draft",
    };

    // Validate with Zod
    const parsed = VideoCompositionSchema.safeParse(composition);
    if (!parsed.success) {
      throw new Error(
        `buildComposition produced invalid composition: ${parsed.error.message}`
      );
    }

    return parsed.data;
  }

  validate(content: Extract<CompositionContent, { type: "p1p1" }>): string | null {
    const result = P1P1ContentSchema.safeParse(content.data);
    if (!result.success) return result.error.message;
    if (result.data.cards.length < 2) return "P1P1 requires at least 2 cards";
    const ids = result.data.cards.map((c) => c.scryfallId);
    if (new Set(ids).size !== ids.length) return "Duplicate cards detected";
    return null;
  }
}

export const p1p1Generator = new P1P1Generator();

// ─── Batch Generation ─────────────────────────────────────────────────────────

export interface BatchP1P1Options extends P1P1GeneratorOptions {
  count: number;
  /** Deduplicate by card fingerprint */
  deduplicate?: boolean;
}

/**
 * Generate multiple P1P1 scenarios from a card pool.
 * Supports deduplication by card combination.
 * Suitable for scheduled/programmatic batch generation.
 */
export async function generateBatchP1P1(
  cards: CompositionCard[],
  options: BatchP1P1Options,
  context?: GeneratorContext
): Promise<
  Array<{
    content: Extract<CompositionContent, { type: "p1p1" }>;
    metadata: GenerationMetadata;
  }>
> {
  const results: Array<{
    content: Extract<CompositionContent, { type: "p1p1" }>;
    metadata: GenerationMetadata;
  }> = [];
  const seenFingerprints = new Set<string>();

  for (let i = 0; i < options.count; i++) {
    const seed = options.seed ? `${options.seed}-batch-${i}` : String(Date.now() + i);
    const result = await p1p1Generator.generateAutomatic(
      cards,
      { ...options, seed },
      context
    );

    if (options.deduplicate !== false) {
      const fp = result.metadata.candidateFingerprint;
      if (fp && seenFingerprints.has(fp)) continue;
      if (fp) seenFingerprints.add(fp);
    }

    results.push(result);
  }

  return results;
}

// ─── Type re-export ───────────────────────────────────────────────────────────

export type { GenerationMetadata };
