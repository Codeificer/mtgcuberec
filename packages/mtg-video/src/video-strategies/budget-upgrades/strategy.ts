/**
 * Budget Upgrades ($1 / $5 / $20) — Strategy
 *
 * Show upgrade options at three configurable price tiers for a given card or effect.
 *
 * Video flow:
 *   1. Hook: "UPGRADE THIS CARD AT EVERY BUDGET"
 *   2. Original card
 *   3. $1 OPTION — card reveal
 *   4. $5 OPTION — card reveal
 *   5. $20 OPTION — card reveal
 *   6. CTA: "Which one are you playing?"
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
  priceRevealScene,
  ctaScene,
} from "../base/scenes";
import {
  isLand,
  replacementScore,
  heuristicPowerScore,
  isWithinPriceBounds,
  priceUsd,
} from "../base/card-analysis";
import { buildCandidateFingerprint } from "../base/fingerprint";
import { seededShuffle, namespacedSeed } from "../base/seeded-rng";

// ─── Config ───────────────────────────────────────────────────────────────────

export interface BudgetUpgradesConfig {
  enabled: boolean;
  minimumScore: number;
  minimumPrice: number;
  maximumPrice: number;
  excludedCards: string[];
  excludedSets: string[];
  durationTarget: number;
  duplicateCooldownDays: number;
  /** Price tier ceilings in USD */
  tiers: [number, number, number];
  /** Minimum replacement score at each tier */
  minimumTierReplacementScore: number;
}

export const DEFAULT_CONFIG: BudgetUpgradesConfig = {
  ...DEFAULT_BASE_STRATEGY_CONFIG,
  tiers: [1, 5, 20],
  minimumTierReplacementScore: 25,
};

// ─── Candidate Data ───────────────────────────────────────────────────────────

export interface BudgetTier {
  maxPrice: number;
  card: StrategyCard;
  currentPrice: number | null;
  replacementScore: number;
  reasons: string[];
}

export interface BudgetUpgradesData {
  originalCard: StrategyCard;
  tiers: BudgetTier[];
  configKey: string;
}

// ─── Strategy ID ──────────────────────────────────────────────────────────────

const STRATEGY_ID = "budget-upgrades";
const STRATEGY_VERSION = 1;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function tierLabel(maxPrice: number): string {
  return `$${maxPrice}`;
}

function buildTierReasons(original: StrategyCard, candidate: StrategyCard): string[] {
  const reasons: string[] = [];
  if (candidate.cmc <= original.cmc) {
    reasons.push(`${candidate.cmc} mana — efficient`);
  }
  const p = priceUsd(candidate);
  if (p !== null) {
    reasons.push(`~$${p.toFixed(2)}`);
  }
  return reasons;
}

// ─── Strategy ─────────────────────────────────────────────────────────────────

class BudgetUpgradesStrategy
  implements VideoStrategy<BudgetUpgradesData, BudgetUpgradesConfig>
{
  readonly metadata: VideoStrategyMetadata = {
    id: STRATEGY_ID,
    name: "Budget Upgrades",
    description: "Show the best upgrade options at $1, $5, and $20 price tiers.",
    version: STRATEGY_VERSION,
    supportsBatch: true,
    supportsCardInput: true,
    supportsCubeInput: true,
  };

  readonly defaultConfig = DEFAULT_CONFIG;

  async discoverCandidates(
    cards: StrategyCard[],
    context: StrategyContext,
    config?: Partial<BudgetUpgradesConfig>
  ): Promise<VideoCandidate<BudgetUpgradesData>[]> {
    const cfg = { ...this.defaultConfig, ...config };
    if (!cfg.enabled) return [];

    const seed = context.seed ?? `${STRATEGY_ID}-${Date.now()}`;
    const configKey = `tiers-${cfg.tiers.join("-")}`;

    const pool = cards.filter(
      (c) =>
        !isLand(c) &&
        !cfg.excludedCards.includes(c.scryfallId) &&
        !cfg.excludedSets.includes(c.set)
    );

    if (pool.length < 4) return [];

    const shuffled = seededShuffle(pool, namespacedSeed(seed, STRATEGY_ID));
    const candidates: VideoCandidate<BudgetUpgradesData>[] = [];
    const seenFingerprints = new Set<string>();
    const sampleSize = Math.min(30, Math.floor(shuffled.length / 2));

    for (let i = 0; i < sampleSize; i++) {
      const original = shuffled[i]!;

      // For each tier, find the best affordable replacement
      const tiers: BudgetTier[] = [];
      const usedCardIds = new Set<string>([original.scryfallId]);

      let allTiersFilled = true;

      for (const maxPrice of cfg.tiers) {
        const tieredPool = shuffled
          .filter((c) => {
            if (usedCardIds.has(c.scryfallId)) return false;
            const p = priceUsd(c);
            if (p === null) return true; // unknown price: include
            return p <= maxPrice;
          })
          .map((c) => ({
            card: c,
            repScore: replacementScore(original, c),
          }))
          .filter((r) => r.repScore >= cfg.minimumTierReplacementScore)
          .sort((a, b) => {
            // Prefer higher replacement score, secondarily lower price
            if (Math.abs(a.repScore - b.repScore) > 5) return b.repScore - a.repScore;
            const pA = priceUsd(a.card) ?? 999;
            const pB = priceUsd(b.card) ?? 999;
            return pA - pB;
          });

        if (tieredPool.length === 0) {
          allTiersFilled = false;
          break;
        }

        const best = tieredPool[0]!;
        usedCardIds.add(best.card.scryfallId);
        tiers.push({
          maxPrice,
          card: best.card,
          currentPrice: priceUsd(best.card),
          replacementScore: best.repScore,
          reasons: buildTierReasons(original, best.card),
        });
      }

      // Require all tiers to be filled for a valid candidate
      if (!allTiersFilled || tiers.length < cfg.tiers.length) continue;

      const allCardIds = [original.scryfallId, ...tiers.map((t) => t.card.scryfallId)];
      const fingerprint = buildCandidateFingerprint(STRATEGY_ID, allCardIds, configKey);
      if (seenFingerprints.has(fingerprint)) continue;
      seenFingerprints.add(fingerprint);

      const avgRepScore =
        tiers.reduce((s, t) => s + t.replacementScore, 0) / tiers.length;
      const overallScore = Math.min(1, (avgRepScore / 100) * 0.7 + 0.3);

      if (overallScore < cfg.minimumScore) continue;

      candidates.push({
        strategyId: STRATEGY_ID,
        primaryCards: [original],
        secondaryCards: tiers.map((t) => t.card),
        score: overallScore,
        reason: `Upgrade options for ${original.name} at $${cfg.tiers[0]}, $${cfg.tiers[1]}, $${cfg.tiers[2]}`,
        factors: {
          tier1Score: (tiers[0]?.replacementScore ?? 0) / 100,
          tier2Score: (tiers[1]?.replacementScore ?? 0) / 100,
          tier3Score: (tiers[2]?.replacementScore ?? 0) / 100,
          avgScore: avgRepScore / 100,
        },
        data: {
          originalCard: original,
          tiers,
          configKey,
        },
        fingerprint,
      });
    }

    return candidates.sort((a, b) => b.score - a.score);
  }

  validateCandidate(
    candidate: VideoCandidate<BudgetUpgradesData>,
    _context?: StrategyContext
  ): CandidateValidationResult {
    const { tiers } = candidate.data;
    if (tiers.length < 2) {
      return { valid: false, reason: "Fewer than 2 tier recommendations found" };
    }
    const tierCardIds = tiers.map((t) => t.card.scryfallId);
    if (new Set(tierCardIds).size !== tierCardIds.length) {
      return { valid: false, reason: "Duplicate cards across tiers" };
    }
    return { valid: true };
  }

  buildVideoPlan(
    candidate: VideoCandidate<BudgetUpgradesData>,
    _context: StrategyContext
  ): VideoPlan {
    const { originalCard, tiers } = candidate.data;
    const title = `Budget Upgrades: ${originalCard.name}`;

    const scenes = [
      hookScene("UPGRADE THIS CARD AT EVERY BUDGET", { durationSeconds: 2 }),
      cardRevealScene(originalCard, { durationSeconds: 2 }),
      ...tiers.map((tier) =>
        priceRevealScene(tier.card, `$${tier.currentPrice?.toFixed(2) ?? tierLabel(tier.maxPrice)}`, {
          tier: tierLabel(tier.maxPrice),
          durationSeconds: 2.5,
        })
      ),
      ctaScene("Which one are you playing?", {
        secondaryText: "Comment your budget 💰",
        durationSeconds: 3,
      }),
    ];

    const allCards = [originalCard, ...tiers.map((t) => t.card)];

    return {
      strategyId: STRATEGY_ID,
      strategyVersion: STRATEGY_VERSION,
      title,
      scenes,
      metadata: {
        cards: allCards,
        reason: candidate.reason,
        scores: candidate.factors,
        tags: ["mtg", "magicthegathering", "mtgcube", "budgetmtg", "deckbuilding"],
        candidateFingerprint: candidate.fingerprint,
        sourceData: { tiers: tiers.map((t) => ({ maxPrice: t.maxPrice, cardName: t.card.name, price: t.currentPrice })) },
        social: {
          hook: `Upgrade ${originalCard.name} at every budget`,
          question: "Which one are you playing?",
          result: tiers.map((t) => `${tierLabel(t.maxPrice)}: ${t.card.name}`).join(" | "),
        },
      },
    };
  }
}

export const budgetUpgradesStrategy = new BudgetUpgradesStrategy();
