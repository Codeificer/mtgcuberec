/**
 * Transparent Commander deck-strength estimate used for before/after upgrade
 * comparisons. This is intentionally a heuristic, not an official Commander
 * bracket ruling: intent, known combos, and a metagame cannot be recovered
 * perfectly from Oracle text alone.
 */

export const DECK_STRENGTH_MODEL_VERSION = "deck-strength-v1";
export const DECK_STRENGTH_GAME_CHANGERS_AS_OF = "2026-02-09";

export type DeckStrengthCard = {
  oracleId?: string;
  name: string;
  manaValue?: number | null;
  typeLine?: string | null;
  oracleText?: string | null;
  keywords?: readonly string[];
  power?: string | null;
  toughness?: string | null;
  quantity?: number;
};

export type DeckStrengthComponents = {
  acceleration: number;
  cardAdvantage: number;
  interaction: number;
  consistency: number;
  resilience: number;
  finishingPower: number;
  manaEfficiency: number;
  synergy: number;
  manaBase: number;
  cardQuality: number;
};

export type DeckStrengthSignals = {
  totalCards: number;
  nonlandCards: number;
  landCards: number;
  averageNonlandManaValue: number;
  acceleration: number;
  cardAdvantage: number;
  interaction: number;
  boardWipes: number;
  tutors: number;
  efficientTutors: number;
  protectionAndRecursion: number;
  finishers: number;
  fastMana: number;
  extraTurns: number;
  massLandDenial: number;
  gameChangers: string[];
};

export type CommanderBracketEstimate = {
  bracket: 1 | 2 | 3 | 4 | 5;
  label: "Exhibition" | "Core" | "Upgraded" | "Optimized" | "cEDH";
  expectedEarliestEndTurn: number | null;
  rationale: string[];
};

export type DeckStrengthResult = {
  modelVersion: typeof DECK_STRENGTH_MODEL_VERSION;
  score: number;
  edhPowerLevel: number;
  estimatedCommanderBracket: CommanderBracketEstimate;
  components: DeckStrengthComponents;
  signals: DeckStrengthSignals;
  confidence: number;
  disclaimer: string;
};

export type DeckStrengthChange = {
  sourceOracleId?: string;
  sourceName?: string;
  candidate: DeckStrengthCard;
};

export type DeckStrengthDelta = {
  before: DeckStrengthResult;
  after: DeckStrengthResult;
  delta: number;
  improved: boolean;
  marker: "DECK_IMPROVED" | "NO_MEASURABLE_IMPROVEMENT";
};

export type DeckStrengthOptions = {
  /** Bracket 5 is a competitive mindset, so it is never inferred by default. */
  competitiveIntent?: boolean;
};

const GAME_CHANGERS = new Set(
  [
    "Ad Nauseam",
    "Ancient Tomb",
    "Aura Shards",
    "Biorhythm",
    "Bolas's Citadel",
    "Braids, Cabal Minion",
    "Chrome Mox",
    "Coalition Victory",
    "Consecrated Sphinx",
    "Crop Rotation",
    "Cyclonic Rift",
    "Deflecting Swat",
    "Demonic Tutor",
    "Drannith Magistrate",
    "Enlightened Tutor",
    "Farewell",
    "Field of the Dead",
    "Fierce Guardianship",
    "Force of Will",
    "Gaea's Cradle",
    "Gamble",
    "Gifts Ungiven",
    "Glacial Chasm",
    "Grand Arbiter Augustin IV",
    "Grim Monolith",
    "Humility",
    "Imperial Seal",
    "Intuition",
    "Jeska's Will",
    "Lion's Eye Diamond",
    "Mana Vault",
    "Mishra's Workshop",
    "Mox Diamond",
    "Mystical Tutor",
    "Narset, Parter of Veils",
    "Natural Order",
    "Necropotence",
    "Notion Thief",
    "Opposition Agent",
    "Orcish Bowmasters",
    "Panoptic Mirror",
    "Rhystic Study",
    "Seedborn Muse",
    "Serra's Sanctum",
    "Smothering Tithe",
    "Survival of the Fittest",
    "Teferi's Protection",
    "Tergrid, God of Fright",
    "Thassa's Oracle",
    "The One Ring",
    "The Tabernacle at Pendrell Vale",
    "Underworld Breach",
    "Vampiric Tutor",
    "Worldly Tutor",
  ].map(normalizeName),
);

const FAST_MANA_NAMES = new Set(
  [
    "Ancient Tomb",
    "Chrome Mox",
    "Dark Ritual",
    "Dockside Extortionist",
    "Gemstone Caverns",
    "Grim Monolith",
    "Jeweled Lotus",
    "Lion's Eye Diamond",
    "Lotus Petal",
    "Mana Vault",
    "Mishra's Workshop",
    "Mox Amber",
    "Mox Diamond",
    "Mox Opal",
    "Sol Ring",
  ].map(normalizeName),
);

const STRONG_KEYWORD_WEIGHTS: Readonly<Record<string, number>> = {
  ward: 5,
  hexproof: 6,
  indestructible: 5,
  double_strike: 5,
  lifelink: 3,
  flying: 2,
  haste: 3,
  menace: 1,
  deathtouch: 2,
  vigilance: 1,
  cascade: 5,
  storm: 7,
  discover: 4,
};

function normalizeName(value: string): string {
  return value.trim().toLowerCase();
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function quantity(card: DeckStrengthCard): number {
  const value = Number(card.quantity ?? 1);
  return Number.isFinite(value) ? Math.max(1, Math.trunc(value)) : 1;
}

function numericStat(value: string | null | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  return Number(value);
}

function isLand(card: DeckStrengthCard): boolean {
  return /(?:^|\s|—)land(?:\s|$|—)/i.test(card.typeLine ?? "");
}

function nonlandEfficiency(card: DeckStrengthCard): number {
  const manaValue = Math.max(0, Number(card.manaValue ?? 0));
  return clamp(1.35 - Math.max(0, manaValue - 1) * 0.13, 0.45, 1.35);
}

function saturatingScore(value: number, target: number, floor = 8): number {
  if (value <= 0) return floor;
  return clamp(floor + (100 - floor) * (1 - Math.exp(-value / target)));
}

function creatureTypes(typeLine: string | null | undefined): string[] {
  const match = String(typeLine ?? "").match(/Creature\s+—\s+(.+)$/i);
  if (!match?.[1]) return [];
  return match[1]
    .split(/\s+/)
    .map((value) => value.toLowerCase())
    .filter((value) => value && value !== "and");
}

function bracketEstimate(
  score: number,
  signals: DeckStrengthSignals,
  competitiveIntent: boolean,
): CommanderBracketEstimate {
  let bracket: 1 | 2 | 3 | 4 | 5;
  if (
    competitiveIntent &&
    score >= 78 &&
    (signals.fastMana >= 3 || signals.efficientTutors >= 3)
  ) {
    bracket = 5;
  } else if (
    score >= 70 ||
    signals.fastMana >= 4 ||
    signals.massLandDenial >= 2 ||
    signals.gameChangers.length >= 4
  ) {
    bracket = 4;
  } else if (
    score >= 47 ||
    signals.gameChangers.length > 0 ||
    signals.extraTurns > 0
  ) {
    bracket = 3;
  } else if (score >= 25) {
    bracket = 2;
  } else {
    bracket = 1;
  }

  const labels = {
    1: "Exhibition",
    2: "Core",
    3: "Upgraded",
    4: "Optimized",
    5: "cEDH",
  } as const;
  const expectedTurns = { 1: 10, 2: 9, 3: 7, 4: 5, 5: null } as const;
  const rationale = [`Strength score ${score}/100 maps to ${labels[bracket]}.`];
  if (signals.gameChangers.length > 0) {
    rationale.push(
      `${signals.gameChangers.length} current Game Changer${signals.gameChangers.length === 1 ? "" : "s"} detected.`,
    );
  }
  if (signals.fastMana > 0)
    rationale.push(`${signals.fastMana} fast-mana card(s) detected.`);
  if (signals.efficientTutors > 0)
    rationale.push(`${signals.efficientTutors} efficient tutor(s) detected.`);
  if (!competitiveIntent && score >= 78) {
    rationale.push(
      "Bracket 5 was not inferred because cEDH requires competitive intent and metagame context.",
    );
  }

  return {
    bracket,
    label: labels[bracket],
    expectedEarliestEndTurn: expectedTurns[bracket],
    rationale,
  };
}

export function calculateDeckStrength(
  cards: readonly DeckStrengthCard[],
  options: DeckStrengthOptions = {},
): DeckStrengthResult {
  let totalCards = 0;
  let landCards = 0;
  let nonlandCards = 0;
  let nonlandManaTotal = 0;
  let acceleration = 0;
  let cardAdvantage = 0;
  let interaction = 0;
  let boardWipes = 0;
  let tutors = 0;
  let efficientTutors = 0;
  let protectionAndRecursion = 0;
  let finishers = 0;
  let fastMana = 0;
  let extraTurns = 0;
  let massLandDenial = 0;
  let fixingLands = 0;
  let lowCostCards = 0;
  let cardQualityTotal = 0;
  let oracleTextCards = 0;
  const gameChangers = new Set<string>();
  const keywordCounts = new Map<string, number>();
  const creatureTypeCounts = new Map<string, number>();

  for (const card of cards) {
    const copies = quantity(card);
    const text = String(card.oracleText ?? "").toLowerCase();
    const typeLine = String(card.typeLine ?? "");
    const name = normalizeName(card.name);
    const manaValue = Math.max(0, Number(card.manaValue ?? 0));
    const land = isLand(card);
    const efficiency = land ? 1 : nonlandEfficiency(card);
    totalCards += copies;
    if (text) oracleTextCards += copies;

    if (land) {
      landCards += copies;
      if (/add \{?[wubrg]\}?|any color|any type/i.test(text))
        fixingLands += copies;
    } else {
      nonlandCards += copies;
      nonlandManaTotal += manaValue * copies;
      if (manaValue <= 2) lowCostCards += copies;
    }

    const isLandRamp =
      /search your library for (?:a|up to \w+) (?:basic )?land/i.test(text);
    const makesMana = /add (?:\{|one|two|three|an amount|x mana)/i.test(text);
    const makesTreasure = /create [^.]*treasure token/i.test(text);
    if (!land && (isLandRamp || makesMana || makesTreasure)) {
      acceleration += efficiency * copies;
    }

    if (
      /draw (?:a|one|two|three|four|x|\d+) cards?|draw cards equal|exile the top [^.]*you may (?:play|cast)|look at the top [^.]*put [^.]*into your hand/i.test(
        text,
      )
    ) {
      cardAdvantage += efficiency * copies;
    }

    if (
      /counter target|destroy target|exile target|return target [^.]* to (?:its owner's|their) hand|target player sacrifices|deals? \d+ damage to any target/i.test(
        text,
      )
    ) {
      interaction += efficiency * copies;
    }
    if (
      /destroy all|exile all|return all [^.]* to their owners' hands|all creatures get -\d+\/-\d+|each player sacrifices (?:all|\d+)/i.test(
        text,
      )
    ) {
      boardWipes += copies;
      interaction += 1.35 * copies;
    }

    const tutor =
      /search your library for (?:a|an|up to one|any) (?!basic land|land)[^.]*card/i.test(
        text,
      );
    if (tutor) {
      tutors += copies;
      if (manaValue <= 2 || /put (?:it|that card) into your hand/i.test(text)) {
        efficientTutors += copies;
      }
    }

    if (
      /hexproof|indestructible|phase out|regenerate|return [^.]* from your graveyard|cast [^.]* from your graveyard|protection from/i.test(
        `${text} ${(card.keywords ?? []).join(" ").toLowerCase()}`,
      )
    ) {
      protectionAndRecursion += efficiency * copies;
    }

    if (
      /you win the game|loses? the game|double [^.]* damage|additional combat phase|infect|toxic|each opponent loses [^.]* life/i.test(
        text,
      )
    ) {
      finishers += efficiency * copies;
    }
    if (/take an extra turn|extra turn after this one/i.test(text)) {
      extraTurns += copies;
      finishers += efficiency * copies;
    }
    if (
      /destroy all lands|lands don't untap|players can't untap lands|lands are (?:mountains|islands|swamps|plains|forests)/i.test(
        text,
      )
    ) {
      massLandDenial += copies;
    }

    if (FAST_MANA_NAMES.has(name)) fastMana += copies;
    if (GAME_CHANGERS.has(name)) gameChangers.add(card.name);

    for (const keywordValue of card.keywords ?? []) {
      const keyword = keywordValue.toLowerCase().replace(/\s+/g, "_");
      keywordCounts.set(keyword, (keywordCounts.get(keyword) ?? 0) + copies);
    }
    for (const creatureType of creatureTypes(typeLine)) {
      creatureTypeCounts.set(
        creatureType,
        (creatureTypeCounts.get(creatureType) ?? 0) + copies,
      );
    }

    if (!land) {
      let quality = 38 - Math.max(0, manaValue - 3) * 3;
      const actionCount = [
        isLandRamp || makesMana || makesTreasure,
        /draw |exile the top/i.test(text),
        /counter target|destroy target|exile target/i.test(text),
        tutor,
        /you win the game|extra turn|additional combat/i.test(text),
      ].filter(Boolean).length;
      quality += actionCount * 8;
      for (const keywordValue of card.keywords ?? []) {
        quality +=
          STRONG_KEYWORD_WEIGHTS[
            keywordValue.toLowerCase().replace(/\s+/g, "_")
          ] ?? 0.5;
      }
      const power = numericStat(card.power);
      const toughness = numericStat(card.toughness);
      if (power !== null && toughness !== null) {
        quality += clamp((power + toughness - manaValue * 2) * 2.5, -10, 15);
      }
      if (GAME_CHANGERS.has(name)) quality += 18;
      if (FAST_MANA_NAMES.has(name)) quality += 12;
      cardQualityTotal += clamp(quality) * copies;
    }
  }

  const averageNonlandManaValue =
    nonlandCards > 0 ? nonlandManaTotal / nonlandCards : 0;
  const repeatedKeywords = [...keywordCounts.values()].reduce(
    (sum, count) => sum + Math.max(0, count - 1),
    0,
  );
  const largestCreatureType = Math.max(0, ...creatureTypeCounts.values());
  const keywordSynergy = nonlandCards > 0 ? repeatedKeywords / nonlandCards : 0;
  const typalSynergy =
    nonlandCards > 0 ? largestCreatureType / nonlandCards : 0;
  const lowCostShare = nonlandCards > 0 ? lowCostCards / nonlandCards : 0;

  const components: DeckStrengthComponents = {
    acceleration: round(saturatingScore(acceleration + fastMana * 1.5, 8)),
    cardAdvantage: round(saturatingScore(cardAdvantage, 9)),
    interaction: round(saturatingScore(interaction + boardWipes * 0.75, 9)),
    consistency: round(saturatingScore(tutors + efficientTutors * 1.5, 5, 12)),
    resilience: round(saturatingScore(protectionAndRecursion, 7)),
    finishingPower: round(
      saturatingScore(
        finishers +
          extraTurns * 1.5 +
          massLandDenial +
          gameChangers.size * 0.35,
        6,
      ),
    ),
    manaEfficiency: round(
      clamp(56 + (3.45 - averageNonlandManaValue) * 15 + lowCostShare * 22),
    ),
    synergy: round(clamp(18 + keywordSynergy * 70 + typalSynergy * 58)),
    manaBase: round(
      clamp(
        92 -
          Math.abs(landCards - Math.max(1, totalCards) * 0.37) * 3.5 +
          (landCards > 0 ? (fixingLands / landCards) * 18 : 0),
      ),
    ),
    cardQuality: round(nonlandCards > 0 ? cardQualityTotal / nonlandCards : 0),
  };

  const weightedScore =
    components.acceleration * 0.12 +
    components.cardAdvantage * 0.11 +
    components.interaction * 0.12 +
    components.consistency * 0.11 +
    components.resilience * 0.07 +
    components.finishingPower * 0.1 +
    components.manaEfficiency * 0.11 +
    components.synergy * 0.1 +
    components.manaBase * 0.06 +
    components.cardQuality * 0.1;
  const pressureBonus =
    Math.min(9, gameChangers.size * 0.8) +
    Math.min(6, fastMana * 0.7) +
    Math.min(5, efficientTutors * 0.55) +
    Math.min(4, extraTurns * 0.8) +
    Math.min(5, massLandDenial * 1.2);
  const score = round(clamp(weightedScore + pressureBonus));
  const signals: DeckStrengthSignals = {
    totalCards,
    nonlandCards,
    landCards,
    averageNonlandManaValue: round(averageNonlandManaValue),
    acceleration: round(acceleration),
    cardAdvantage: round(cardAdvantage),
    interaction: round(interaction),
    boardWipes,
    tutors,
    efficientTutors,
    protectionAndRecursion: round(protectionAndRecursion),
    finishers: round(finishers),
    fastMana,
    extraTurns,
    massLandDenial,
    gameChangers: [...gameChangers].sort(),
  };
  const completeness = Math.min(1, totalCards / 100);
  const oracleCoverage = totalCards > 0 ? oracleTextCards / totalCards : 0;
  const confidence = round(
    clamp((0.35 + completeness * 0.35 + oracleCoverage * 0.3) * 100) / 100,
  );

  return {
    modelVersion: DECK_STRENGTH_MODEL_VERSION,
    score,
    edhPowerLevel: clamp(Math.round(1 + (score / 100) * 9), 1, 10),
    estimatedCommanderBracket: bracketEstimate(
      score,
      signals,
      options.competitiveIntent === true,
    ),
    components,
    signals,
    confidence,
    disclaimer:
      "Heuristic estimate from deck composition and Oracle text. Commander brackets also depend on intent, known combos, and expected play experience.",
  };
}

export function applyDeckStrengthChanges(
  cards: readonly DeckStrengthCard[],
  changes: readonly DeckStrengthChange[],
): DeckStrengthCard[] {
  const next = cards.map((card) => ({
    ...card,
    keywords: [...(card.keywords ?? [])],
  }));
  for (const change of changes) {
    const sourceIndex = next.findIndex((card) =>
      change.sourceOracleId
        ? card.oracleId === change.sourceOracleId
        : normalizeName(card.name) === normalizeName(change.sourceName ?? ""),
    );
    if (sourceIndex >= 0) {
      const source = next[sourceIndex]!;
      const remaining = quantity(source) - 1;
      if (remaining <= 0) next.splice(sourceIndex, 1);
      else next[sourceIndex] = { ...source, quantity: remaining };
    }

    const candidateIndex = next.findIndex((card) =>
      change.candidate.oracleId
        ? card.oracleId === change.candidate.oracleId
        : normalizeName(card.name) === normalizeName(change.candidate.name),
    );
    if (candidateIndex >= 0) {
      const candidate = next[candidateIndex]!;
      next[candidateIndex] = {
        ...candidate,
        quantity: quantity(candidate) + 1,
      };
    } else {
      next.push({
        ...change.candidate,
        keywords: [...(change.candidate.keywords ?? [])],
        quantity: 1,
      });
    }
  }
  return next;
}

export function calculateDeckStrengthDelta(
  cards: readonly DeckStrengthCard[],
  changes: readonly DeckStrengthChange[],
  options: DeckStrengthOptions = {},
): DeckStrengthDelta {
  const before = calculateDeckStrength(cards, options);
  const after = calculateDeckStrength(
    applyDeckStrengthChanges(cards, changes),
    options,
  );
  const delta = round(after.score - before.score);
  const improved = delta >= 0.05;
  return {
    before,
    after,
    delta,
    improved,
    marker: improved ? "DECK_IMPROVED" : "NO_MEASURABLE_IMPROVEMENT",
  };
}
