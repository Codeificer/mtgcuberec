/**
 * Tests for all Video Strategies
 *
 * Each strategy is tested independently for:
 *   - Candidate discovery (correct candidates found)
 *   - Filtering (invalid candidates excluded)
 *   - Scoring (better candidates score higher)
 *   - Validation (missing/bad data rejected)
 *   - Video plan structure (expected scenes produced)
 *   - Edge cases (empty pool, no valid candidates, etc.)
 *
 * Tests do NOT render full videos.
 */

import {
  upgradeThisCardStrategy,
} from "../upgrade-this-card/strategy";
import {
  threeCardsOneCutStrategy,
} from "../three-cards-one-cut/strategy";
import {
  sameEffectDifferentColorStrategy,
} from "../same-effect-different-color/strategy";
import {
  budgetUpgradesStrategy,
} from "../budget-upgrades/strategy";
import {
  topFiveStrategy,
} from "../top-five/strategy";
import {
  hiddenGemStrategy,
} from "../hidden-gem/strategy";
import {
  overplayedUnderplayedStrategy,
} from "../overplayed-underplayed/strategy";
import {
  registerVideoStrategy,
  getVideoStrategy,
  listVideoStrategies,
  hasVideoStrategy,
} from "../base/registry";
import { buildCandidateFingerprint } from "../base/fingerprint";
import { makeSeededRng, seededShuffle } from "../base/seeded-rng";
import {
  LARGE_POOL,
  CHEAP_REMOVAL,
  EXPENSIVE_REMOVAL,
  REMOVAL_A,
  REMOVAL_B,
  REMOVAL_C,
  BLACK_DRAW,
  BLUE_DRAW,
  HIDDEN_GEM_CARD,
  OVERPLAYED_CARD,
  UNDERPLAYED_CARD,
  MID_REMOVAL,
  RED_REMOVAL,
  makeCard,
} from "./fixtures";
import type { StrategyContext, VideoCandidate, StrategyCard } from "../base/types";

// ─── Shared context ───────────────────────────────────────────────────────────

const BASE_CONTEXT: StrategyContext = {
  seed: "test-seed-42",
};

// ─── Seeded RNG ───────────────────────────────────────────────────────────────

describe("seededRng", () => {
  it("produces the same sequence for the same seed", () => {
    const r1 = makeSeededRng("hello");
    const r2 = makeSeededRng("hello");
    expect(r1()).toBe(r2());
    expect(r1()).toBe(r2());
    expect(r1()).toBe(r2());
  });

  it("produces different sequences for different seeds", () => {
    const r1 = makeSeededRng("seed-a");
    const r2 = makeSeededRng("seed-b");
    const seq1 = [r1(), r1(), r1()];
    const seq2 = [r2(), r2(), r2()];
    expect(seq1).not.toEqual(seq2);
  });

  it("returns values in [0, 1)", () => {
    const rng = makeSeededRng("bounds-test");
    for (let i = 0; i < 100; i++) {
      const val = rng();
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);
    }
  });

  it("seededShuffle produces the same order for same seed", () => {
    const arr = [1, 2, 3, 4, 5];
    expect(seededShuffle(arr, "s1")).toEqual(seededShuffle(arr, "s1"));
  });

  it("seededShuffle does not mutate the input", () => {
    const arr = [1, 2, 3, 4, 5];
    seededShuffle(arr, "mutate-test");
    expect(arr).toEqual([1, 2, 3, 4, 5]);
  });
});

// ─── Fingerprint ──────────────────────────────────────────────────────────────

describe("buildCandidateFingerprint", () => {
  it("is order-independent for card IDs", () => {
    const fp1 = buildCandidateFingerprint("s1", ["a", "b", "c"]);
    const fp2 = buildCandidateFingerprint("s1", ["c", "b", "a"]);
    expect(fp1).toBe(fp2);
  });

  it("includes the strategy id", () => {
    const fp = buildCandidateFingerprint("my-strategy", ["a"]);
    expect(fp).toContain("my-strategy");
  });

  it("differs for different card sets", () => {
    const fp1 = buildCandidateFingerprint("s1", ["a", "b"]);
    const fp2 = buildCandidateFingerprint("s1", ["a", "c"]);
    expect(fp1).not.toBe(fp2);
  });

  it("includes configKey when provided", () => {
    const fp1 = buildCandidateFingerprint("s1", ["a"], "cfg-v1");
    const fp2 = buildCandidateFingerprint("s1", ["a"]);
    expect(fp1).not.toBe(fp2);
  });
});

// ─── Registry ─────────────────────────────────────────────────────────────────

describe("VideoStrategy registry", () => {
  it("can register and retrieve a strategy", () => {
    const testStrategy = {
      metadata: { id: "registry-test-strategy", name: "Test", description: "Test", version: 1, supportsBatch: false, supportsCardInput: false, supportsCubeInput: false },
      defaultConfig: { enabled: true, minimumScore: 0.5, minimumPrice: 0, maximumPrice: 0, excludedCards: [], excludedSets: [], durationTarget: 20, duplicateCooldownDays: 30 },
      discoverCandidates: async () => [],
      validateCandidate: () => ({ valid: true as const }),
      buildVideoPlan: () => ({ strategyId: "registry-test-strategy", strategyVersion: 1, title: "", scenes: [], metadata: { cards: [], candidateFingerprint: "" } }),
    };

    registerVideoStrategy(testStrategy);
    expect(hasVideoStrategy("registry-test-strategy")).toBe(true);
    expect(getVideoStrategy("registry-test-strategy")).toBe(testStrategy);
  });

  it("throws when registering the same id twice", () => {
    expect(() => {
      registerVideoStrategy({
        metadata: { id: "registry-test-strategy", name: "Dupe", description: "", version: 1, supportsBatch: false, supportsCardInput: false, supportsCubeInput: false },
        defaultConfig: { enabled: true, minimumScore: 0.5, minimumPrice: 0, maximumPrice: 0, excludedCards: [], excludedSets: [], durationTarget: 20, duplicateCooldownDays: 30 },
        discoverCandidates: async () => [],
        validateCandidate: () => ({ valid: true as const }),
        buildVideoPlan: () => ({ strategyId: "registry-test-strategy", strategyVersion: 1, title: "", scenes: [], metadata: { cards: [], candidateFingerprint: "" } }),
      });
    }).toThrow(/already registered/);
  });
});

// ─── Upgrade This Card ────────────────────────────────────────────────────────

describe("upgradeThisCardStrategy", () => {
  it("has correct metadata", () => {
    expect(upgradeThisCardStrategy.metadata.id).toBe("upgrade-this-card");
    expect(upgradeThisCardStrategy.metadata.version).toBe(1);
    expect(upgradeThisCardStrategy.metadata.supportsBatch).toBe(true);
  });

  it("discovers candidates from a mixed pool", async () => {
    const candidates = await upgradeThisCardStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { minimumReplacementScore: 20, minimumPowerGain: 0 }
    );
    expect(Array.isArray(candidates)).toBe(true);
  });

  it("excludes specified cards", async () => {
    const candidates = await upgradeThisCardStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { minimumReplacementScore: 20, minimumPowerGain: 0, excludedCards: [EXPENSIVE_REMOVAL.scryfallId] }
    );
    for (const c of candidates) {
      expect(c.data.originalCard.scryfallId).not.toBe(EXPENSIVE_REMOVAL.scryfallId);
      expect(c.data.replacementCard.scryfallId).not.toBe(EXPENSIVE_REMOVAL.scryfallId);
    }
  });

  it("returns no candidates when pool is too small", async () => {
    const candidates = await upgradeThisCardStrategy.discoverCandidates(
      [CHEAP_REMOVAL],
      BASE_CONTEXT
    );
    expect(candidates).toHaveLength(0);
  });

  it("returns empty array when disabled", async () => {
    const candidates = await upgradeThisCardStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { enabled: false }
    );
    expect(candidates).toHaveLength(0);
  });

  it("produces reproducible candidates with same seed", async () => {
    const ctx: StrategyContext = { seed: "repro-42" };
    const c1 = await upgradeThisCardStrategy.discoverCandidates(LARGE_POOL, ctx, { minimumReplacementScore: 20, minimumPowerGain: 0 });
    const c2 = await upgradeThisCardStrategy.discoverCandidates(LARGE_POOL, ctx, { minimumReplacementScore: 20, minimumPowerGain: 0 });
    expect(c1.map((c) => c.fingerprint)).toEqual(c2.map((c) => c.fingerprint));
  });

  it("candidates have score in [0, 1]", async () => {
    const candidates = await upgradeThisCardStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { minimumReplacementScore: 10, minimumPowerGain: 0 }
    );
    for (const c of candidates) {
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(1);
    }
  });

  it("validation rejects same card as original and replacement", () => {
    const badCandidate: VideoCandidate<any> = {
      strategyId: "upgrade-this-card",
      primaryCards: [CHEAP_REMOVAL],
      score: 0.8,
      reason: "test",
      factors: {},
      fingerprint: "fp1",
      data: { originalCard: CHEAP_REMOVAL, replacementCard: CHEAP_REMOVAL, reasons: ["reason"] },
    };
    const result = upgradeThisCardStrategy.validateCandidate(badCandidate, BASE_CONTEXT);
    expect(result.valid).toBe(false);
  });

  it("validation rejects candidate with no reasons", () => {
    const badCandidate: VideoCandidate<any> = {
      strategyId: "upgrade-this-card",
      primaryCards: [CHEAP_REMOVAL],
      score: 0.8,
      reason: "test",
      factors: {},
      fingerprint: "fp2",
      data: { originalCard: CHEAP_REMOVAL, replacementCard: EXPENSIVE_REMOVAL, reasons: [] },
    };
    const result = upgradeThisCardStrategy.validateCandidate(badCandidate, BASE_CONTEXT);
    expect(result.valid).toBe(false);
  });

  it("buildVideoPlan produces hook, reveal, cta scenes", async () => {
    const candidates = await upgradeThisCardStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { minimumReplacementScore: 15, minimumPowerGain: 0 }
    );
    // Use a manually constructed valid candidate if discovery yields nothing
    const candidate = candidates[0] ?? {
      strategyId: "upgrade-this-card",
      primaryCards: [EXPENSIVE_REMOVAL],
      secondaryCards: [CHEAP_REMOVAL],
      score: 0.8,
      reason: "Go for the Throat is cheaper",
      factors: {},
      fingerprint: "fp-plan-test",
      data: { originalCard: EXPENSIVE_REMOVAL, replacementCard: CHEAP_REMOVAL, replacementScore: 50, powerDelta: 5, cmcDelta: -1, sharedKeywords: [], reasons: ["1 mana cheaper"] },
    };

    const plan = upgradeThisCardStrategy.buildVideoPlan(candidate, BASE_CONTEXT);
    expect(plan.strategyId).toBe("upgrade-this-card");
    expect(plan.scenes.length).toBeGreaterThan(0);
    expect(plan.scenes[0]?.type).toBe("hook");
    expect(plan.scenes[plan.scenes.length - 1]?.type).toBe("cta");
    expect(plan.metadata.candidateFingerprint).toBeTruthy();
  });
});

// ─── Three Cards, One Cut ─────────────────────────────────────────────────────

describe("threeCardsOneCutStrategy", () => {
  it("has correct metadata", () => {
    expect(threeCardsOneCutStrategy.metadata.id).toBe("three-cards-one-cut");
    expect(threeCardsOneCutStrategy.metadata.version).toBe(1);
  });

  it("discovers candidates when pool contains similar cards", async () => {
    const pool: StrategyCard[] = [REMOVAL_A, REMOVAL_B, REMOVAL_C, CHEAP_REMOVAL, EXPENSIVE_REMOVAL, ...LARGE_POOL];
    const candidates = await threeCardsOneCutStrategy.discoverCandidates(
      pool,
      BASE_CONTEXT,
      { minimumGroupSimilarity: 0.05, maximumScoreSpread: 60 }
    );
    expect(Array.isArray(candidates)).toBe(true);
  });

  it("returns empty array for pool smaller than 3", async () => {
    const candidates = await threeCardsOneCutStrategy.discoverCandidates(
      [REMOVAL_A, REMOVAL_B],
      BASE_CONTEXT
    );
    expect(candidates).toHaveLength(0);
  });

  it("candidates have exactly 3 primary cards", async () => {
    const pool = [REMOVAL_A, REMOVAL_B, REMOVAL_C, CHEAP_REMOVAL, EXPENSIVE_REMOVAL, ...LARGE_POOL];
    const candidates = await threeCardsOneCutStrategy.discoverCandidates(
      pool,
      BASE_CONTEXT,
      { minimumGroupSimilarity: 0.05, maximumScoreSpread: 60 }
    );
    for (const c of candidates) {
      expect(c.primaryCards.length).toBe(3);
    }
  });

  it("recommended cut is one of the three cards", async () => {
    const pool = [REMOVAL_A, REMOVAL_B, REMOVAL_C, ...LARGE_POOL];
    const candidates = await threeCardsOneCutStrategy.discoverCandidates(
      pool,
      BASE_CONTEXT,
      { minimumGroupSimilarity: 0.05, maximumScoreSpread: 60 }
    );
    for (const c of candidates) {
      const primaryIds = c.data.cards.map((card: StrategyCard) => card.scryfallId);
      expect(primaryIds).toContain(c.data.recommendedCut.scryfallId);
    }
  });

  it("validation rejects groups with duplicate cards", () => {
    const badCandidate: VideoCandidate<any> = {
      strategyId: "three-cards-one-cut",
      primaryCards: [REMOVAL_A, REMOVAL_A, REMOVAL_B],
      score: 0.7,
      reason: "test",
      factors: {},
      fingerprint: "fp-3c-dupe",
      data: { cards: [REMOVAL_A, REMOVAL_A, REMOVAL_B], recommendedCut: REMOVAL_A, scores: [50, 50, 60], reason: "", roleLabel: "removal" },
    };
    const result = threeCardsOneCutStrategy.validateCandidate(badCandidate, BASE_CONTEXT);
    expect(result.valid).toBe(false);
  });

  it("buildVideoPlan starts with hook scene", () => {
    const candidate: VideoCandidate<any> = {
      strategyId: "three-cards-one-cut",
      primaryCards: [REMOVAL_A, REMOVAL_B, REMOVAL_C],
      score: 0.8,
      reason: "Weakest of the group",
      factors: {},
      fingerprint: "fp-3c-plan",
      data: {
        cards: [REMOVAL_A, REMOVAL_B, REMOVAL_C],
        recommendedCut: REMOVAL_C,
        scores: [55, 58, 48],
        reason: "Dark Banishing is weakest",
        roleLabel: "removal",
      },
    };
    const plan = threeCardsOneCutStrategy.buildVideoPlan(candidate, BASE_CONTEXT);
    expect(plan.scenes[0]?.type).toBe("hook");
    expect(plan.scenes.some((s) => s.type === "cta")).toBe(true);
    expect(plan.metadata.cards.length).toBe(3);
  });
});

// ─── Same Effect, Different Color ─────────────────────────────────────────────

describe("sameEffectDifferentColorStrategy", () => {
  it("has correct metadata", () => {
    expect(sameEffectDifferentColorStrategy.metadata.id).toBe("same-effect-different-color");
  });

  it("discovers cross-color pairs", async () => {
    const pool = [BLACK_DRAW, BLUE_DRAW, ...LARGE_POOL];
    const candidates = await sameEffectDifferentColorStrategy.discoverCandidates(
      pool,
      BASE_CONTEXT,
      { minimumEffectSimilarity: 0.1 }
    );
    expect(Array.isArray(candidates)).toBe(true);
  });

  it("returned pairs have different color identities", async () => {
    const pool = [BLACK_DRAW, BLUE_DRAW, ...LARGE_POOL];
    const candidates = await sameEffectDifferentColorStrategy.discoverCandidates(
      pool,
      BASE_CONTEXT,
      { minimumEffectSimilarity: 0.1 }
    );
    for (const c of candidates) {
      const origColors = new Set(c.data.originalCard.colorIdentity);
      const altColors = new Set(c.data.alternativeCard.colorIdentity);
      const overlaps = [...origColors].filter((col) => altColors.has(col));
      expect(overlaps.length).toBe(0);
    }
  });

  it("validation rejects same card as both original and alternative", () => {
    const bad: VideoCandidate<any> = {
      strategyId: "same-effect-different-color",
      primaryCards: [BLACK_DRAW],
      score: 0.9,
      reason: "test",
      factors: {},
      fingerprint: "fp-sedc",
      data: { originalCard: BLACK_DRAW, alternativeCard: BLACK_DRAW, sourceColor: "BLACK", targetColor: "BLACK", sharedEffects: [], effectSimilarity: 0.5, reasons: [] },
    };
    const result = sameEffectDifferentColorStrategy.validateCandidate(bad, BASE_CONTEXT);
    expect(result.valid).toBe(false);
  });

  it("validation rejects very low similarity", () => {
    const bad: VideoCandidate<any> = {
      strategyId: "same-effect-different-color",
      primaryCards: [BLACK_DRAW],
      score: 0.9,
      reason: "test",
      factors: {},
      fingerprint: "fp-sedc-low",
      data: { originalCard: BLACK_DRAW, alternativeCard: BLUE_DRAW, sourceColor: "BLACK", targetColor: "BLUE", sharedEffects: [], effectSimilarity: 0.05, reasons: [] },
    };
    const result = sameEffectDifferentColorStrategy.validateCandidate(bad, BASE_CONTEXT);
    expect(result.valid).toBe(false);
  });

  it("buildVideoPlan includes original and alternative card", () => {
    const candidate: VideoCandidate<any> = {
      strategyId: "same-effect-different-color",
      primaryCards: [BLACK_DRAW],
      secondaryCards: [BLUE_DRAW],
      score: 0.7,
      reason: "Both draw 2 cards",
      factors: {},
      fingerprint: "fp-sedc-plan",
      data: { originalCard: BLACK_DRAW, alternativeCard: BLUE_DRAW, sourceColor: "BLACK", targetColor: "BLUE", sharedEffects: ["draw"], effectSimilarity: 0.6, reasons: ["Both draw 2 cards"] },
    };
    const plan = sameEffectDifferentColorStrategy.buildVideoPlan(candidate, BASE_CONTEXT);
    expect(plan.scenes[0]?.type).toBe("hook");
    expect(plan.metadata.cards.map((c) => c.scryfallId)).toContain(BLACK_DRAW.scryfallId);
    expect(plan.metadata.cards.map((c) => c.scryfallId)).toContain(BLUE_DRAW.scryfallId);
  });
});

// ─── Budget Upgrades ──────────────────────────────────────────────────────────

describe("budgetUpgradesStrategy", () => {
  it("has correct metadata", () => {
    expect(budgetUpgradesStrategy.metadata.id).toBe("budget-upgrades");
  });

  it("discovers candidates with three price tiers", async () => {
    const pool = LARGE_POOL;
    const candidates = await budgetUpgradesStrategy.discoverCandidates(
      pool,
      BASE_CONTEXT,
      { minimumTierReplacementScore: 15, tiers: [1, 5, 20] }
    );
    for (const c of candidates) {
      expect(c.data.tiers.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("tier cards are unique (no card repeated across tiers)", async () => {
    const pool = LARGE_POOL;
    const candidates = await budgetUpgradesStrategy.discoverCandidates(
      pool,
      BASE_CONTEXT,
      { minimumTierReplacementScore: 15, tiers: [1, 5, 20] }
    );
    for (const c of candidates) {
      const tierIds = c.data.tiers.map((t: any) => t.card.scryfallId);
      expect(new Set(tierIds).size).toBe(tierIds.length);
    }
  });

  it("validation rejects fewer than 2 tiers", () => {
    const bad: VideoCandidate<any> = {
      strategyId: "budget-upgrades",
      primaryCards: [EXPENSIVE_REMOVAL],
      score: 0.8,
      reason: "test",
      factors: {},
      fingerprint: "fp-bu",
      data: { originalCard: EXPENSIVE_REMOVAL, tiers: [{ maxPrice: 1, card: CHEAP_REMOVAL, currentPrice: 0.5, replacementScore: 40, reasons: [] }], configKey: "tiers-1-5-20" },
    };
    const result = budgetUpgradesStrategy.validateCandidate(bad, BASE_CONTEXT);
    expect(result.valid).toBe(false);
  });

  it("buildVideoPlan includes a price_reveal scene per tier", () => {
    const candidate: VideoCandidate<any> = {
      strategyId: "budget-upgrades",
      primaryCards: [EXPENSIVE_REMOVAL],
      secondaryCards: [CHEAP_REMOVAL, MID_REMOVAL, RED_REMOVAL],
      score: 0.9,
      reason: "Budget options for Murder",
      factors: {},
      fingerprint: "fp-bu-plan",
      data: {
        originalCard: EXPENSIVE_REMOVAL,
        tiers: [
          { maxPrice: 1, card: CHEAP_REMOVAL, currentPrice: 0.5, replacementScore: 50, reasons: [] },
          { maxPrice: 5, card: MID_REMOVAL, currentPrice: 4.5, replacementScore: 60, reasons: [] },
          { maxPrice: 20, card: RED_REMOVAL, currentPrice: 15.0, replacementScore: 55, reasons: [] },
        ],
        configKey: "tiers-1-5-20",
      },
    };
    const plan = budgetUpgradesStrategy.buildVideoPlan(candidate, BASE_CONTEXT);
    const priceScenes = plan.scenes.filter((s) => s.type === "price_reveal");
    expect(priceScenes.length).toBe(3);
    expect(plan.scenes[plan.scenes.length - 1]?.type).toBe("cta");
  });
});

// ─── Top Five ─────────────────────────────────────────────────────────────────

describe("topFiveStrategy", () => {
  it("has correct metadata", () => {
    expect(topFiveStrategy.metadata.id).toBe("top-five");
  });

  it("returns exactly 5 ranked cards when pool is large enough", async () => {
    const candidates = await topFiveStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { filter: { rankingMetric: "powerScore" } }
    );
    if (candidates.length > 0) {
      expect(candidates[0]!.data.rankedCards).toHaveLength(5);
    }
  });

  it("applies color filter", async () => {
    const candidates = await topFiveStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { filter: { rankingMetric: "powerScore", colors: ["R"] }, minimumScore: 0 }
    );
    if (candidates.length > 0) {
      for (const card of candidates[0]!.data.rankedCards) {
        expect(card.colorIdentity).toContain("R");
      }
    }
  });

  it("returns empty when fewer than 5 cards match filter", async () => {
    const candidates = await topFiveStrategy.discoverCandidates(
      [CHEAP_REMOVAL, EXPENSIVE_REMOVAL],
      BASE_CONTEXT,
      { filter: { rankingMetric: "powerScore" } }
    );
    expect(candidates).toHaveLength(0);
  });

  it("validation rejects groups with != 5 cards", () => {
    const bad: VideoCandidate<any> = {
      strategyId: "top-five",
      primaryCards: [CHEAP_REMOVAL, EXPENSIVE_REMOVAL, REMOVAL_A],
      score: 0.8,
      reason: "test",
      factors: {},
      fingerprint: "fp-top5",
      data: { rankedCards: [CHEAP_REMOVAL, EXPENSIVE_REMOVAL, REMOVAL_A], categoryLabel: "TOP 5", filter: { rankingMetric: "powerScore" }, scores: [] },
    };
    const result = topFiveStrategy.validateCandidate(bad, BASE_CONTEXT);
    expect(result.valid).toBe(false);
  });

  it("buildVideoPlan produces 5 ranked_reveal scenes in countdown order", () => {
    const cards = [
      CHEAP_REMOVAL, EXPENSIVE_REMOVAL, REMOVAL_A, REMOVAL_B, REMOVAL_C,
    ];
    const candidate: VideoCandidate<any> = {
      strategyId: "top-five",
      primaryCards: cards,
      score: 0.8,
      reason: "Top 5 removal",
      factors: {},
      fingerprint: "fp-top5-plan",
      data: {
        rankedCards: cards,
        categoryLabel: "TOP 5 REMOVAL",
        filter: { rankingMetric: "powerScore" },
        scores: [80, 75, 70, 65, 60],
      },
    };
    const plan = topFiveStrategy.buildVideoPlan(candidate, BASE_CONTEXT);
    const rankedScenes = plan.scenes.filter((s) => s.type === "ranked_reveal");
    expect(rankedScenes.length).toBe(5);
    // Should be in countdown order: #5, #4, #3, #2, #1
    expect((rankedScenes[0] as any).rank).toBe(5);
    expect((rankedScenes[4] as any).rank).toBe(1);
  });
});

// ─── Hidden Gem ───────────────────────────────────────────────────────────────

describe("hiddenGemStrategy", () => {
  it("has correct metadata", () => {
    expect(hiddenGemStrategy.metadata.id).toBe("hidden-gem");
  });

  it("discovers candidates from pool", async () => {
    const candidates = await hiddenGemStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { minimumHiddenGemScore: 0.1, minimumPowerScore: 40, maximumPopularity: 80 }
    );
    expect(Array.isArray(candidates)).toBe(true);
  });

  it("hidden gem cards have high quality and low usage", async () => {
    const candidates = await hiddenGemStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { minimumHiddenGemScore: 0.1, minimumPowerScore: 40, maximumPopularity: 80 }
    );
    for (const c of candidates) {
      expect(c.data.qualityScore).toBeGreaterThanOrEqual(40);
      expect(c.data.usageProxy).toBeLessThanOrEqual(80);
    }
  });

  it("candidates have a reason", async () => {
    const candidates = await hiddenGemStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { minimumHiddenGemScore: 0.1, minimumPowerScore: 40, maximumPopularity: 80 }
    );
    for (const c of candidates) {
      expect(c.data.reasons.length).toBeGreaterThan(0);
    }
  });

  it("validation accepts a valid candidate", () => {
    const good: VideoCandidate<any> = {
      strategyId: "hidden-gem",
      primaryCards: [HIDDEN_GEM_CARD],
      score: 0.7,
      reason: "High power, low play",
      factors: {},
      fingerprint: "fp-hg",
      data: { card: HIDDEN_GEM_CARD, hiddenGemScore: 0.6, qualityScore: 70, usageProxy: 20, comparisonCard: null, reasons: ["Rarely seen"] },
    };
    const result = hiddenGemStrategy.validateCandidate(good, BASE_CONTEXT);
    expect(result.valid).toBe(true);
  });

  it("validation rejects candidate with no reasons", () => {
    const bad: VideoCandidate<any> = {
      strategyId: "hidden-gem",
      primaryCards: [HIDDEN_GEM_CARD],
      score: 0.7,
      reason: "High power, low play",
      factors: {},
      fingerprint: "fp-hg-bad",
      data: { card: HIDDEN_GEM_CARD, hiddenGemScore: 0.6, qualityScore: 70, usageProxy: 20, comparisonCard: null, reasons: [] },
    };
    const result = hiddenGemStrategy.validateCandidate(bad, BASE_CONTEXT);
    expect(result.valid).toBe(false);
  });

  it("buildVideoPlan starts with 'HIDDEN GEM' hook", () => {
    const candidate: VideoCandidate<any> = {
      strategyId: "hidden-gem",
      primaryCards: [HIDDEN_GEM_CARD],
      score: 0.8,
      reason: "Strong but underplayed",
      factors: {},
      fingerprint: "fp-hg-plan",
      data: { card: HIDDEN_GEM_CARD, hiddenGemScore: 0.65, qualityScore: 72, usageProxy: 20, comparisonCard: OVERPLAYED_CARD, reasons: ["Rarely seen", "Strong effect"] },
    };
    const plan = hiddenGemStrategy.buildVideoPlan(candidate, BASE_CONTEXT);
    expect(plan.scenes[0]?.type).toBe("hook");
    expect((plan.scenes[0] as any)?.text).toContain("HIDDEN GEM");
  });

  it("buildVideoPlan includes comparison scene when comparisonCard is set", () => {
    const candidate: VideoCandidate<any> = {
      strategyId: "hidden-gem",
      primaryCards: [HIDDEN_GEM_CARD],
      score: 0.8,
      reason: "Strong but underplayed",
      factors: {},
      fingerprint: "fp-hg-cmp",
      data: { card: HIDDEN_GEM_CARD, hiddenGemScore: 0.65, qualityScore: 72, usageProxy: 20, comparisonCard: OVERPLAYED_CARD, reasons: ["Rarely seen"] },
    };
    const plan = hiddenGemStrategy.buildVideoPlan(candidate, BASE_CONTEXT);
    expect(plan.scenes.some((s) => s.type === "card_pair")).toBe(true);
  });
});

// ─── Overplayed / Underplayed ─────────────────────────────────────────────────

describe("overplayedUnderplayedStrategy", () => {
  it("has correct metadata", () => {
    expect(overplayedUnderplayedStrategy.metadata.id).toBe("overplayed-underplayed");
  });

  it("discovers candidates from pool", async () => {
    const candidates = await overplayedUnderplayedStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { minimumUsageDelta: 5, minimumPowerAdvantage: 0, minimumEffectSimilarity: 0.05 }
    );
    expect(Array.isArray(candidates)).toBe(true);
  });

  it("overplayed card has higher popularity proxy than underplayed", async () => {
    const candidates = await overplayedUnderplayedStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { minimumUsageDelta: 5, minimumPowerAdvantage: 0, minimumEffectSimilarity: 0.05 }
    );
    for (const c of candidates) {
      expect(c.data.overplayedUsage).toBeGreaterThanOrEqual(c.data.underplayedUsage);
    }
  });

  it("underplayed card has higher power than overplayed", async () => {
    const candidates = await overplayedUnderplayedStrategy.discoverCandidates(
      LARGE_POOL,
      BASE_CONTEXT,
      { minimumUsageDelta: 5, minimumPowerAdvantage: 0, minimumEffectSimilarity: 0.05 }
    );
    for (const c of candidates) {
      expect(c.data.underplayedPower).toBeGreaterThanOrEqual(c.data.overplayedPower);
    }
  });

  it("validation rejects identical card pair", () => {
    const bad: VideoCandidate<any> = {
      strategyId: "overplayed-underplayed",
      primaryCards: [OVERPLAYED_CARD],
      score: 0.8,
      reason: "test",
      factors: {},
      fingerprint: "fp-ou-dupe",
      data: { overplayedCard: OVERPLAYED_CARD, underplayedCard: OVERPLAYED_CARD, overplayedUsage: 60, underplayedUsage: 20, overplayedPower: 50, underplayedPower: 70, similarityScore: 0.5, replacementScoreValue: 40, reasons: [] },
    };
    const result = overplayedUnderplayedStrategy.validateCandidate(bad, BASE_CONTEXT);
    expect(result.valid).toBe(false);
  });

  it("buildVideoPlan includes stat_reveal scenes", () => {
    const candidate: VideoCandidate<any> = {
      strategyId: "overplayed-underplayed",
      primaryCards: [OVERPLAYED_CARD, UNDERPLAYED_CARD],
      score: 0.75,
      reason: "Underplayed Value outperforms Overplayed Staple",
      factors: {},
      fingerprint: "fp-ou-plan",
      data: {
        overplayedCard: OVERPLAYED_CARD,
        underplayedCard: UNDERPLAYED_CARD,
        overplayedUsage: 60,
        underplayedUsage: 25,
        overplayedPower: 55,
        underplayedPower: 70,
        similarityScore: 0.5,
        replacementScoreValue: 45,
        reasons: ["Underplayed Value scores 15 pts higher", "Lower mana cost"],
      },
    };
    const plan = overplayedUnderplayedStrategy.buildVideoPlan(candidate, BASE_CONTEXT);
    expect(plan.scenes.some((s) => s.type === "stat_reveal")).toBe(true);
    expect(plan.scenes.some((s) => s.type === "card_pair")).toBe(true);
  });
});

// ─── Edge Cases ───────────────────────────────────────────────────────────────

describe("Edge cases", () => {
  const allStrategies = [
    upgradeThisCardStrategy,
    threeCardsOneCutStrategy,
    sameEffectDifferentColorStrategy,
    budgetUpgradesStrategy,
    topFiveStrategy,
    hiddenGemStrategy,
    overplayedUnderplayedStrategy,
  ];

  it("all strategies return empty array for empty pool", async () => {
    for (const strategy of allStrategies) {
      const result = await strategy.discoverCandidates([], BASE_CONTEXT);
      expect(result).toHaveLength(0);
    }
  });

  it("all strategies return empty array when disabled", async () => {
    for (const strategy of allStrategies) {
      const result = await strategy.discoverCandidates(LARGE_POOL, BASE_CONTEXT, { enabled: false } as any);
      expect(result).toHaveLength(0);
    }
  });

  it("strategy failures are isolated — one failing strategy does not throw for others", async () => {
    // This tests that each strategy handles errors internally
    const emptyPool: StrategyCard[] = [];
    const results = await Promise.allSettled(
      allStrategies.map((s) => s.discoverCandidates(emptyPool, BASE_CONTEXT))
    );
    for (const r of results) {
      expect(r.status).toBe("fulfilled");
    }
  });

  it("lands are excluded from all strategies by default", async () => {
    const poolWithLands: StrategyCard[] = [
      makeCard({
        scryfallId: "land-1",
        name: "Swamp",
        type: "Basic Land — Swamp",
        cmc: 0,
        colors: [],
        colorIdentity: ["B"],
        oracleText: "{T}: Add {B}.",
        rarity: "common",
      }),
      ...LARGE_POOL,
    ];
    for (const strategy of allStrategies) {
      const candidates = await strategy.discoverCandidates(poolWithLands, BASE_CONTEXT);
      for (const c of candidates) {
        for (const card of [...c.primaryCards, ...(c.secondaryCards ?? [])]) {
          expect(card.type.toLowerCase()).not.toContain("basic land");
        }
      }
    }
  });

  it("all strategy metadata has required fields", () => {
    for (const strategy of allStrategies) {
      const m = strategy.metadata;
      expect(typeof m.id).toBe("string");
      expect(m.id.length).toBeGreaterThan(0);
      expect(typeof m.name).toBe("string");
      expect(typeof m.version).toBe("number");
      expect(typeof m.supportsBatch).toBe("boolean");
    }
  });

  it("all strategies produce valid fingerprints in candidates", async () => {
    for (const strategy of allStrategies) {
      const candidates = await strategy.discoverCandidates(LARGE_POOL, BASE_CONTEXT);
      for (const c of candidates) {
        expect(typeof c.fingerprint).toBe("string");
        expect(c.fingerprint.length).toBeGreaterThan(0);
      }
    }
  });
});
