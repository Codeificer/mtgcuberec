/**
 * Three Cards, One Cut — Strategy
 *
 * Present three cards filling similar roles and ask which one to remove.
 * Reveals the strategy's recommended cut.
 *
 * Video flow:
 *   1. Hook: "3 CARDS. 1 CUT."
 *   2. Card grid (all three)
 *   3. "Which one goes?"
 *   4. Countdown
 *   5. Recommended cut highlighted
 *   6. One concise reason
 *   7. CTA: "Agree?"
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
  cardGridScene,
  countdownScene,
  answerRevealScene,
  reasonListScene,
  questionScene,
  ctaScene,
} from "../base/scenes";
import {
  heuristicPowerScore,
  isLand,
  keywordSimilarity,
  isWithinPriceBounds,
  detectRole,
} from "../base/card-analysis";
import { buildCandidateFingerprint } from "../base/fingerprint";
import { seededShuffle, namespacedSeed } from "../base/seeded-rng";

// ─── Config ───────────────────────────────────────────────────────────────────

export interface ThreeCardsOneCutConfig {
  enabled: boolean;
  minimumScore: number;
  minimumPrice: number;
  maximumPrice: number;
  excludedCards: string[];
  excludedSets: string[];
  durationTarget: number;
  duplicateCooldownDays: number;
  /** Minimum keyword similarity between all three cards (ensures they're comparable) */
  minimumGroupSimilarity: number;
  /** Maximum score spread among the three (0–100). High spread = obvious answer. */
  maximumScoreSpread: number;
}

export const DEFAULT_CONFIG: ThreeCardsOneCutConfig = {
  ...DEFAULT_BASE_STRATEGY_CONFIG,
  minimumGroupSimilarity: 0.15,
  maximumScoreSpread: 35,
};

// ─── Candidate Data ───────────────────────────────────────────────────────────

export interface ThreeCardsOneCutData {
  cards: [StrategyCard, StrategyCard, StrategyCard];
  recommendedCut: StrategyCard;
  scores: [number, number, number];
  reason: string;
  roleLabel: string;
}

// ─── Strategy ID ──────────────────────────────────────────────────────────────

const STRATEGY_ID = "three-cards-one-cut";
const STRATEGY_VERSION = 1;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Average pairwise keyword similarity among a group of cards (0–1). */
function groupSimilarity(cards: StrategyCard[]): number {
  let total = 0;
  let count = 0;
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      total += keywordSimilarity(cards[i]!, cards[j]!);
      count++;
    }
  }
  return count > 0 ? total / count : 0;
}

// ─── Strategy ─────────────────────────────────────────────────────────────────

class ThreeCardsOneCutStrategy
  implements VideoStrategy<ThreeCardsOneCutData, ThreeCardsOneCutConfig>
{
  readonly metadata: VideoStrategyMetadata = {
    id: STRATEGY_ID,
    name: "3 Cards, 1 Cut",
    description: "Present three similar cards and ask which one to remove.",
    version: STRATEGY_VERSION,
    supportsBatch: true,
    supportsCardInput: false,
    supportsCubeInput: true,
  };

  readonly defaultConfig = DEFAULT_CONFIG;

  async discoverCandidates(
    cards: StrategyCard[],
    context: StrategyContext,
    config?: Partial<ThreeCardsOneCutConfig>
  ): Promise<VideoCandidate<ThreeCardsOneCutData>[]> {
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

    if (pool.length < 3) return [];

    const shuffled = seededShuffle(pool, namespacedSeed(seed, STRATEGY_ID));
    const candidates: VideoCandidate<ThreeCardsOneCutData>[] = [];
    const seenFingerprints = new Set<string>();
    const sampleSize = Math.min(50, shuffled.length);

    for (let i = 0; i < sampleSize - 2; i++) {
      const anchor = shuffled[i]!;
      const anchorRole = detectRole(anchor);

      // Find two other cards with the same role as the anchor
      const sameRole = shuffled
        .filter((c, idx) => idx !== i && detectRole(c) === anchorRole)
        .slice(0, 20);

      if (sameRole.length < 2) continue;

      // Pick the pair with the highest average similarity to the anchor
      for (let j = 0; j < Math.min(sameRole.length - 1, 10); j++) {
        for (let k = j + 1; k < Math.min(sameRole.length, 10); k++) {
          const triple: [StrategyCard, StrategyCard, StrategyCard] = [
            anchor,
            sameRole[j]!,
            sameRole[k]!,
          ];

          const similarity = groupSimilarity(triple);
          if (similarity < cfg.minimumGroupSimilarity) continue;

          const scores = triple.map(heuristicPowerScore) as [number, number, number];
          const spread = Math.max(...scores) - Math.min(...scores);

          if (spread > cfg.maximumScoreSpread) continue;

          // The weakest card is recommended for cutting
          const minScore = Math.min(...scores);
          const cutIdx = scores.indexOf(minScore);
          const recommendedCut = triple[cutIdx]!;

          const fingerprint = buildCandidateFingerprint(
            STRATEGY_ID,
            triple.map((c) => c.scryfallId)
          );
          if (seenFingerprints.has(fingerprint)) continue;
          seenFingerprints.add(fingerprint);

          const overallScore = Math.min(
            1,
            similarity * 0.5 + (1 - spread / 100) * 0.3 + Math.min(1, minScore / 60) * 0.2
          );

          if (overallScore < cfg.minimumScore) continue;

          const reason = `${recommendedCut.name} scores lowest in this group (${Math.round(minScore)} vs avg ${Math.round((scores[0]! + scores[1]! + scores[2]!) / 3)})`;

          candidates.push({
            strategyId: STRATEGY_ID,
            primaryCards: triple,
            secondaryCards: [recommendedCut],
            score: overallScore,
            reason,
            factors: {
              groupSimilarity: similarity,
              scoreCompetitiveness: 1 - spread / 100,
              recommendedCutScore: minScore / 100,
            },
            data: {
              cards: triple,
              recommendedCut,
              scores,
              reason,
              roleLabel: anchorRole,
            },
            fingerprint,
          });
        }
      }

      if (candidates.length >= 20) break;
    }

    return candidates.sort((a, b) => b.score - a.score);
  }

  validateCandidate(
    candidate: VideoCandidate<ThreeCardsOneCutData>,
    _context?: StrategyContext
  ): CandidateValidationResult {
    const { cards, recommendedCut } = candidate.data;
    if (cards.length !== 3) {
      return { valid: false, reason: "Expected exactly 3 cards" };
    }
    const ids = cards.map((c) => c.scryfallId);
    if (new Set(ids).size !== 3) {
      return { valid: false, reason: "Duplicate cards in group" };
    }
    if (!ids.includes(recommendedCut.scryfallId)) {
      return { valid: false, reason: "Recommended cut is not one of the three cards" };
    }
    return { valid: true };
  }

  buildVideoPlan(
    candidate: VideoCandidate<ThreeCardsOneCutData>,
    _context: StrategyContext
  ): VideoPlan {
    const { cards, recommendedCut, reason, roleLabel } = candidate.data;
    const title = `3 Cards, 1 Cut: ${cards.map((c) => c.name).join(" / ")}`;

    const scenes = [
      hookScene("3 CARDS. 1 CUT.", { subtext: roleLabel.toUpperCase(), durationSeconds: 2 }),
      cardGridScene(cards, { title: "Which one goes?", durationSeconds: 3 }),
      questionScene("Which one goes?", { durationSeconds: 2 }),
      countdownScene(3, { durationSeconds: 3 }),
      answerRevealScene(recommendedCut, { explanation: reason, durationSeconds: 3 }),
      reasonListScene([reason], { durationSeconds: 2.5 }),
      ctaScene("Agree?", { secondaryText: "Drop your pick in the comments 👇", durationSeconds: 3 }),
    ];

    return {
      strategyId: STRATEGY_ID,
      strategyVersion: STRATEGY_VERSION,
      title,
      scenes,
      metadata: {
        cards: cards as StrategyCard[],
        reason: candidate.reason,
        scores: candidate.factors,
        tags: ["mtg", "magicthegathering", "mtgcube", "deckbuilding", "cubedesign"],
        candidateFingerprint: candidate.fingerprint,
        social: {
          hook: "3 Cards. 1 Cut. Which one goes?",
          question: `${cards[0]!.name}, ${cards[1]!.name}, or ${cards[2]!.name}?`,
          result: `Cut ${recommendedCut.name}`,
        },
      },
    };
  }
}

export const threeCardsOneCutStrategy = new ThreeCardsOneCutStrategy();
