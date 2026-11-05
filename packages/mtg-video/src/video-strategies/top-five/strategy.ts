/**
 * Top Five — Strategy
 *
 * Automatically generate ranked Top 5 videos based on available card data.
 * The ranking query/filter is configurable, not hardcoded.
 *
 * Examples:
 *   Top 5 Red Removal Spells
 *   Top 5 Black Creatures Under $2
 *   Top 5 Cube Cards With Double Strike
 *
 * Video flow:
 *   1. Hook: "TOP 5 [CATEGORY]"
 *   2–6. Ranked reveals: #5 → #1
 *   7. CTA: "What's missing?"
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
  rankedRevealScene,
  ctaScene,
} from "../base/scenes";
import {
  isLand,
  heuristicPowerScore,
  detectRole,
  isWithinPriceBounds,
  CardRole,
} from "../base/card-analysis";
import { buildCandidateFingerprint } from "../base/fingerprint";
import { namespacedSeed } from "../base/seeded-rng";

// ─── Config ───────────────────────────────────────────────────────────────────

export interface TopFiveFilter {
  /** Color identity to include (e.g. ["R"]) */
  colors?: string[];
  /** Effect/role to match */
  effect?: CardRole;
  /** Maximum price in USD (0 = no limit) */
  maxPrice?: number;
  /** Keyword to search for in oracle text (case-insensitive) */
  keyword?: string;
  /** Ranking metric */
  rankingMetric: "powerScore" | "cmc_asc" | "cmc_desc" | "price_asc" | "price_desc";
}

export interface TopFiveConfig {
  enabled: boolean;
  minimumScore: number;
  minimumPrice: number;
  maximumPrice: number;
  excludedCards: string[];
  excludedSets: string[];
  durationTarget: number;
  duplicateCooldownDays: number;
  /** Configurable filter+rank combination */
  filter: TopFiveFilter;
  /** Custom category label for the hook (e.g. "RED REMOVAL SPELLS") */
  categoryLabel?: string;
}

export const DEFAULT_CONFIG: TopFiveConfig = {
  ...DEFAULT_BASE_STRATEGY_CONFIG,
  filter: {
    rankingMetric: "powerScore",
  },
};

// ─── Candidate Data ───────────────────────────────────────────────────────────

export interface TopFiveData {
  rankedCards: StrategyCard[];
  categoryLabel: string;
  filter: TopFiveFilter;
  scores: number[];
}

// ─── Strategy ID ──────────────────────────────────────────────────────────────

const STRATEGY_ID = "top-five";
const STRATEGY_VERSION = 1;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildCategoryLabel(filter: TopFiveFilter, cards: StrategyCard[]): string {
  const parts: string[] = [];
  if (filter.colors && filter.colors.length > 0) {
    const colorNames: Record<string, string> = { W: "WHITE", U: "BLUE", B: "BLACK", R: "RED", G: "GREEN" };
    parts.push(filter.colors.map((c) => colorNames[c] ?? c).join("/"));
  }
  if (filter.effect) parts.push(filter.effect.toUpperCase().replace("-", " "));
  if (filter.keyword) parts.push(filter.keyword.toUpperCase());
  if (filter.maxPrice && filter.maxPrice > 0) parts.push(`UNDER $${filter.maxPrice}`);
  return `TOP 5 ${parts.join(" ") || "CARDS"}`;
}

function rankCards(cards: StrategyCard[], metric: TopFiveFilter["rankingMetric"]): StrategyCard[] {
  const copy = [...cards];
  switch (metric) {
    case "cmc_asc":
      return copy.sort((a, b) => a.cmc - b.cmc);
    case "cmc_desc":
      return copy.sort((a, b) => b.cmc - a.cmc);
    case "price_asc":
      return copy.sort((a, b) => (a.priceUsd ?? 999) - (b.priceUsd ?? 999));
    case "price_desc":
      return copy.sort((a, b) => (b.priceUsd ?? 0) - (a.priceUsd ?? 0));
    case "powerScore":
    default:
      return copy.sort((a, b) => heuristicPowerScore(b) - heuristicPowerScore(a));
  }
}

// ─── Strategy ─────────────────────────────────────────────────────────────────

class TopFiveStrategy implements VideoStrategy<TopFiveData, TopFiveConfig> {
  readonly metadata: VideoStrategyMetadata = {
    id: STRATEGY_ID,
    name: "Top 5",
    description: "Rank the top 5 cards matching configurable filters.",
    version: STRATEGY_VERSION,
    supportsBatch: true,
    supportsCardInput: false,
    supportsCubeInput: true,
  };

  readonly defaultConfig = DEFAULT_CONFIG;

  async discoverCandidates(
    cards: StrategyCard[],
    context: StrategyContext,
    config?: Partial<TopFiveConfig>
  ): Promise<VideoCandidate<TopFiveData>[]> {
    const cfg = { ...this.defaultConfig, ...config };
    if (!cfg.enabled) return [];

    const filter = cfg.filter;

    // Apply filters
    const filtered = cards.filter((c) => {
      if (isLand(c)) return false;
      if (cfg.excludedCards.includes(c.scryfallId)) return false;
      if (cfg.excludedSets.includes(c.set)) return false;
      if (!isWithinPriceBounds(c, 0, filter.maxPrice ?? 0)) return false;
      if (filter.colors && filter.colors.length > 0) {
        const hasColor = filter.colors.some((fc) => c.colorIdentity.includes(fc));
        if (!hasColor) return false;
      }
      if (filter.effect) {
        if (detectRole(c) !== filter.effect) return false;
      }
      if (filter.keyword) {
        const kw = filter.keyword.toLowerCase();
        if (!`${c.oracleText ?? ""} ${c.type}`.toLowerCase().includes(kw)) return false;
      }
      return true;
    });

    if (filtered.length < 5) return [];

    // Rank and take top 5
    const ranked = rankCards(filtered, filter.rankingMetric).slice(0, 5);
    const scores = ranked.map((c) => heuristicPowerScore(c));
    const categoryLabel = cfg.categoryLabel ?? buildCategoryLabel(filter, ranked);

    const fingerprint = buildCandidateFingerprint(
      STRATEGY_ID,
      ranked.map((c) => c.scryfallId),
      `${filter.colors?.join("") ?? ""}:${filter.effect ?? ""}:${filter.keyword ?? ""}:${filter.maxPrice ?? 0}`
    );

    const overallScore = Math.min(
      1,
      (scores.reduce((s, sc) => s + sc, 0) / (scores.length * 100)) * 0.6 + 0.4
    );

    if (overallScore < cfg.minimumScore) return [];

    return [
      {
        strategyId: STRATEGY_ID,
        primaryCards: ranked,
        score: overallScore,
        reason: `${categoryLabel} — ranked by ${filter.rankingMetric}`,
        factors: {
          averageScore: scores.reduce((s, sc) => s + sc, 0) / scores.length / 100,
          topCardScore: (scores[0] ?? 0) / 100,
          filterSpecificity: Math.min(
            1,
            (filter.colors ? 0.3 : 0) +
              (filter.effect ? 0.3 : 0) +
              (filter.keyword ? 0.2 : 0) +
              (filter.maxPrice ? 0.2 : 0)
          ),
        },
        data: {
          rankedCards: ranked,
          categoryLabel,
          filter,
          scores,
        },
        fingerprint,
      },
    ];
  }

  validateCandidate(
    candidate: VideoCandidate<TopFiveData>,
    _context?: StrategyContext
  ): CandidateValidationResult {
    const { rankedCards } = candidate.data;
    if (rankedCards.length !== 5) {
      return { valid: false, reason: `Expected 5 cards, got ${rankedCards.length}` };
    }
    const ids = rankedCards.map((c) => c.scryfallId);
    if (new Set(ids).size !== 5) {
      return { valid: false, reason: "Duplicate cards in top 5" };
    }
    return { valid: true };
  }

  buildVideoPlan(
    candidate: VideoCandidate<TopFiveData>,
    _context: StrategyContext
  ): VideoPlan {
    const { rankedCards, categoryLabel, scores } = candidate.data;
    const title = categoryLabel;

    // Top 5 reveals in countdown order: #5 first, #1 last
    const reversed = [...rankedCards].reverse();

    const scenes = [
      hookScene(categoryLabel, { durationSeconds: 2 }),
      ...reversed.map((card, idx) =>
        rankedRevealScene(5 - idx, card, { durationSeconds: 2.5 })
      ),
      ctaScene("What's missing?", {
        secondaryText: "Drop your pick in the comments 👇",
        durationSeconds: 3,
      }),
    ];

    return {
      strategyId: STRATEGY_ID,
      strategyVersion: STRATEGY_VERSION,
      title,
      scenes,
      metadata: {
        cards: rankedCards,
        reason: candidate.reason,
        scores: candidate.factors,
        tags: ["mtg", "magicthegathering", "mtgcube", "top5", "deckbuilding"],
        candidateFingerprint: candidate.fingerprint,
        sourceData: {
          filter: candidate.data.filter,
          cardScores: rankedCards.map((c, i) => ({ name: c.name, score: scores[i] })),
        },
        social: {
          hook: categoryLabel,
          question: "What's missing from this list?",
          result: `#1: ${rankedCards[0]?.name ?? ""}`,
        },
      },
    };
  }
}

export const topFiveStrategy = new TopFiveStrategy();
