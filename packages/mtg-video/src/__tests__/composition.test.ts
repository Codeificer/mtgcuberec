/**
 * Tests for the video composition system.
 *
 * Covers:
 *   - Composition validation (valid, invalid timeline, unknown template, missing cards)
 *   - P1P1 generator (candidate count, no duplicates, metadata, interestingness)
 *   - Template (scene building, option validation)
 *   - Duplicate detection (card fingerprints)
 *   - Batch generation
 */

import {
  validateComposition,
  registerTemplate,
  cardSetFingerprint,
  type VideoComposition,
  type CompositionCard,
} from "../index";
import { p1p1Generator, generateBatchP1P1 } from "../p1p1-generator";
import { p1p1DefaultTemplate } from "../p1p1-default-template";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeCard(
  partial: Partial<CompositionCard> & { scryfallId: string; name: string }
): CompositionCard {
  return {
    scryfallId: partial.scryfallId,
    name: partial.name,
    manaCost: partial.manaCost ?? null,
    cmc: partial.cmc ?? 3,
    colors: partial.colors ?? ["R"],
    colorIdentity: partial.colorIdentity ?? ["R"],
    type: partial.type ?? "Instant",
    oracleText: partial.oracleText ?? null,
    rarity: partial.rarity ?? "common",
    set: partial.set ?? "TST",
    collectorNumber: partial.collectorNumber ?? "1",
    imageUrl: partial.imageUrl ?? null,
    priceUsd: partial.priceUsd ?? null,
  };
}

const FIXTURE_CARDS: CompositionCard[] = [
  makeCard({ scryfallId: "aa1", name: "Lightning Bolt", cmc: 1, colors: ["R"], rarity: "common", type: "Instant", imageUrl: "https://example.com/bolt.jpg" }),
  makeCard({ scryfallId: "bb2", name: "Counterspell", cmc: 2, colors: ["U"], rarity: "common", type: "Instant", imageUrl: "https://example.com/counter.jpg" }),
  makeCard({ scryfallId: "cc3", name: "Dark Ritual", cmc: 1, colors: ["B"], rarity: "common", type: "Instant", imageUrl: "https://example.com/dark.jpg" }),
  makeCard({ scryfallId: "dd4", name: "Giant Growth", cmc: 1, colors: ["G"], rarity: "common", type: "Instant", imageUrl: "https://example.com/giant.jpg" }),
  makeCard({ scryfallId: "ee5", name: "Swords to Plowshares", cmc: 1, colors: ["W"], rarity: "uncommon", type: "Instant", imageUrl: "https://example.com/stp.jpg" }),
  makeCard({ scryfallId: "ff6", name: "Force of Will", cmc: 5, colors: ["U"], rarity: "rare", type: "Instant", imageUrl: "https://example.com/fow.jpg" }),
  makeCard({ scryfallId: "gg7", name: "Thoughtseize", cmc: 1, colors: ["B"], rarity: "rare", type: "Sorcery", imageUrl: "https://example.com/ts.jpg" }),
  makeCard({ scryfallId: "hh8", name: "Birds of Paradise", cmc: 1, colors: ["G"], rarity: "rare", type: "Creature", imageUrl: "https://example.com/bop.jpg" }),
];

// Register template for tests
registerTemplate(p1p1DefaultTemplate);

// ─── Composition Validation ───────────────────────────────────────────────────

describe("validateComposition", () => {
  function makeValidP1P1Composition(): VideoComposition {
    return {
      schemaVersion: 1,
      type: "p1p1",
      templateId: "p1p1-default",
      format: { width: 1080, height: 1920, fps: 30, codec: "h264", container: "mp4" },
      duration: 16,
      scenes: [
        { id: "s1", type: "intro", start: 0, duration: 2 },
        { id: "s2", type: "card_reveal", start: 2, duration: 2, cardIndices: [0] },
        { id: "s3", type: "card_reveal", start: 4, duration: 2, cardIndices: [1] },
        { id: "s4", type: "multi_card", start: 6, duration: 4, cardIndices: [0, 1] },
        { id: "s5", type: "call_to_action", start: 10, duration: 6 },
      ],
      content: {
        type: "p1p1",
        data: {
          cards: [FIXTURE_CARDS[0], FIXTURE_CARDS[1]],
          headline: "WHAT'S YOUR P1P1?",
          callToAction: "COMMENT YOUR PICK",
          revealPreferred: false,
        },
      },
      audio: [],
      status: "draft",
    };
  }

  it("accepts a valid composition", () => {
    const result = validateComposition(makeValidP1P1Composition());
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("rejects an unknown template", () => {
    const comp = makeValidP1P1Composition();
    comp.templateId = "nonexistent-template";
    const result = validateComposition(comp);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("Template not found"))).toBe(true);
  });

  it("rejects an unsupported schema version", () => {
    const comp = makeValidP1P1Composition();
    comp.schemaVersion = 99;
    const result = validateComposition(comp);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("schema version"))).toBe(true);
  });

  it("rejects a composition with no scenes", () => {
    const comp = makeValidP1P1Composition();
    comp.scenes = [];
    const result = validateComposition(comp);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("no scenes"))).toBe(true);
  });

  it("rejects a scene with zero duration", () => {
    const comp = makeValidP1P1Composition();
    comp.scenes[1].duration = 0;
    const result = validateComposition(comp);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("duration"))).toBe(true);
  });

  it("rejects duplicate cards in P1P1", () => {
    const comp = makeValidP1P1Composition();
    comp.content = {
      type: "p1p1",
      data: {
        cards: [FIXTURE_CARDS[0], FIXTURE_CARDS[0]],
        headline: "TEST",
        callToAction: "TEST",
        revealPreferred: false,
      },
    };
    const result = validateComposition(comp);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.toLowerCase().includes("duplicate"))).toBe(true);
  });

  it("rejects P1P1 with fewer than 2 cards", () => {
    const comp = makeValidP1P1Composition();
    comp.content = {
      type: "p1p1",
      data: {
        cards: [FIXTURE_CARDS[0]],
        headline: "TEST",
        callToAction: "TEST",
        revealPreferred: false,
      },
    };
    const result = validateComposition(comp);
    expect(result.valid).toBe(false);
  });
});

// ─── P1P1 Generator ───────────────────────────────────────────────────────────

describe("p1p1Generator", () => {
  it("generates the requested number of candidates", async () => {
    const result = await p1p1Generator.generateAutomatic(
      FIXTURE_CARDS,
      { candidateCount: 4, seed: "test-seed" }
    );
    expect(result.content.data.cards).toHaveLength(4);
  });

  it("generates 2 candidates when requested", async () => {
    const result = await p1p1Generator.generateAutomatic(
      FIXTURE_CARDS,
      { candidateCount: 2, seed: "test-2" }
    );
    expect(result.content.data.cards).toHaveLength(2);
  });

  it("does not produce duplicate cards", async () => {
    const result = await p1p1Generator.generateAutomatic(
      FIXTURE_CARDS,
      { candidateCount: 4, seed: "dedup-test" }
    );
    const ids = result.content.data.cards.map((c: CompositionCard) => c.scryfallId);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
  });

  it("all generated cards exist in the input pool", async () => {
    const poolIds = new Set(FIXTURE_CARDS.map((c) => c.scryfallId));
    const result = await p1p1Generator.generateAutomatic(
      FIXTURE_CARDS,
      { candidateCount: 4, seed: "exist-test" }
    );
    for (const card of result.content.data.cards) {
      expect(poolIds.has(card.scryfallId)).toBe(true);
    }
  });

  it("preserves generation metadata", async () => {
    const result = await p1p1Generator.generateAutomatic(
      FIXTURE_CARDS,
      { candidateCount: 4, seed: "meta-test" }
    );
    expect(result.metadata.generatorType).toBe("p1p1");
    expect(result.metadata.generatorVersion).toBe("p1p1-generator-v1");
    expect(result.metadata.mode).toBe("automatic");
    expect(result.metadata.seed).toBe("meta-test");
    expect(result.metadata.generatedAt).toBeTruthy();
    expect(result.metadata.cardScores).toHaveLength(4);
  });

  it("records a scenario interestingness score", async () => {
    const result = await p1p1Generator.generateAutomatic(
      FIXTURE_CARDS,
      { candidateCount: 4, seed: "interest-test" }
    );
    expect(typeof result.metadata.scenarioInterestingness).toBe("number");
    expect(result.metadata.scenarioInterestingness).toBeGreaterThanOrEqual(0);
    expect(result.metadata.scenarioInterestingness).toBeLessThanOrEqual(100);
  });

  it("produces a card fingerprint", async () => {
    const result = await p1p1Generator.generateAutomatic(
      FIXTURE_CARDS,
      { candidateCount: 4, seed: "fp-test" }
    );
    expect(result.metadata.candidateFingerprint).toBeTruthy();
  });

  it("throws if pool is too small for requested count", async () => {
    await expect(
      p1p1Generator.generateAutomatic(
        FIXTURE_CARDS.slice(0, 2),
        { candidateCount: 4 }
      )
    ).rejects.toThrow(/at least 4 cards/);
  });

  it("buildComposition produces a valid composition", async () => {
    const { content, metadata } = await p1p1Generator.generateAutomatic(
      FIXTURE_CARDS,
      { candidateCount: 4, seed: "build-test" }
    );
    const composition = p1p1Generator.buildComposition(
      content,
      "p1p1-default",
      {},
      metadata
    );
    const validation = validateComposition(composition);
    expect(validation.valid).toBe(true);
  });

  it("is reproducible with the same seed", async () => {
    const r1 = await p1p1Generator.generateAutomatic(FIXTURE_CARDS, { candidateCount: 4, seed: "repro" });
    const r2 = await p1p1Generator.generateAutomatic(FIXTURE_CARDS, { candidateCount: 4, seed: "repro" });
    expect(r1.metadata.candidateFingerprint).toBe(r2.metadata.candidateFingerprint);
  });
});

// ─── P1P1 Default Template ────────────────────────────────────────────────────

describe("p1p1DefaultTemplate", () => {
  it("builds scenes for a 4-card sequential composition", async () => {
    const { content } = await p1p1Generator.generateAutomatic(
      FIXTURE_CARDS,
      { candidateCount: 4, seed: "template-test" }
    );
    const comp = p1p1Generator.buildComposition(content, "p1p1-default");
    const scenes = p1p1DefaultTemplate.buildScenes(comp);

    // Should have: intro + 4 card reveals + multi_card + cta = 7 scenes
    expect(scenes.length).toBe(7);
    expect(scenes[0].type).toBe("intro");
    expect(scenes[1].type).toBe("card_reveal");
    expect(scenes[5].type).toBe("multi_card");
    expect(scenes[6].type).toBe("call_to_action");
  });

  it("builds scenes for simultaneous reveal style", async () => {
    const { content } = await p1p1Generator.generateAutomatic(
      FIXTURE_CARDS,
      { candidateCount: 4, seed: "simult-test" }
    );
    const comp = p1p1Generator.buildComposition(content, "p1p1-default", {
      revealStyle: "simultaneous",
    });
    const scenes = p1p1DefaultTemplate.buildScenes(comp);

    // Should have: intro + 1 simultaneous multi_card + cta = 3 scenes
    expect(scenes.length).toBe(3);
    expect(scenes[0].type).toBe("intro");
    expect(scenes[1].type).toBe("multi_card");
    expect(scenes[2].type).toBe("call_to_action");
  });

  it("validates options — rejects invalid cardRevealDuration", () => {
    const err = p1p1DefaultTemplate.validateOptions({ cardRevealDuration: 0.1 });
    expect(err).toBeTruthy();
    expect(err).toContain("cardRevealDuration");
  });

  it("validates options — accepts valid options", () => {
    const err = p1p1DefaultTemplate.validateOptions({
      cardRevealDuration: 2,
      revealStyle: "sequential",
      showPickNumbers: true,
    });
    expect(err).toBeNull();
  });

  it("throws for unsupported content type", async () => {
    const { content } = await p1p1Generator.generateAutomatic(
      FIXTURE_CARDS,
      { candidateCount: 4, seed: "type-test" }
    );
    const comp = p1p1Generator.buildComposition(content, "p1p1-default");
    // Mutate type to something unsupported
    const badComp = { ...comp, content: { ...comp.content, type: "card_comparison" } };
    expect(() =>
      p1p1DefaultTemplate.buildScenes(badComp as unknown as VideoComposition)
    ).toThrow(/only supports p1p1/);
  });
});

// ─── Duplicate Detection ──────────────────────────────────────────────────────

describe("cardSetFingerprint", () => {
  it("produces identical fingerprints for different orderings", () => {
    const fp1 = cardSetFingerprint(["aa1", "bb2", "cc3", "dd4"]);
    const fp2 = cardSetFingerprint(["dd4", "cc3", "bb2", "aa1"]);
    const fp3 = cardSetFingerprint(["bb2", "dd4", "aa1", "cc3"]);
    expect(fp1).toBe(fp2);
    expect(fp1).toBe(fp3);
  });

  it("produces different fingerprints for different card sets", () => {
    const fp1 = cardSetFingerprint(["aa1", "bb2"]);
    const fp2 = cardSetFingerprint(["aa1", "cc3"]);
    expect(fp1).not.toBe(fp2);
  });
});

// ─── Batch Generation ─────────────────────────────────────────────────────────

describe("generateBatchP1P1", () => {
  it("generates the requested number of scenarios", async () => {
    const results = await generateBatchP1P1(FIXTURE_CARDS, {
      count: 3,
      candidateCount: 4,
      seed: "batch-test",
    });
    expect(results.length).toBeLessThanOrEqual(3);
  });

  it("deduplicates identical card combinations", async () => {
    // With a small pool and forced seed, duplicates are likely
    const smallPool = FIXTURE_CARDS.slice(0, 4); // exactly 4 cards
    const results = await generateBatchP1P1(smallPool, {
      count: 5,
      candidateCount: 4,
      seed: "dedup-batch",
      deduplicate: true,
    });
    // All results should have unique fingerprints
    const fingerprints = results.map((r: { metadata: { candidateFingerprint?: string } }) => r.metadata.candidateFingerprint);
    const unique = new Set(fingerprints);
    expect(unique.size).toBe(fingerprints.length);
  });
});
