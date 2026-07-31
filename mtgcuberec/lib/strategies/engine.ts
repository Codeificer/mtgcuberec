/**
 * Draft Engine — pure, side-effect-free functions.
 *
 * All calculations follow INDEPTH-DRAFTING.md exactly.
 * Nothing here touches the database or produces side-effects.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DraftConfig = {
  totalPlayers: number;
  humanPlayerCount: number;
  cardsPerPack: number;
  roundCount: number;
  cardsSelectedPerTurn: number;
  cardsBurnedPerTurn: number;
  /** "left" | "right" | "alternating" */
  passingDirection: string;
  randomSeed?: string;
};

export type DraftCardEntry = {
  /** The CubeCard.id — unique per cube entry */
  cubeCardId: string;
  scryfallId: string;
  name: string;
  imageUrl?: string | null;
  manaCost?: string | null;
  cmc: number;
  colors: string[];
  colorIdentity: string[];
  type: string;
  oracleText?: string | null;
  rarity: string;
};

export type DraftCalc = {
  aiPlayerCount: number;
  packsPerRound: number;
  totalPacks: number;
  totalCardsRequired: number;
  cardsProcessedPerTurn: number;
  turnsPerPack: number;
  fullTurnsPerPack: number;
  finalTurnRemainingCards: number;
  selectedCardsPerPack: number;
  burnedCardsPerPack: number;
  totalDraftedCards: number;
  totalBurnedCards: number;
  unusedCubeCards: number;
};

export type TurnRequirements = {
  requiredSelections: number;
  requiredBurns: number;
};

export type ValidationError = {
  field: string;
  message: string;
};

// ---------------------------------------------------------------------------
// Seeded PRNG (Mulberry32 variant)
// ---------------------------------------------------------------------------

export function makePRNG(seed: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  let s = h || 1;
  return function next(): number {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}

/** Deterministic Fisher-Yates shuffle — mutates the array in-place. */
export function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

// ---------------------------------------------------------------------------
// Core calculations (Section 33 of spec)
// ---------------------------------------------------------------------------

export function calcDraft(cfg: DraftConfig, cubeCardCount: number): DraftCalc {
  const {
    totalPlayers,
    humanPlayerCount,
    cardsPerPack,
    roundCount,
    cardsSelectedPerTurn,
    cardsBurnedPerTurn,
  } = cfg;

  const aiPlayerCount = totalPlayers - humanPlayerCount;
  const packsPerRound = totalPlayers;
  const totalPacks = totalPlayers * roundCount;
  const totalCardsRequired = cardsPerPack * totalPlayers * roundCount;
  const cardsProcessedPerTurn = cardsSelectedPerTurn + cardsBurnedPerTurn;

  let turnsPerPack = 0;
  let fullTurnsPerPack = 0;
  let finalTurnRemainingCards = 0;
  let selectedCardsPerPack = 0;
  let burnedCardsPerPack = 0;

  if (cardsProcessedPerTurn > 0) {
    turnsPerPack = Math.ceil(cardsPerPack / cardsProcessedPerTurn);
    fullTurnsPerPack = Math.floor(cardsPerPack / cardsProcessedPerTurn);
    finalTurnRemainingCards = cardsPerPack % cardsProcessedPerTurn;

    if (finalTurnRemainingCards === 0) {
      // Every turn is a full turn
      selectedCardsPerPack = fullTurnsPerPack * cardsSelectedPerTurn;
      burnedCardsPerPack = fullTurnsPerPack * cardsBurnedPerTurn;
    } else {
      selectedCardsPerPack =
        fullTurnsPerPack * cardsSelectedPerTurn +
        Math.min(cardsSelectedPerTurn, finalTurnRemainingCards);
      burnedCardsPerPack =
        fullTurnsPerPack * cardsBurnedPerTurn +
        Math.max(0, finalTurnRemainingCards - cardsSelectedPerTurn);
    }
  }

  const totalDraftedCards = selectedCardsPerPack * totalPacks;
  const totalBurnedCards = burnedCardsPerPack * totalPacks;
  const unusedCubeCards = cubeCardCount - totalCardsRequired;

  return {
    aiPlayerCount,
    packsPerRound,
    totalPacks,
    totalCardsRequired,
    cardsProcessedPerTurn,
    turnsPerPack,
    fullTurnsPerPack,
    finalTurnRemainingCards,
    selectedCardsPerPack,
    burnedCardsPerPack,
    totalDraftedCards,
    totalBurnedCards,
    unusedCubeCards,
  };
}

// ---------------------------------------------------------------------------
// Final-turn behavior (Section 11 of spec)
// ---------------------------------------------------------------------------

/**
 * Given how many cards remain in a pack, returns exactly how many selections
 * and burns are required this turn.
 *
 * Priority: selections are always fulfilled before burns (spec §12).
 */
export function calcTurnRequirements(
  remainingCards: number,
  cardsSelectedPerTurn: number,
  cardsBurnedPerTurn: number,
): TurnRequirements {
  const requiredSelections = Math.min(cardsSelectedPerTurn, remainingCards);
  const remainingAfterSelections = remainingCards - requiredSelections;
  const requiredBurns = Math.min(cardsBurnedPerTurn, remainingAfterSelections);
  return { requiredSelections, requiredBurns };
}

// ---------------------------------------------------------------------------
// Config validation (Section 32 of spec)
// ---------------------------------------------------------------------------

export function validateDraftConfig(cfg: DraftConfig, cubeCardCount: number): ValidationError[] {
  const errors: ValidationError[] = [];
  const {
    totalPlayers,
    humanPlayerCount,
    cardsPerPack,
    roundCount,
    cardsSelectedPerTurn,
    cardsBurnedPerTurn,
  } = cfg;

  // §3 — total players must be at least 2
  if (totalPlayers < 2) {
    errors.push({ field: 'totalPlayers', message: 'Total players must be at least 2.' });
  }

  // humanPlayerCount must not be negative or exceed totalPlayers
  if (humanPlayerCount > totalPlayers) {
    errors.push({
      field: 'humanPlayerCount',
      message: `You configured ${totalPlayers} total players, but the human player count (${humanPlayerCount}) exceeds that.`,
    });
  }

  // roundCount must be at least 1
  if (roundCount < 1) {
    errors.push({ field: 'roundCount', message: 'There must be at least 1 round.' });
  }

  // §8 — cards selected per turn must be at least 1
  if (cardsSelectedPerTurn < 1) {
    errors.push({ field: 'cardsSelectedPerTurn', message: 'Cards selected per turn must be at least 1.' });
  }

  // §9 — cards burned per turn cannot be negative
  if (cardsBurnedPerTurn < 0) {
    errors.push({ field: 'cardsBurnedPerTurn', message: 'Cards burned per turn cannot be negative.' });
  }

  // §10 — cardsProcessedPerTurn must not exceed cardsPerPack
  const cardsProcessedPerTurn = cardsSelectedPerTurn + cardsBurnedPerTurn;
  if (cardsPerPack > 0 && cardsSelectedPerTurn >= 1 && cardsProcessedPerTurn > cardsPerPack) {
    errors.push({
      field: 'cardsProcessedPerTurn',
      message: `This configuration attempts to process ${cardsProcessedPerTurn} cards per turn, but each pack contains only ${cardsPerPack} cards.`,
    });
  }

  // §6 — cube must have enough cards
  if (cubeCardCount > 0) {
    const totalCardsRequired = cardsPerPack * totalPlayers * roundCount;
    if (totalCardsRequired > cubeCardCount) {
      errors.push({
        field: 'cubeSize',
        message: `This draft requires ${totalCardsRequired} cards, but the cube contains only ${cubeCardCount}. Reduce the number of players, cards per pack, or rounds.`,
      });
    }
  }

  return errors;
}

// ---------------------------------------------------------------------------
// Pack generation (Section 14 of spec)
// ---------------------------------------------------------------------------

export type GeneratedPack = {
  roundNumber: number;
  originSeat: number;
  cards: Array<DraftCardEntry & { slotKey: string }>;
};

/**
 * Randomly selects exactly totalCardsRequired entries from the cube,
 * then distributes them into packs.
 *
 * Returns packs[roundNumber][seatIndex].
 * Spec §14, §15.
 */
export function generatePacks(
  cubeCards: DraftCardEntry[],
  cfg: DraftConfig,
): GeneratedPack[][] {
  const { totalPlayers, roundCount, cardsPerPack, randomSeed } = cfg;
  const totalCardsRequired = cardsPerPack * totalPlayers * roundCount;

  // Shallow copy with slot keys before shuffling
  const pool: Array<DraftCardEntry & { slotKey: string }> = cubeCards.map((c, i) => ({
    ...c,
    slotKey: `s-${i}`,
  }));

  // Global shuffle to select the required subset
  const globalSeed = randomSeed ?? String(Date.now());
  const globalRng = makePRNG(`global:${globalSeed}`);
  shuffleInPlace(pool, globalRng);

  // Take only the required cards — extras are unused (spec §6)
  const selected = pool.slice(0, totalCardsRequired);

  const packs: GeneratedPack[][] = [];

  for (let r = 0; r < roundCount; r++) {
    const roundStart = r * totalPlayers * cardsPerPack;
    const roundCards = selected.slice(roundStart, roundStart + totalPlayers * cardsPerPack);

    // Re-stamp slot keys with round prefix for global uniqueness
    const roundPool = roundCards.map((c, i) => ({ ...c, slotKey: `${r}-${i}` }));

    // Per-round shuffle so each round has independently randomized packs
    const roundRng = makePRNG(`round:${globalSeed}:${r}`);
    shuffleInPlace(roundPool, roundRng);

    const roundPacks: GeneratedPack[] = [];
    for (let s = 0; s < totalPlayers; s++) {
      roundPacks.push({
        roundNumber: r,
        originSeat: s,
        cards: roundPool.slice(s * cardsPerPack, (s + 1) * cardsPerPack),
      });
    }
    packs.push(roundPacks);
  }

  return packs;
}

// ---------------------------------------------------------------------------
// Pack passing direction (Section 18 of spec)
// ---------------------------------------------------------------------------

/**
 * Returns the passing direction for a given 0-based round index.
 * "alternating": round 0 → left, round 1 → right, round 2 → left, …
 */
export function passingDirectionForRound(
  roundIndex: number,
  passingDirection: string,
): 'left' | 'right' {
  if (passingDirection === 'left') return 'left';
  if (passingDirection === 'right') return 'right';
  // alternating
  return roundIndex % 2 === 0 ? 'left' : 'right';
}

/**
 * Given a seat and direction, return the seat a pack passes TO.
 *
 * Spec §18:
 *   left  → nextSeat = (currentSeat + 1) % playerCount
 *   right → nextSeat = (currentSeat - 1 + playerCount) % playerCount
 */
export function nextSeatForPack(
  currentSeat: number,
  playerCount: number,
  direction: 'left' | 'right',
): number {
  if (direction === 'left') {
    return (currentSeat + 1) % playerCount;
  }
  return (currentSeat - 1 + playerCount) % playerCount;
}

// ---------------------------------------------------------------------------
// Turn-action validation (Section 23 of spec)
// ---------------------------------------------------------------------------

export type TurnActionInput = {
  pickedCardIds: string[];
  burnedCardIds: string[];
};

export type PackCardInfo = {
  id: string;
  status: string; // 'IN_PACK' | 'DRAFTED' | 'BURNED'
};

export type TurnValidationResult =
  | { valid: true }
  | { valid: false; reason: string };

export function validateTurnAction(
  input: TurnActionInput,
  packCards: PackCardInfo[],
  requiredSelections: number,
  requiredBurns: number,
): TurnValidationResult {
  const availableIds = new Set(
    packCards.filter(c => c.status === 'IN_PACK').map(c => c.id),
  );

  // Check exact counts (spec §23)
  if (input.pickedCardIds.length !== requiredSelections) {
    return {
      valid: false,
      reason: `Expected ${requiredSelections} selection(s), got ${input.pickedCardIds.length}.`,
    };
  }
  if (input.burnedCardIds.length !== requiredBurns) {
    return {
      valid: false,
      reason: `Expected ${requiredBurns} burn(s), got ${input.burnedCardIds.length}.`,
    };
  }

  // Check for duplicates within picks
  const pickedSet = new Set(input.pickedCardIds);
  if (pickedSet.size !== input.pickedCardIds.length) {
    return { valid: false, reason: 'Duplicate cards in selection.' };
  }

  // Check for duplicates within burns
  const burnedSet = new Set(input.burnedCardIds);
  if (burnedSet.size !== input.burnedCardIds.length) {
    return { valid: false, reason: 'Duplicate cards in burns.' };
  }

  // Check for overlap between picks and burns (spec §12)
  for (const id of input.pickedCardIds) {
    if (burnedSet.has(id)) {
      return { valid: false, reason: `A card cannot be both selected and burned.` };
    }
  }

  // Check all selected cards are in the pack (status IN_PACK only)
  for (const id of input.pickedCardIds) {
    if (!availableIds.has(id)) {
      return { valid: false, reason: `Selected card is not available in the pack.` };
    }
  }

  // Check all burned cards are in the pack (status IN_PACK only)
  for (const id of input.burnedCardIds) {
    if (!availableIds.has(id)) {
      return { valid: false, reason: `Burned card is not available in the pack.` };
    }
  }

  return { valid: true };
}

// ---------------------------------------------------------------------------
// AI strategy interface (Section 21 of spec)
// ---------------------------------------------------------------------------

export type AITurnInput = {
  packCards: PackCardInfo[];
  allPackCardDetails: DraftCardEntry[];
  alreadyDraftedIds: string[];
  requiredSelections: number;
  requiredBurns: number;
  round: number;
  turnInPack: number;
  seatPosition: number;
  seed: string;
};

export type AITurnOutput = {
  pickedCardIds: string[];
  burnedCardIds: string[];
};

/** AI strategy interface — implement this to add new strategies. */
export type AIStrategy = (input: AITurnInput) => AITurnOutput;

/**
 * Random AI strategy — guaranteed to produce a valid result.
 * Used as the default and as the fallback when another strategy fails (spec §22).
 */
export function randomAIStrategy(input: AITurnInput): AITurnOutput {
  const { packCards, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition } = input;

  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const pool = [...available];

  // Deterministic per-AI-action seed derived from draft context (spec §15)
  const rng = makePRNG(`ai:${seed}:${seatPosition}:${round}:${turnInPack}`);
  shuffleInPlace(pool, rng);

  const pickedCardIds = pool.slice(0, requiredSelections);
  const remaining = pool.slice(requiredSelections);
  const burnedCardIds = remaining.slice(0, requiredBurns);

  return { pickedCardIds, burnedCardIds };
}
