/**
 * Upgrade This Card — Strategy
 *
 * Shows a recognizable card and reveals a compelling replacement.
 * Uses existing keyword similarity, replacement scoring, and role detection.
 *
 * Video flow:
 *   1. Hook: "UPGRADE THIS CARD"
 *   2. Original card
 *   3. "Would you replace it?"
 *   4. Countdown
 *   5. Replacement reveal
 *   6. Reason list (1–3 concise reasons)
 *   7. CTA: "Would you make the swap?"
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
  countdownScene,
  answerRevealScene,
  reasonListScene,
  questionScene,
  ctaScene,
} from "../base/scenes";
import {
  replacementScore,
  heuristicPowerScore,
  isLand,
  keywordSimilarity,
  detectRole,
  isWithinPriceBounds,
} from "../base/card-analysis";
import { buildCandidateFingerprint } from "../base/fingerprint";
import { seededShuffle, namespacedSeed } from "../base/seeded-rng";

// ─── Config ───────────────────────────────────────────────────────────────────

export interface UpgradeThisCardConfig {
  enabled: boolean;
  minimumScore: number;
  minimumPrice: number;
  maximumPrice: number;
  excludedCards: string[];
  excludedSets: string[];
  durationTarget: number;
  duplicateCooldownDays: number;
  /** Minimum replacement score (0–100) to qualify as an upgrade */
  minimumReplacementScore: number;
  /** Minimum power gain for the replacement relative to the original */
  minimumPowerGain: number;
  /** Whether to require same color identity */
  requireSameColor: boolean;
}

export const DEFAULT_CONFIG: UpgradeThisCardConfig = {
  ...DEFAULT_BASE_STRATEGY_CONFIG,
  minimumReplacementScore: 35,
  minimumPowerGain: 5,
  requireSameColor: false,
};

// ─── Candidate Data ───────────────────────────────────────────────────────────

export interface UpgradeThisCardData {
  originalCard: StrategyCard;
  replacementCard: StrategyCard;
  replacementScore: number;
  powerDelta: number;
  cmcDelta: number;
  sharedKeywords: string[];
  reasons: string[];
}

// ─── Strategy ID ──────────────────────────────────────────────────────────────

const STRATEGY_ID = "upgrade-this-card";
const STRATEGY_VERSION = 1;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildReasons(
  original: StrategyCard,
  replacement: StrategyCard,
  replScore: number,
  powerDelta: number
): string[] {
  const reasons: string[] = [];
  if (replacement.cmc < original.cmc) {
    reasons.push(`${replacement.cmc} mana vs ${original.cmc} mana — more efficient`);
  }
  if (powerDelta > 8) {
    reasons.push(`Stronger overall power level (+${Math.round(powerDelta)} pts)`);
  }
  const roleSim = keywordSimilarity(original, replacement);
  if (roleSim > 0.4) {
    reasons.push(`Similar effect (${Math.round(roleSim * 100)}% keyword overlap)`);
  }
  if (replacement.rarity !== original.rarity) {
    const rarityMap: Record<string, number> = { mythic: 4, rare: 3, uncommon: 2, common: 1 };
    const rOrig = rarityMap[original.rarity.toLowerCase()] ?? 1;
    const rRepl = rarityMap[replacement.rarity.toLowerCase()] ?? 1;
    if (rRepl > rOrig) {
      reasons.push(`Higher power floor (${replacement.rarity})`);
    }
  }
  if (replScore > 60) {
    reasons.push(`High replacement confidence (${Math.round(replScore)}%)`);
  }
  return reasons.slice(0, 3);
}

// ─── Strategy ─────────────────────────────────────────────────────────────────

class UpgradeThisCardStrategy
  implements VideoStrategy<UpgradeThisCardData, UpgradeThisCardConfig>
{
  readonly metadata: VideoStrategyMetadata = {
    id: STRATEGY_ID,
    name: "Upgrade This Card",
    description: "Show a commonly played card and reveal a stronger replacement.",
    version: STRATEGY_VERSION,
    supportsBatch: true,
    supportsCardInput: true,
    supportsCubeInput: true,
  };

  readonly defaultConfig = DEFAULT_CONFIG;

  async discoverCandidates(
    cards: StrategyCard[],
    context: StrategyContext,
    config?: Partial<UpgradeThisCardConfig>
  ): Promise<VideoCandidate<UpgradeThisCardData>[]> {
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

    // Shuffle pool deterministically and try pairs
    const shuffled = seededShuffle(pool, namespacedSeed(seed, STRATEGY_ID));
    const candidates: VideoCandidate<UpgradeThisCardData>[] = [];

    // Sample originals from the first half, find best replacement from the rest
    const sampleSize = Math.min(40, Math.floor(shuffled.length / 2));
    const originals = shuffled.slice(0, sampleSize);
    const replacementPool = shuffled;

    for (const original of originals) {
      const originalPower = heuristicPowerScore(original);
      const originalRole = detectRole(original);

      // Score all candidates as replacements
      const scored = replacementPool
        .filter((c) => c.scryfallId !== original.scryfallId)
        .map((c) => ({
          card: c,
          repScore: replacementScore(original, c),
          powerGain: heuristicPowerScore(c) - originalPower,
        }))
        .filter(
          (r) =>
            r.repScore >= cfg.minimumReplacementScore &&
            r.powerGain >= cfg.minimumPowerGain
        )
        .sort((a, b) => b.repScore - a.repScore);

      if (scored.length === 0) continue;

      const best = scored[0]!;
      const reasons = buildReasons(original, best.card, best.repScore, best.powerGain);
      const kwSim = keywordSimilarity(original, best.card);
      const fingerprint = buildCandidateFingerprint(STRATEGY_ID, [
        original.scryfallId,
        best.card.scryfallId,
      ]);

      const overallScore = Math.min(
        1,
        (best.repScore / 100) * 0.6 +
        (Math.min(best.powerGain, 30) / 30) * 0.25 +
        kwSim * 0.15
      );

      if (overallScore < cfg.minimumScore) continue;

      candidates.push({
        strategyId: STRATEGY_ID,
        primaryCards: [original],
        secondaryCards: [best.card],
        score: overallScore,
        reason: reasons[0] ?? `${best.card.name} is a stronger option`,
        factors: {
          replacementScore: best.repScore / 100,
          powerGain: Math.min(1, best.powerGain / 30),
          keywordSimilarity: kwSim,
          role: originalRole === detectRole(best.card) ? 1 : 0.5,
        },
        data: {
          originalCard: original,
          replacementCard: best.card,
          replacementScore: best.repScore,
          powerDelta: best.powerGain,
          cmcDelta: best.card.cmc - original.cmc,
          sharedKeywords: [],
          reasons,
        },
        fingerprint,
      });
    }

    return candidates.sort((a, b) => b.score - a.score);
  }

  validateCandidate(
    candidate: VideoCandidate<UpgradeThisCardData>,
    _context?: StrategyContext
  ): CandidateValidationResult {
    const { originalCard, replacementCard, reasons } = candidate.data;
    if (!originalCard.name || !replacementCard.name) {
      return { valid: false, reason: "Missing card name" };
    }
    if (originalCard.scryfallId === replacementCard.scryfallId) {
      return { valid: false, reason: "Original and replacement are the same card" };
    }
    if (reasons.length === 0) {
      return { valid: false, reason: "No reasons generated for the upgrade" };
    }
    return { valid: true };
  }

  buildVideoPlan(
    candidate: VideoCandidate<UpgradeThisCardData>,
    _context: StrategyContext
  ): VideoPlan {
    const { originalCard, replacementCard, reasons } = candidate.data;
    const title = `Upgrade This Card: ${originalCard.name} → ${replacementCard.name}`;

    const scenes = [
      hookScene("UPGRADE THIS CARD", { durationSeconds: 2 }),
      cardRevealScene(originalCard, { durationSeconds: 2.5 }),
      questionScene("Would you replace it?", { durationSeconds: 2 }),
      countdownScene(3, { durationSeconds: 3 }),
      answerRevealScene(replacementCard, {
        explanation: reasons[0],
        durationSeconds: 3,
      }),
      reasonListScene(reasons, { durationSeconds: 3 }),
      ctaScene("Would you make the swap?", {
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
        cards: [originalCard, replacementCard],
        reason: candidate.reason,
        scores: candidate.factors,
        tags: ["mtg", "magicthegathering", "mtgcube", "cardupgrade", "deckbuilding"],
        candidateFingerprint: candidate.fingerprint,
        social: {
          hook: `Still running ${originalCard.name}?`,
          question: `Would you make the swap to ${replacementCard.name}?`,
          result: reasons[0],
        },
      },
    };
  }
}

export const upgradeThisCardStrategy = new UpgradeThisCardStrategy();
