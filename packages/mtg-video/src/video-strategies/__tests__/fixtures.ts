/**
 * Shared card fixtures for video strategy tests.
 *
 * These fixtures represent common archetypes used across multiple strategy tests:
 *   - Cheap / expensive removal
 *   - Popular weak card, unpopular strong card
 *   - Same-effect cross-color pairs
 *   - Three similar cards (for 3-cards-1-cut)
 *   - Budget tiers
 */

import type { StrategyCard } from "../base/types";

export function makeCard(
  partial: Partial<StrategyCard> & { scryfallId: string; name: string }
): StrategyCard {
  return {
    scryfallId: partial.scryfallId,
    name: partial.name,
    oracleId: partial.oracleId,
    manaCost: partial.manaCost ?? null,
    cmc: partial.cmc ?? 3,
    colors: partial.colors ?? ["B"],
    colorIdentity: partial.colorIdentity ?? ["B"],
    type: partial.type ?? "Instant",
    oracleText: partial.oracleText ?? null,
    rarity: partial.rarity ?? "common",
    set: partial.set ?? "TST",
    collectorNumber: partial.collectorNumber ?? "1",
    imageUrl: partial.imageUrl ?? "https://example.com/card.jpg",
    priceUsd: partial.priceUsd ?? null,
  };
}

// ─── Removal Cards ────────────────────────────────────────────────────────────

/** Efficient black removal (2 mana, destroy target) */
export const CHEAP_REMOVAL = makeCard({
  scryfallId: "rm-cheap-1",
  name: "Go for the Throat",
  cmc: 2,
  colors: ["B"],
  colorIdentity: ["B"],
  type: "Instant",
  oracleText: "Destroy target nonartifact creature.",
  rarity: "uncommon",
  priceUsd: 0.50,
});

/** Expensive black removal (3 mana) */
export const EXPENSIVE_REMOVAL = makeCard({
  scryfallId: "rm-exp-1",
  name: "Murder",
  cmc: 3,
  colors: ["B"],
  colorIdentity: ["B"],
  type: "Instant",
  oracleText: "Destroy target creature.",
  rarity: "common",
  priceUsd: 0.20,
});

/** Premium removal (1 mana, white) */
export const PREMIUM_REMOVAL = makeCard({
  scryfallId: "rm-prem-1",
  name: "Swords to Plowshares",
  cmc: 1,
  colors: ["W"],
  colorIdentity: ["W"],
  type: "Instant",
  oracleText: "Exile target creature. Its controller gains life equal to its power.",
  rarity: "uncommon",
  priceUsd: 2.50,
});

/** Expensive removal spell (budget tier $5-ish) */
export const MID_REMOVAL = makeCard({
  scryfallId: "rm-mid-1",
  name: "Dismember",
  cmc: 3,
  colors: [],
  colorIdentity: [],
  type: "Instant",
  oracleText: "( can be paid with either B or 2 life.) Target creature gets -5/-5 until end of turn.",
  rarity: "uncommon",
  priceUsd: 4.50,
});

/** High-end removal ($20+) */
export const PREMIUM_HIGH_REMOVAL = makeCard({
  scryfallId: "rm-high-1",
  name: "Force of Will",
  cmc: 5,
  colors: ["U"],
  colorIdentity: ["U"],
  type: "Instant",
  oracleText: "You may pay 1 life and exile a blue card from your hand rather than pay this spell's mana cost. Counter target spell.",
  rarity: "rare",
  priceUsd: 35.00,
});

// ─── Red Removal ──────────────────────────────────────────────────────────────

/** Cheap red removal */
export const RED_REMOVAL = makeCard({
  scryfallId: "red-rm-1",
  name: "Lightning Bolt",
  cmc: 1,
  colors: ["R"],
  colorIdentity: ["R"],
  type: "Instant",
  oracleText: "Lightning Bolt deals 3 damage to any target.",
  rarity: "common",
  priceUsd: 0.50,
});

/** Red removal (similar to Lightning Bolt) */
export const RED_REMOVAL_2 = makeCard({
  scryfallId: "red-rm-2",
  name: "Lightning Strike",
  cmc: 2,
  colors: ["R"],
  colorIdentity: ["R"],
  type: "Instant",
  oracleText: "Lightning Strike deals 3 damage to any target.",
  rarity: "common",
  priceUsd: 0.15,
});

// ─── Popular/Unpopular Pair ───────────────────────────────────────────────────

/** High-rarity, high-power, low-play-rate card (hidden gem) */
export const HIDDEN_GEM_CARD = makeCard({
  scryfallId: "hg-1",
  name: "Obscure Powerhouse",
  cmc: 2,
  colors: ["B"],
  colorIdentity: ["B"],
  type: "Creature — Human",
  oracleText: "Flying, lifelink. When Obscure Powerhouse enters, draw a card.",
  rarity: "rare",
  priceUsd: 0.30,
});

/** Low-power but very common card (overplayed) */
export const OVERPLAYED_CARD = makeCard({
  scryfallId: "op-1",
  name: "Overplayed Staple",
  cmc: 3,
  colors: ["B"],
  colorIdentity: ["B"],
  type: "Creature — Zombie",
  oracleText: "When Overplayed Staple enters the battlefield, destroy target creature.",
  rarity: "mythic",
  priceUsd: 5.00,
});

/** Low-usage, high-power alternative */
export const UNDERPLAYED_CARD = makeCard({
  scryfallId: "up-1",
  name: "Underplayed Value",
  cmc: 2,
  colors: ["B"],
  colorIdentity: ["B"],
  type: "Creature — Wizard",
  oracleText: "When Underplayed Value enters the battlefield, destroy target creature. Draw a card.",
  rarity: "rare",
  priceUsd: 0.40,
});

// ─── Three Similar Removal Spells ─────────────────────────────────────────────

export const REMOVAL_A = makeCard({
  scryfallId: "3c1c-a",
  name: "Doom Blade",
  cmc: 2,
  colors: ["B"],
  colorIdentity: ["B"],
  type: "Instant",
  oracleText: "Destroy target nonblack creature.",
  rarity: "common",
  priceUsd: 0.20,
});

export const REMOVAL_B = makeCard({
  scryfallId: "3c1c-b",
  name: "Terror",
  cmc: 2,
  colors: ["B"],
  colorIdentity: ["B"],
  type: "Instant",
  oracleText: "Destroy target nonartifact, nonblack creature.",
  rarity: "common",
  priceUsd: 0.15,
});

export const REMOVAL_C = makeCard({
  scryfallId: "3c1c-c",
  name: "Dark Banishing",
  cmc: 3,
  colors: ["B"],
  colorIdentity: ["B"],
  type: "Instant",
  oracleText: "Destroy target nonblack creature.",
  rarity: "common",
  priceUsd: 0.10,
});

// ─── Cross-Color Same Effect ───────────────────────────────────────────────────

/** Black draw spell */
export const BLACK_DRAW = makeCard({
  scryfallId: "draw-b-1",
  name: "Night's Whisper",
  cmc: 2,
  colors: ["B"],
  colorIdentity: ["B"],
  type: "Sorcery",
  oracleText: "You draw two cards and you lose 2 life.",
  rarity: "common",
  priceUsd: 0.50,
});

/** Blue draw spell (same effect, different color) */
export const BLUE_DRAW = makeCard({
  scryfallId: "draw-u-1",
  name: "Divination",
  cmc: 3,
  colors: ["U"],
  colorIdentity: ["U"],
  type: "Sorcery",
  oracleText: "Draw two cards.",
  rarity: "common",
  priceUsd: 0.10,
});

// ─── Ramp Cards ───────────────────────────────────────────────────────────────

export const RAMP_A = makeCard({
  scryfallId: "ramp-a",
  name: "Cultivate",
  cmc: 3,
  colors: ["G"],
  colorIdentity: ["G"],
  type: "Sorcery",
  oracleText: "Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.",
  rarity: "common",
  priceUsd: 0.40,
});

export const RAMP_B = makeCard({
  scryfallId: "ramp-b",
  name: "Kodama's Reach",
  cmc: 3,
  colors: ["G"],
  colorIdentity: ["G"],
  type: "Sorcery — Arcane",
  oracleText: "Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.",
  rarity: "common",
  priceUsd: 0.30,
});

// ─── Large Mixed Pool ─────────────────────────────────────────────────────────

/** A sufficiently large and varied pool for general strategy testing */
export const LARGE_POOL: StrategyCard[] = [
  CHEAP_REMOVAL,
  EXPENSIVE_REMOVAL,
  PREMIUM_REMOVAL,
  MID_REMOVAL,
  PREMIUM_HIGH_REMOVAL,
  RED_REMOVAL,
  RED_REMOVAL_2,
  HIDDEN_GEM_CARD,
  OVERPLAYED_CARD,
  UNDERPLAYED_CARD,
  REMOVAL_A,
  REMOVAL_B,
  REMOVAL_C,
  BLACK_DRAW,
  BLUE_DRAW,
  RAMP_A,
  RAMP_B,
  // Additional padding cards
  makeCard({ scryfallId: "pad-1", name: "Card Alpha", cmc: 2, colors: ["R"], colorIdentity: ["R"], type: "Creature — Warrior", oracleText: "Haste. Destroy target creature.", rarity: "rare", priceUsd: 1.50 }),
  makeCard({ scryfallId: "pad-2", name: "Card Beta", cmc: 1, colors: ["W"], colorIdentity: ["W"], type: "Creature — Cleric", oracleText: "Lifelink. Exile target creature.", rarity: "uncommon", priceUsd: 0.80 }),
  makeCard({ scryfallId: "pad-3", name: "Card Gamma", cmc: 4, colors: ["G"], colorIdentity: ["G"], type: "Creature — Beast", oracleText: "Trample. Draw a card.", rarity: "rare", priceUsd: 3.00 }),
  makeCard({ scryfallId: "pad-4", name: "Card Delta", cmc: 2, colors: ["U"], colorIdentity: ["U"], type: "Instant", oracleText: "Counter target spell. Draw a card.", rarity: "uncommon", priceUsd: 0.60 }),
  makeCard({ scryfallId: "pad-5", name: "Card Epsilon", cmc: 3, colors: ["B"], colorIdentity: ["B"], type: "Sorcery", oracleText: "Destroy target creature. You gain 2 life.", rarity: "uncommon", priceUsd: 0.25 }),
  makeCard({ scryfallId: "pad-6", name: "Card Zeta", cmc: 2, colors: ["R"], colorIdentity: ["R"], type: "Instant", oracleText: "Lightning Zeta deals 3 damage to any target.", rarity: "common", priceUsd: 0.12 }),
  makeCard({ scryfallId: "pad-7", name: "Card Eta", cmc: 1, colors: ["W"], colorIdentity: ["W"], type: "Creature — Human", oracleText: "First strike, vigilance.", rarity: "uncommon", priceUsd: 0.45 }),
  makeCard({ scryfallId: "pad-8", name: "Card Theta", cmc: 5, colors: ["G"], colorIdentity: ["G"], type: "Creature — Elemental", oracleText: "Trample, reach. When this enters, draw two cards.", rarity: "rare", priceUsd: 4.20 }),
  makeCard({ scryfallId: "pad-9", name: "Card Iota", cmc: 3, colors: ["B", "U"], colorIdentity: ["B", "U"], type: "Sorcery", oracleText: "Destroy target nonland permanent. Counter target spell.", rarity: "mythic", priceUsd: 12.50 }),
  makeCard({ scryfallId: "pad-10", name: "Card Kappa", cmc: 2, colors: ["W"], colorIdentity: ["W"], type: "Instant", oracleText: "Exile target creature. Draw a card.", rarity: "uncommon", priceUsd: 1.10 }),
];
