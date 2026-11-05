/**
 * Overplayed / Underplayed — Strategy
 *
 * Compare cards whose usage appears inconsistent with their calculated strength.
 * The comparison MUST be functionally meaningful (same role/effect).
 *
 * Video flow:
 *   1. Hook: "OVERPLAYED vs UNDERPLAYED"
 *   2. Overplayed card + popularity stat
 *   3. Underplayed alternative + popularity stat
 *   4. Relevant comparison
 *   5. CTA: "Which would you play?"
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
  cardPairScene,
  statRevealScene,
  reasonListScene,
  ctaScene,
} from "../base/scenes";
import {
  isLand,
  heuristicPowerScore,
  popularityProxy,
  keywordSimilarity,
  isWithinPriceBounds,
  replacementScore,
} from "../base/card-analysis";
import { buildCandidateFingerprint } from "../base/fingerprint";
import { seededShuffle, namespacedSeed } from "../base/seeded-rng";

// ─── Config ───────────────────────────────────────────────────────────────────

export interface OverplayedUnderplayedConfig {
  enabled: boolean;
  minimumScore: number;
  minimumPrice: number;
  maximumPrice: number;
  excludedCards: string[];
  excludedSets: string[];
  durationTarget: number;
  duplicateCooldownDays: number;
  /** Minimum usage delta between overplayed and underplayed (0–100 proxy units) */
  minimumUsageDelta: number;
  /** Minimum power advantage of the underplayed card over the overplayed one */
  minimumPowerAdvantage: number;
  /** Minimum effect similarity between the two cards */
  minimumEffectSimilarity: number;
}

export const DEFAULT_CONFIG: OverplayedUnderplayedConfig = {
  ...DEFAULT_BASE_STRATEGY_CONFIG,
  minimumUsageDelta: 15,
  minimumPowerAdvantage: 5,
  minimumEffectSimilarity: 0.2,
};

// ─── Candidate Data ───────────────────────────────────────────────────────────

export interface OverplayedUnderplayedData {
  overplayedCard: StrategyCard;
  underplayedCard: StrategyCard;
  overplayedUsage: number;
  underplayedUsage: number;
  overplayedPower: number;
  underplayedPower: number;
  similarityScore: number;
  replacementScoreValue: number;
  reasons: string[];
}

// ─── Strategy ID ──────────────────────────────────────────────────────────────

const STRATEGY_ID = "overplayed-underplayed";
const STRATEGY_VERSION = 1;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildComparisonReasons(
  overplayed: StrategyCard,
  underplayed: StrategyCard,
  powerDelta: number,
  usageDelta: number
): string[] {
  const reasons: string[] = [];
  reasons.push(
    `${overplayed.name} sees ~${Math.round(usageDelta)}% more play despite lower power score`
  );
  if (powerDelta > 5) {
    reasons.push(
      `${underplayed.name} scores ~${Math.round(powerDelta)} points higher in our analysis`
    );
  }
  if (underplayed.cmc <= overplayed.cmc) {
    reasons.push(`Same or lower mana cost (${underplayed.cmc} vs ${overplayed.cmc})`);
  }
  return reasons.slice(0, 3);
}

// ─── Strategy ─────────────────────────────────────────────────────────────────

class OverplayedUnderplayedStrategy
  implements VideoStrategy<OverplayedUnderplayedData, OverplayedUnderplayedConfig>
{
  readonly metadata: VideoStrategyMetadata = {
    id: STRATEGY_ID,
    name: "Overplayed / Underplayed",
    description:
      "Compare cards whose usage is inconsistent with their calculated strength.",
    version: STRATEGY_VERSION,
    supportsBatch: true,
    supportsCardInput: false,
    supportsCubeInput: true,
  };

  readonly defaultConfig = DEFAULT_CONFIG;

  async discoverCandidates(
    cards: StrategyCard[],
    context: StrategyContext,
    config?: Partial<OverplayedUnderplayedConfig>
  ): Promise<VideoCandidate<OverplayedUnderplayedData>[]> {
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
    const candidates: VideoCandidate<OverplayedUnderplayedData>[] = [];
    const seenFingerprints = new Set<string>();
    const sampleSize = Math.min(40, shuffled.length);

    for (let i = 0; i < sampleSize; i++) {
      const potentialOverplayed = shuffled[i]!;
      const overPower = heuristicPowerScore(potentialOverplayed);
      const overUsage = popularityProxy(potentialOverplayed);

      // The "overplayed" card should have high usage but not necessarily high power
      // Look for an underplayed alternative with higher power and similar effect
      const alternatives = shuffled
        .filter((c) => c.scryfallId !== potentialOverplayed.scryfallId)
        .map((c) => ({
          card: c,
          power: heuristicPowerScore(c),
          usage: popularityProxy(c),
          similarity: keywordSimilarity(potentialOverplayed, c),
          repScore: replacementScore(potentialOverplayed, c),
        }))
        .filter((r) => {
          const usageDelta = overUsage - r.usage;
          const powerDelta = r.power - overPower;
          return (
            usageDelta >= cfg.minimumUsageDelta &&
            powerDelta >= cfg.minimumPowerAdvantage &&
            r.similarity >= cfg.minimumEffectSimilarity
          );
        })
        .sort((a, b) => {
          // Prioritize: big power delta with meaningful similarity
          const scoreA = (a.power - overPower) * a.similarity;
          const scoreB = (b.power - overPower) * b.similarity;
          return scoreB - scoreA;
        });

      if (alternatives.length === 0) continue;

      const best = alternatives[0]!;
      const usageDelta = overUsage - best.usage;
      const powerDelta = best.power - overPower;
      const fingerprint = buildCandidateFingerprint(STRATEGY_ID, [
        potentialOverplayed.scryfallId,
        best.card.scryfallId,
      ]);

      if (seenFingerprints.has(fingerprint)) continue;
      seenFingerprints.add(fingerprint);

      const overallScore = Math.min(
        1,
        best.similarity * 0.35 +
          Math.min(powerDelta / 30, 1) * 0.35 +
          Math.min(usageDelta / 40, 1) * 0.3
      );

      if (overallScore < cfg.minimumScore) continue;

      const reasons = buildComparisonReasons(
        potentialOverplayed,
        best.card,
        powerDelta,
        usageDelta
      );

      candidates.push({
        strategyId: STRATEGY_ID,
        primaryCards: [potentialOverplayed, best.card],
        score: overallScore,
        reason: reasons[0] ?? `${best.card.name} outperforms ${potentialOverplayed.name} by our metrics`,
        factors: {
          effectSimilarity: best.similarity,
          powerAdvantage: Math.min(powerDelta / 30, 1),
          usageDelta: Math.min(usageDelta / 40, 1),
          replacementScore: best.repScore / 100,
        },
        data: {
          overplayedCard: potentialOverplayed,
          underplayedCard: best.card,
          overplayedUsage: overUsage,
          underplayedUsage: best.usage,
          overplayedPower: overPower,
          underplayedPower: best.power,
          similarityScore: best.similarity,
          replacementScoreValue: best.repScore,
          reasons,
        },
        fingerprint,
      });
    }

    return candidates.sort((a, b) => b.score - a.score);
  }

  validateCandidate(
    candidate: VideoCandidate<OverplayedUnderplayedData>,
    _context?: StrategyContext
  ): CandidateValidationResult {
    const { overplayedCard, underplayedCard, similarityScore } = candidate.data;
    if (overplayedCard.scryfallId === underplayedCard.scryfallId) {
      return { valid: false, reason: "Both cards are the same" };
    }
    if (similarityScore < 0.1) {
      return { valid: false, reason: "Cards not functionally related" };
    }
    return { valid: true };
  }

  buildVideoPlan(
    candidate: VideoCandidate<OverplayedUnderplayedData>,
    _context: StrategyContext
  ): VideoPlan {
    const { overplayedCard, underplayedCard, overplayedUsage, underplayedUsage, overplayedPower, underplayedPower, reasons } =
      candidate.data;
    const title = `Overplayed vs Underplayed: ${overplayedCard.name} vs ${underplayedCard.name}`;

    const scenes = [
      hookScene("OVERPLAYED vs UNDERPLAYED", {
        subtext: "Based on this site's data",
        durationSeconds: 2,
      }),
      statRevealScene(overplayedCard, "Popularity", `~${Math.round(overplayedUsage)}%`, {
        durationSeconds: 2,
      }),
      statRevealScene(underplayedCard, "Popularity", `~${Math.round(underplayedUsage)}%`, {
        durationSeconds: 2,
      }),
      cardPairScene(overplayedCard, underplayedCard, { vsLabel: "vs", durationSeconds: 3 }),
      reasonListScene(reasons, { durationSeconds: 3 }),
      ctaScene("Which would you play?", {
        secondaryText: "Based on this site's analysis — your mileage may vary 🤔",
        durationSeconds: 3,
      }),
    ];

    return {
      strategyId: STRATEGY_ID,
      strategyVersion: STRATEGY_VERSION,
      title,
      scenes,
      metadata: {
        cards: [overplayedCard, underplayedCard],
        reason: candidate.reason,
        scores: candidate.factors,
        tags: ["mtg", "magicthegathering", "mtgcube", "deckbuilding", "cardanalysis"],
        candidateFingerprint: candidate.fingerprint,
        social: {
          hook: `${overplayedCard.name} is overplayed. ${underplayedCard.name} is underplayed.`,
          question: `Which would you run?`,
          result: reasons[0],
        },
      },
    };
  }
}

export const overplayedUnderplayedStrategy = new OverplayedUnderplayedStrategy();
