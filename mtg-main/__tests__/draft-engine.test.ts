/**
 * Tests for lib/strategies/engine.ts
 * Covers every requirement callout in INDEPTH-DRAFTING.md sections 36 & 37.
 */

import {
  calcDraft,
  calcTurnRequirements,
  validateDraftConfig,
  generatePacks,
  passingDirectionForRound,
  nextSeatForPack,
  validateTurnAction,
  randomAIStrategy,
  makePRNG,
} from '@/lib/strategies/engine';
import type { DraftConfig, DraftCardEntry } from '@/lib/strategies/engine';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeConfig(overrides: Partial<DraftConfig> = {}): DraftConfig {
  return {
    totalPlayers: 8,
    humanPlayerCount: 1,
    cardsPerPack: 15,
    roundCount: 3,
    cardsSelectedPerTurn: 1,
    cardsBurnedPerTurn: 0,
    passingDirection: 'alternating',
    ...overrides,
  };
}

function makeCards(count: number): DraftCardEntry[] {
  return Array.from({ length: count }, (_, i) => ({
    cubeCardId: `cc-${i}`,
    scryfallId: `sf-${i}`,
    name: `Card ${i}`,
    imageUrl: null,
    manaCost: null,
    cmc: 2,
    colors: [],
    colorIdentity: [],
    type: 'Creature',
    rarity: 'common',
  }));
}

// ---------------------------------------------------------------------------
// calcDraft
// ---------------------------------------------------------------------------

describe('calcDraft', () => {
  it('Example A: traditional cube draft', () => {
    const cfg = makeConfig({ totalPlayers: 8, cardsPerPack: 15, roundCount: 3, cardsSelectedPerTurn: 1, cardsBurnedPerTurn: 0 });
    const calc = calcDraft(cfg, 540);
    expect(calc.totalPacks).toBe(24);
    expect(calc.totalCardsRequired).toBe(360);
    expect(calc.turnsPerPack).toBe(15);
    expect(calc.selectedCardsPerPack).toBe(15);
    expect(calc.burnedCardsPerPack).toBe(0);
    expect(calc.totalDraftedCards).toBe(360);
    expect(calc.totalBurnedCards).toBe(0);
    expect(calc.unusedCubeCards).toBe(180);
  });

  it('Example B: pick one burn two', () => {
    const cfg = makeConfig({ totalPlayers: 2, cardsPerPack: 15, roundCount: 4, cardsSelectedPerTurn: 1, cardsBurnedPerTurn: 2 });
    const calc = calcDraft(cfg, 360);
    expect(calc.totalPacks).toBe(8);
    expect(calc.totalCardsRequired).toBe(120);
    expect(calc.turnsPerPack).toBe(5);
    expect(calc.selectedCardsPerPack).toBe(5);
    expect(calc.burnedCardsPerPack).toBe(10);
    expect(calc.totalDraftedCards).toBe(40);
    expect(calc.totalBurnedCards).toBe(80);
  });

  it('Example D: uneven final turn (14 cards, select 2, burn 1)', () => {
    const cfg = makeConfig({ totalPlayers: 6, cardsPerPack: 14, roundCount: 3, cardsSelectedPerTurn: 2, cardsBurnedPerTurn: 1 });
    const calc = calcDraft(cfg, 999);
    expect(calc.turnsPerPack).toBe(5);
    expect(calc.selectedCardsPerPack).toBe(10);
    expect(calc.burnedCardsPerPack).toBe(4);
    expect(calc.selectedCardsPerPack + calc.burnedCardsPerPack).toBe(14);
  });

  it('Example E: 11 cards, pick 1, burn 2', () => {
    const cfg = makeConfig({ totalPlayers: 2, cardsPerPack: 11, roundCount: 1, cardsSelectedPerTurn: 1, cardsBurnedPerTurn: 2 });
    const calc = calcDraft(cfg, 999);
    expect(calc.turnsPerPack).toBe(4);
    expect(calc.selectedCardsPerPack).toBe(4);
    expect(calc.burnedCardsPerPack).toBe(7);
    expect(calc.selectedCardsPerPack + calc.burnedCardsPerPack).toBe(11);
  });

  it('selectedCardsPerPack + burnedCardsPerPack always = cardsPerPack', () => {
    for (const cpp of [1, 5, 10, 14, 15, 16, 20, 30]) {
      for (const sel of [1, 2, 3]) {
        for (const burn of [0, 1, 2]) {
          if (sel + burn > cpp) continue;
          const cfg = makeConfig({ cardsPerPack: cpp, cardsSelectedPerTurn: sel, cardsBurnedPerTurn: burn });
          const calc = calcDraft(cfg, 9999);
          expect(calc.selectedCardsPerPack + calc.burnedCardsPerPack).toBe(cpp);
        }
      }
    }
  });

  it('totalDraftedCards + totalBurnedCards = totalCardsRequired', () => {
    const cfg = makeConfig({ totalPlayers: 8, cardsPerPack: 15, roundCount: 3, cardsSelectedPerTurn: 1, cardsBurnedPerTurn: 2 });
    const calc = calcDraft(cfg, 9999);
    expect(calc.totalDraftedCards + calc.totalBurnedCards).toBe(calc.totalCardsRequired);
  });

  it('aiPlayerCount = totalPlayers - humanPlayerCount', () => {
    const calc = calcDraft(makeConfig({ totalPlayers: 8, humanPlayerCount: 2 }), 999);
    expect(calc.aiPlayerCount).toBe(6);
  });
});

// ---------------------------------------------------------------------------
// calcTurnRequirements (final-turn behavior)
// ---------------------------------------------------------------------------

describe('calcTurnRequirements', () => {
  it('normal full turn', () => {
    expect(calcTurnRequirements(15, 1, 2)).toEqual({ requiredSelections: 1, requiredBurns: 2 });
  });

  it('pack has 2 cards remaining, select 1, burn 2 → select 1, burn 1', () => {
    expect(calcTurnRequirements(2, 1, 2)).toEqual({ requiredSelections: 1, requiredBurns: 1 });
  });

  it('pack has 1 card remaining, select 1, burn 2 → select 1, burn 0', () => {
    expect(calcTurnRequirements(1, 1, 2)).toEqual({ requiredSelections: 1, requiredBurns: 0 });
  });

  it('pack has 2 cards remaining, select 3, burn 1 → select 2, burn 0', () => {
    expect(calcTurnRequirements(2, 3, 1)).toEqual({ requiredSelections: 2, requiredBurns: 0 });
  });

  it('pack has 0 cards remaining → select 0, burn 0', () => {
    expect(calcTurnRequirements(0, 1, 2)).toEqual({ requiredSelections: 0, requiredBurns: 0 });
  });

  it('selections are always filled before burns', () => {
    const { requiredSelections, requiredBurns } = calcTurnRequirements(3, 1, 5);
    expect(requiredSelections).toBe(1);
    expect(requiredBurns).toBe(2); // only 2 remain after 1 selection
  });
});

// ---------------------------------------------------------------------------
// validateDraftConfig
// ---------------------------------------------------------------------------

describe('validateDraftConfig', () => {
  it('passes for valid traditional config', () => {
    const errors = validateDraftConfig(makeConfig(), 540);
    expect(errors).toHaveLength(0);
  });

  it('allows 0 human players (fully automated AI draft)', () => {
    const errors = validateDraftConfig(makeConfig({ humanPlayerCount: 0 }), 540);
    expect(errors.some(e => e.field === 'humanPlayerCount')).toBe(false);
  });

  it('requires at least 2 total players', () => {
    const errors = validateDraftConfig(makeConfig({ totalPlayers: 1 }), 540);
    expect(errors.some(e => e.field === 'totalPlayers')).toBe(true);
  });

  it('rejects negative burns', () => {
    const errors = validateDraftConfig(makeConfig({ cardsBurnedPerTurn: -1 }), 540);
    expect(errors.some(e => e.field === 'cardsBurnedPerTurn')).toBe(true);
  });

  it('rejects when cardsProcessedPerTurn > cardsPerPack', () => {
    const errors = validateDraftConfig(
      makeConfig({ cardsSelectedPerTurn: 10, cardsBurnedPerTurn: 10, cardsPerPack: 15 }),
      540,
    );
    expect(errors.some(e => e.field === 'cardsProcessedPerTurn')).toBe(true);
  });

  it('Example F: rejects when cube is too small', () => {
    // 6 players, 15 cards/pack, 3 rounds = 270 required; cube only 200
    const cfg = makeConfig({ totalPlayers: 6, cardsPerPack: 15, roundCount: 3 });
    const errors = validateDraftConfig(cfg, 200);
    expect(errors.some(e => e.field === 'cubeSize')).toBe(true);
    expect(errors[0]!.message).toContain('270');
    expect(errors[0]!.message).toContain('200');
  });

  it('allows exactly enough cube cards', () => {
    const cfg = makeConfig({ totalPlayers: 8, cardsPerPack: 15, roundCount: 3 });
    // 360 required; cube = 360
    const errors = validateDraftConfig(cfg, 360);
    expect(errors).toHaveLength(0);
  });

  it('allows cube larger than required', () => {
    const errors = validateDraftConfig(makeConfig(), 999);
    expect(errors).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// generatePacks
// ---------------------------------------------------------------------------

describe('generatePacks', () => {
  const cards = makeCards(360);
  const cfg = makeConfig({ totalPlayers: 8, cardsPerPack: 15, roundCount: 3 });

  it('generates correct number of rounds', () => {
    const packs = generatePacks(cards, cfg);
    expect(packs).toHaveLength(3);
  });

  it('generates correct number of packs per round', () => {
    const packs = generatePacks(cards, cfg);
    for (const round of packs) {
      expect(round).toHaveLength(8);
    }
  });

  it('each pack has exactly cardsPerPack cards', () => {
    const packs = generatePacks(cards, cfg);
    for (const round of packs) {
      for (const pack of round) {
        expect(pack.cards).toHaveLength(15);
      }
    }
  });

  it('no cube entry is duplicated across packs', () => {
    const packs = generatePacks(cards, cfg);
    const seen = new Set<string>();
    for (const round of packs) {
      for (const pack of round) {
        for (const card of pack.cards) {
          expect(seen.has(card.cubeCardId)).toBe(false);
          seen.add(card.cubeCardId);
        }
      }
    }
  });

  it('each pack has the correct roundNumber and originSeat', () => {
    const packs = generatePacks(cards, cfg);
    for (let r = 0; r < packs.length; r++) {
      for (let s = 0; s < packs[r]!.length; s++) {
        expect(packs[r]![s]!.roundNumber).toBe(r);
        expect(packs[r]![s]!.originSeat).toBe(s);
      }
    }
  });

  it('same seed produces identical packs', () => {
    const cfgSeeded = { ...cfg, randomSeed: 'test-seed-42' };
    const p1 = generatePacks(cards, cfgSeeded);
    const p2 = generatePacks(cards, cfgSeeded);
    for (let r = 0; r < p1.length; r++) {
      for (let s = 0; s < p1[r]!.length; s++) {
        const ids1 = p1[r]![s]!.cards.map(c => c.cubeCardId);
        const ids2 = p2[r]![s]!.cards.map(c => c.cubeCardId);
        expect(ids1).toEqual(ids2);
      }
    }
  });

  it('only uses totalCardsRequired cards (extras unused)', () => {
    const bigCards = makeCards(540);
    const packs = generatePacks(bigCards, cfg);
    const used = new Set<string>();
    for (const round of packs) {
      for (const pack of round) {
        for (const card of pack.cards) used.add(card.cubeCardId);
      }
    }
    expect(used.size).toBe(360);
  });
});

// ---------------------------------------------------------------------------
// passingDirectionForRound & nextSeatForPack
// ---------------------------------------------------------------------------

describe('passingDirectionForRound', () => {
  it('alternating: even rounds pass left', () => {
    expect(passingDirectionForRound(0, 'alternating')).toBe('left');
    expect(passingDirectionForRound(2, 'alternating')).toBe('left');
  });

  it('alternating: odd rounds pass right', () => {
    expect(passingDirectionForRound(1, 'alternating')).toBe('right');
    expect(passingDirectionForRound(3, 'alternating')).toBe('right');
  });

  it('fixed left always returns left', () => {
    for (let r = 0; r < 5; r++) expect(passingDirectionForRound(r, 'left')).toBe('left');
  });

  it('fixed right always returns right', () => {
    for (let r = 0; r < 5; r++) expect(passingDirectionForRound(r, 'right')).toBe('right');
  });
});

describe('nextSeatForPack', () => {
  it('left passing wraps correctly at the end', () => {
    // spec: left → (seat + 1) % n
    expect(nextSeatForPack(3, 4, 'left')).toBe(0);
    expect(nextSeatForPack(0, 4, 'left')).toBe(1);
  });

  it('right passing wraps correctly at start', () => {
    // spec: right → (seat - 1 + n) % n
    expect(nextSeatForPack(0, 4, 'right')).toBe(3);
    expect(nextSeatForPack(3, 4, 'right')).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// validateTurnAction
// ---------------------------------------------------------------------------

describe('validateTurnAction', () => {
  const packCards = [
    { id: 'a', status: 'IN_PACK' },
    { id: 'b', status: 'IN_PACK' },
    { id: 'c', status: 'IN_PACK' },
    { id: 'd', status: 'DRAFTED' },
  ];

  it('accepts a valid pick+burn action', () => {
    const r = validateTurnAction({ pickedCardIds: ['a'], burnedCardIds: ['b'] }, packCards, 1, 1);
    expect(r.valid).toBe(true);
  });

  it('rejects when too few picks', () => {
    const r = validateTurnAction({ pickedCardIds: [], burnedCardIds: [] }, packCards, 1, 0);
    expect(r.valid).toBe(false);
  });

  it('rejects duplicate picks', () => {
    const r = validateTurnAction({ pickedCardIds: ['a', 'a'], burnedCardIds: [] }, packCards, 2, 0);
    expect(r.valid).toBe(false);
  });

  it('rejects card selected as both picked and burned', () => {
    const r = validateTurnAction({ pickedCardIds: ['a'], burnedCardIds: ['a'] }, packCards, 1, 1);
    expect(r.valid).toBe(false);
  });

  it('rejects card not in pack', () => {
    const r = validateTurnAction({ pickedCardIds: ['z'], burnedCardIds: [] }, packCards, 1, 0);
    expect(r.valid).toBe(false);
  });

  it('rejects already drafted card', () => {
    // card 'd' has status 'DRAFTED'
    const r = validateTurnAction({ pickedCardIds: ['d'], burnedCardIds: [] }, packCards, 1, 0);
    expect(r.valid).toBe(false);
  });

  it('rejects too many burns', () => {
    const r = validateTurnAction({ pickedCardIds: ['a'], burnedCardIds: ['b', 'c'] }, packCards, 1, 1);
    expect(r.valid).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// randomAIStrategy (AI fallback)
// ---------------------------------------------------------------------------

describe('randomAIStrategy', () => {
  const packCards = makeCards(5).map((_c, i) => ({ id: `id-${i}`, status: 'IN_PACK' }));
  const base = {
    packCards,
    allPackCardDetails: [],
    alreadyDraftedIds: [],
    round: 0,
    turnInPack: 0,
    seatPosition: 1,
    seed: 'test',
  };

  it('returns exactly the required selections and burns', () => {
    const result = randomAIStrategy({ ...base, requiredSelections: 2, requiredBurns: 1 });
    expect(result.pickedCardIds).toHaveLength(2);
    expect(result.burnedCardIds).toHaveLength(1);
  });

  it('picks and burns are disjoint', () => {
    const result = randomAIStrategy({ ...base, requiredSelections: 2, requiredBurns: 2 });
    const picked = new Set(result.pickedCardIds);
    for (const id of result.burnedCardIds) {
      expect(picked.has(id)).toBe(false);
    }
  });

  it('only returns IN_PACK cards', () => {
    const mixed = [
      { id: 'x', status: 'IN_PACK' },
      { id: 'y', status: 'DRAFTED' },
      { id: 'z', status: 'IN_PACK' },
    ];
    const result = randomAIStrategy({ ...base, packCards: mixed, requiredSelections: 1, requiredBurns: 0 });
    expect(result.pickedCardIds[0]).not.toBe('y');
  });

  it('is deterministic for the same seed and context', () => {
    const r1 = randomAIStrategy({ ...base, requiredSelections: 1, requiredBurns: 1 });
    const r2 = randomAIStrategy({ ...base, requiredSelections: 1, requiredBurns: 1 });
    expect(r1.pickedCardIds).toEqual(r2.pickedCardIds);
    expect(r1.burnedCardIds).toEqual(r2.burnedCardIds);
  });
});

// ---------------------------------------------------------------------------
// makePRNG
// ---------------------------------------------------------------------------

describe('makePRNG', () => {
  it('returns values in [0, 1)', () => {
    const rng = makePRNG('seed');
    for (let i = 0; i < 100; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('same seed produces same sequence', () => {
    const a = makePRNG('abc');
    const b = makePRNG('abc');
    for (let i = 0; i < 20; i++) {
      expect(a()).toBe(b());
    }
  });

  it('different seeds produce different sequences', () => {
    const a = makePRNG('seed1');
    const b = makePRNG('seed2');
    let different = false;
    for (let i = 0; i < 20; i++) {
      if (a() !== b()) { different = true; break; }
    }
    expect(different).toBe(true);
  });
});
