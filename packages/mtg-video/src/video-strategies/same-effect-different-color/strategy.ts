/**
 * Same Effect, Different Color — Strategy
 *
 * Find cards in different colors that perform similar functional roles.
 * Heavily leverages keyword similarity and role detection.
 *
 * Video flow:
 *   1. Hook: "SAME EFFECT. DIFFERENT COLOR."
 *   2. Original card
 *   3. "Need this effect in BLACK?" (or configured target color)
 *   4. Transition
 *   5. Alternative card reveal
 *   6. Shared effects highlighted
 *   7. CTA: "Which version do you prefer?"
 */

import type {
  VideoStrategy,
  VideoStrategyMetadata,
  VideoCandidate,
  VideoPlan,
  StrategyCard,
  StrategyContext,
  CandidateValidationResult,
} from "../base/types";
import { DEFAULT_BASE_STRATEGY_CONFIG } from "../base/types";
import {
  hookScene,
  cardRevealScene,
  cardPairScene,
  questionScene,
  reasonListScene,
  ctaScene,
} from "../base/scenes";
import {
  isLand,
  keywordSimilarity,
  detectAllRoles,
  differentColor,
  isWithinPriceBounds,
} from "../base/card-analysis";
import { buildCandidateFingerprint } from "../base/fingerprint";
import { seededShuffle, namespacedSeed } from "../base/seeded-rng";

// ─── Config ───────────────────────────────────────────────────────────────────

export interface SameEffectDifferentColorConfig {
  enabled: boolean;
  minimumScore: number;
  minimumPrice: number;
  maximumPrice: number;
  excludedCards: string[];
  excludedSets: string[];
  durationTarget: number;
  duplicateCooldownDays: number;
  /** Minimum keyword similarity to consider the effect "the same" (0–1) */
  minimumEffectSimilarity: number;
  /** Optional: source color to use (e.g. ["R"]). Empty = any color. */
  sourceColors: string[];
  /** Optional: target color (e.g. ["B"]). Empty = any different color. */
  targetColors: string[];
}

export const DEFAULT_CONFIG: SameEffectDifferentColorConfig = {
  ...DEFAULT_BASE_STRATEGY_CONFIG,
  minimumEffectSimilarity: 0.3,
  sourceColors: [],
  targetColors: [],
};

// ─── Candidate Data ───────────────────────────────────────────────────────────

export interface SameEffectDifferentColorData {
  originalCard: StrategyCard;
  alternativeCard: StrategyCard;
  sourceColor: string;
  targetColor: string;
  sharedEffects: string[];
  effectSimilarity: number;
  reasons: string[];
}

// ─── Strategy ID ──────────────────────────────────────────────────────────────

const STRATEGY_ID = "same-effect-different-color";
const STRATEGY_VERSION = 1;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function colorLabel(colors: string[]): string {
  const colorNames: Record<string, string> = {
    W: "WHITE", U: "BLUE", B: "BLACK", R: "RED", G: "GREEN",
  };
  if (colors.length === 0) return "COLORLESS";
  return colors.map((c) => colorNames[c] ?? c).join("/");
}

// ─── Strategy ─────────────────────────────────────────────────────────────────

class SameEffectDifferentColorStrategy
  implements VideoStrategy<SameEffectDifferentColorData, SameEffectDifferentColorConfig>
{
  readonly metadata: VideoStrategyMetadata = {
    id: STRATEGY_ID,
    name: "Same Effect, Different Color",
    description: "Find cards in different colors that perform the same functional role.",
    version: STRATEGY_VERSION,
    supportsBatch: true,
    supportsCardInput: true,
    supportsCubeInput: true,
  };

  readonly defaultConfig = DEFAULT_CONFIG;

  async discoverCandidates(
    cards: StrategyCard[],
    context: StrategyContext,
    config?: Partial<SameEffectDifferentColorConfig>
  ): Promise<VideoCandidate<SameEffectDifferentColorData>[]> {
    const cfg = { ...this.defaultConfig, ...config };
    if (!cfg.enabled) return [];

    const seed = context.seed ?? `${STRATEGY_ID}-${Date.now()}`;

    // Apply color filters if configured
    const pool = cards.filter((c) => {
      if (isLand(c)) return false;
      if (cfg.excludedCards.includes(c.scryfallId)) return false;
      if (cfg.excludedSets.includes(c.set)) return false;
      if (!isWithinPriceBounds(c, cfg.minimumPrice, cfg.maximumPrice)) return false;
      if (cfg.sourceColors.length > 0) {
        const hasSourceColor = cfg.sourceColors.some((sc) =>
          c.colorIdentity.includes(sc)
        );
        // sourceColors filter applied to originals — keep all for the general pool
      }
      return true;
    });

    if (pool.length < 2) return [];

    const shuffled = seededShuffle(pool, namespacedSeed(seed, STRATEGY_ID));
    const candidates: VideoCandidate<SameEffectDifferentColorData>[] = [];
    const seenFingerprints = new Set<string>();
    const sampleSize = Math.min(40, shuffled.length);

    for (let i = 0; i < sampleSize; i++) {
      const original = shuffled[i]!;

      // Apply source color filter to the original if configured
      if (
        cfg.sourceColors.length > 0 &&
        !cfg.sourceColors.some((sc) => original.colorIdentity.includes(sc))
      ) {
        continue;
      }

      const originalRoles = detectAllRoles(original);
      if (originalRoles.length === 0) continue;

      // Find cards with different color that have high keyword similarity
      const alternatives = shuffled
        .filter((c) => {
          if (c.scryfallId === original.scryfallId) return false;
          if (!differentColor(original, c)) return false;
          if (cfg.targetColors.length > 0) {
            return cfg.targetColors.some((tc) => c.colorIdentity.includes(tc));
          }
          return true;
        })
        .map((c) => ({
          card: c,
          similarity: keywordSimilarity(original, c),
          sharedRoles: detectAllRoles(c).filter((r) => originalRoles.includes(r)),
        }))
        .filter((r) => r.similarity >= cfg.minimumEffectSimilarity)
        .sort((a, b) => b.similarity - a.similarity);

      if (alternatives.length === 0) continue;

      const best = alternatives[0]!;
      const srcColor = colorLabel(original.colorIdentity);
      const tgtColor = colorLabel(best.card.colorIdentity);

      const fingerprint = buildCandidateFingerprint(STRATEGY_ID, [
        original.scryfallId,
        best.card.scryfallId,
      ]);
      if (seenFingerprints.has(fingerprint)) continue;
      seenFingerprints.add(fingerprint);

      const overallScore = Math.min(
        1,
        best.similarity * 0.7 + Math.min(best.sharedRoles.length / 3, 1) * 0.3
      );

      if (overallScore < cfg.minimumScore) continue;

      const reasons = [
        `Both cards ${best.sharedRoles[0] ? `have the same ${best.sharedRoles[0]} effect` : "perform a similar role"}`,
        `${original.name} is ${srcColor}, ${best.card.name} is ${tgtColor}`,
        best.similarity > 0.5 ? `High effect overlap (${Math.round(best.similarity * 100)}%)` : undefined,
      ].filter((r): r is string => Boolean(r));

      candidates.push({
        strategyId: STRATEGY_ID,
        primaryCards: [original],
        secondaryCards: [best.card],
        score: overallScore,
        reason: reasons[0] ?? `${best.card.name} fills the same role in a different color`,
        factors: {
          effectSimilarity: best.similarity,
          sharedRoleCount: Math.min(best.sharedRoles.length / 3, 1),
        },
        data: {
          originalCard: original,
          alternativeCard: best.card,
          sourceColor: srcColor,
          targetColor: tgtColor,
          sharedEffects: best.sharedRoles,
          effectSimilarity: best.similarity,
          reasons,
        },
        fingerprint,
      });
    }

    return candidates.sort((a, b) => b.score - a.score);
  }

  validateCandidate(
    candidate: VideoCandidate<SameEffectDifferentColorData>,
    _context?: StrategyContext
  ): CandidateValidationResult {
    const { originalCard, alternativeCard, effectSimilarity } = candidate.data;
    if (originalCard.scryfallId === alternativeCard.scryfallId) {
      return { valid: false, reason: "Original and alternative are the same card" };
    }
    if (effectSimilarity < 0.1) {
      return { valid: false, reason: "Effect similarity too low" };
    }
    return { valid: true };
  }

  buildVideoPlan(
    candidate: VideoCandidate<SameEffectDifferentColorData>,
    _context: StrategyContext
  ): VideoPlan {
    const { originalCard, alternativeCard, sourceColor, targetColor, sharedEffects, reasons } =
      candidate.data;
    const title = `Same Effect, Different Color: ${originalCard.name} → ${alternativeCard.name}`;

    const scenes = [
      hookScene("SAME EFFECT. DIFFERENT COLOR.", { durationSeconds: 2 }),
      cardRevealScene(originalCard, { label: sourceColor, durationSeconds: 2.5 }),
      questionScene(`Need this effect in ${targetColor}?`, { durationSeconds: 2 }),
      cardPairScene(originalCard, alternativeCard, { vsLabel: "→", durationSeconds: 3 }),
      reasonListScene(reasons, { durationSeconds: 3 }),
      ctaScene("Which version do you prefer?", {
        secondaryText: "Comment below 👇",
        durationSeconds: 3,
      }),
    ];

    return {
      strategyId: STRATEGY_ID,
      strategyVersion: STRATEGY_VERSION,
      title,
      scenes,
      metadata: {
        cards: [originalCard, alternativeCard],
        reason: candidate.reason,
        scores: candidate.factors,
        tags: ["mtg", "magicthegathering", "mtgcube", "deckbuilding", "coloridentity"],
        candidateFingerprint: candidate.fingerprint,
        sourceData: { sharedEffects },
        social: {
          hook: `Like this effect? Here's the ${targetColor} version.`,
          question: `${originalCard.name} vs ${alternativeCard.name} — which do you prefer?`,
          result: reasons[0],
        },
      },
    };
  }
}

export const sameEffectDifferentColorStrategy = new SameEffectDifferentColorStrategy();
