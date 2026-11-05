/**
 * Hidden Gem — Strategy
 *
 * Find cards that the system considers strong but which appear underplayed
 * or overlooked relative to comparable cards. Data-driven.
 *
 * hiddenGemScore = cardQuality × underplayedFactor × confidence
 *
 * Video flow:
 *   1. Hook: "HIDDEN GEM"
 *   2. Card reveal
 *   3. "Why isn't this played more?"
 *   4. Relevant stats (power score, usage proxy)
 *   5. Comparison against a more popular card
 *   6. CTA: "Would you run it?"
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
  statRevealScene,
  questionScene,
  reasonListScene,
  ctaScene,
} from "../base/scenes";
import {
  isLand,
  heuristicPowerScore,
  popularityProxy,
  hiddenGemScore,
  isWithinPriceBounds,
  replacementScore,
} from "../base/card-analysis";
import { buildCandidateFingerprint } from "../base/fingerprint";
import { seededShuffle, namespacedSeed } from "../base/seeded-rng";

// ─── Config ───────────────────────────────────────────────────────────────────

export interface HiddenGemConfig {
  enabled: boolean;
  minimumScore: number;
  minimumPrice: number;
  maximumPrice: number;
  excludedCards: string[];
  excludedSets: string[];
  durationTarget: number;
  duplicateCooldownDays: number;
  /** Minimum hidden gem score (0–1) */
  minimumHiddenGemScore: number;
  /** Minimum power score (0–100) to be considered strong */
  minimumPowerScore: number;
  /** Maximum popularity proxy (0–100). Lower = more hidden. */
  maximumPopularity: number;
}

export const DEFAULT_CONFIG: HiddenGemConfig = {
  ...DEFAULT_BASE_STRATEGY_CONFIG,
  minimumScore: 0.55,
  minimumHiddenGemScore: 0.35,
  minimumPowerScore: 55,
  maximumPopularity: 45,
};

// ─── Candidate Data ───────────────────────────────────────────────────────────

export interface HiddenGemData {
  card: StrategyCard;
  hiddenGemScore: number;
  qualityScore: number;
  usageProxy: number;
  comparisonCard: StrategyCard | null;
  reasons: string[];
}

// ─── Strategy ID ──────────────────────────────────────────────────────────────

const STRATEGY_ID = "hidden-gem";
const STRATEGY_VERSION = 1;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildGemReasons(card: StrategyCard, qualityScore: number, usageProxy: number): string[] {
  const reasons: string[] = [];
  if (qualityScore > 65) {
    reasons.push(`Strong power level (score: ${Math.round(qualityScore)})`);
  }
  if (usageProxy < 30) {
    reasons.push("Rarely seen in cubes — flying under the radar");
  }
  if (card.rarity === "uncommon" || card.rarity === "common") {
    reasons.push(`${card.rarity.charAt(0).toUpperCase() + card.rarity.slice(1)} — often overlooked at lower rarities`);
  }
  if (card.cmc <= 2 && qualityScore > 60) {
    reasons.push("Efficient mana cost for its effect");
  }
  // Always provide at least one reason
  if (reasons.length === 0) {
    reasons.push(`${card.name} is stronger than its inclusion rate suggests (score: ${Math.round(qualityScore)})`);
  }
  return reasons.slice(0, 3);
}

// ─── Strategy ─────────────────────────────────────────────────────────────────

class HiddenGemStrategy implements VideoStrategy<HiddenGemData, HiddenGemConfig> {
  readonly metadata: VideoStrategyMetadata = {
    id: STRATEGY_ID,
    name: "Hidden Gem",
    description: "Find strong cards that are significantly underplayed relative to their quality.",
    version: STRATEGY_VERSION,
    supportsBatch: true,
    supportsCardInput: false,
    supportsCubeInput: true,
  };

  readonly defaultConfig = DEFAULT_CONFIG;

  async discoverCandidates(
    cards: StrategyCard[],
    context: StrategyContext,
    config?: Partial<HiddenGemConfig>
  ): Promise<VideoCandidate<HiddenGemData>[]> {
    const cfg = { ...this.defaultConfig, ...config };
    if (!cfg.enabled) return [];

    const seed = context.seed ?? `${STRATEGY_ID}-${Date.now()}`;
    const pool = cards.filter(
      (c) =>
        !isLand(c) &&
        !cfg.excludedCards.includes(c.scryfallId) &&
        !cfg.excludedSets.includes(c.set) &&
        isWithinPriceBounds(c, cfg.minimumPrice, cfg.maximumPrice)
    );

    if (pool.length < 2) return [];

    const shuffled = seededShuffle(pool, namespacedSeed(seed, STRATEGY_ID));
    const candidates: VideoCandidate<HiddenGemData>[] = [];

    for (const card of shuffled) {
      const qualityScore = heuristicPowerScore(card);
      const usageProxy = popularityProxy(card);
      const gemScore = hiddenGemScore(card);

      if (qualityScore < cfg.minimumPowerScore) continue;
      if (usageProxy > cfg.maximumPopularity) continue;
      if (gemScore < cfg.minimumHiddenGemScore) continue;

      // Find a more popular comparison card in the same role
      const comparisonCard =
        shuffled
          .filter(
            (c) =>
              c.scryfallId !== card.scryfallId &&
              popularityProxy(c) > usageProxy + 10 &&
              replacementScore(card, c) > 30
          )
          .sort((a, b) => popularityProxy(b) - popularityProxy(a))[0] ?? null;

      const reasons = buildGemReasons(card, qualityScore, usageProxy);
      const fingerprint = buildCandidateFingerprint(STRATEGY_ID, [card.scryfallId]);

      const overallScore = Math.min(1, gemScore * 0.6 + (qualityScore / 100) * 0.4);
      if (overallScore < cfg.minimumScore) continue;

      candidates.push({
        strategyId: STRATEGY_ID,
        primaryCards: [card],
        secondaryCards: comparisonCard ? [comparisonCard] : undefined,
        score: overallScore,
        reason: reasons[0] ?? `${card.name} is stronger than its play rate suggests`,
        factors: {
          hiddenGemScore: gemScore,
          qualityScore: qualityScore / 100,
          usageProxy: usageProxy / 100,
          underplayedFactor: 1 - usageProxy / 100,
        },
        data: {
          card,
          hiddenGemScore: gemScore,
          qualityScore,
          usageProxy,
          comparisonCard,
          reasons,
        },
        fingerprint,
      });
    }

    return candidates.sort((a, b) => b.score - a.score);
  }

  validateCandidate(
    candidate: VideoCandidate<HiddenGemData>,
    _context?: StrategyContext
  ): CandidateValidationResult {
    const { card, reasons } = candidate.data;
    if (!card.name) {
      return { valid: false, reason: "Card name missing" };
    }
    if (reasons.length === 0) {
      return { valid: false, reason: "No reasons generated" };
    }
    return { valid: true };
  }

  buildVideoPlan(
    candidate: VideoCandidate<HiddenGemData>,
    _context: StrategyContext
  ): VideoPlan {
    const { card, qualityScore, usageProxy, comparisonCard, reasons } = candidate.data;
    const title = `Hidden Gem: ${card.name}`;

    const scenes = [
      hookScene("HIDDEN GEM", { subtext: "Underplayed. Underrated.", durationSeconds: 2 }),
      cardRevealScene(card, { durationSeconds: 2.5 }),
      questionScene("Why isn't this played more?", { durationSeconds: 2 }),
      statRevealScene(card, "Power Score", `${Math.round(qualityScore)}/100`, { durationSeconds: 2 }),
      statRevealScene(card, "Play Rate", `~${Math.round(usageProxy)}%`, { durationSeconds: 2 }),
      ...(comparisonCard
        ? [cardPairScene(card, comparisonCard, { vsLabel: "vs more popular", durationSeconds: 3 })]
        : []),
      reasonListScene(reasons, { durationSeconds: 3 }),
      ctaScene("Would you run it?", {
        secondaryText: "Based on this site's analysis 📊",
        durationSeconds: 3,
      }),
    ];

    return {
      strategyId: STRATEGY_ID,
      strategyVersion: STRATEGY_VERSION,
      title,
      scenes,
      metadata: {
        cards: [card, ...(comparisonCard ? [comparisonCard] : [])],
        reason: candidate.reason,
        scores: candidate.factors,
        tags: ["mtg", "magicthegathering", "mtgcube", "hiddengem", "underratedcards"],
        candidateFingerprint: candidate.fingerprint,
        social: {
          hook: `This card is a hidden gem.`,
          question: `Would you run ${card.name}?`,
          result: reasons[0],
        },
      },
    };
  }
}

export const hiddenGemStrategy = new HiddenGemStrategy();
