/**
 * Card Analysis Helpers for Video Strategies
 *
 * Shared scoring and analysis utilities that strategies use for candidate
 * selection. These consume existing card data (oracle text, type, rarity,
 * CMC, price) without duplicating the MTG analysis service.
 *
 * All functions are pure and side-effect-free.
 */

import type { StrategyCard } from "./types";

// ─── Role / Effect Detection ──────────────────────────────────────────────────
//
// Maps text patterns to functional role labels.
// Mirrors the ROLE_SIGNALS from core-rec/lib/strategies/card-evaluation/lib.ts.

export type CardRole =
  | "removal"
  | "counter"
  | "draw"
  | "ramp"
  | "discard"
  | "graveyard"
  | "token"
  | "anthem"
  | "aggro"
  | "finisher"
  | "combo"
  | "utility"
  | "land"
  | "unknown";

const ROLE_SIGNALS: Record<CardRole, string[]> = {
  removal:   ["destroy target", "exile target", "-x/-x", "deals damage", "lightning bolt", "murder", "dismember"],
  counter:   ["counter target", "counter spell", "counter a spell", "negate"],
  draw:      ["draw a card", "draw two", "draw three", "scry", "surveil", "investigate", "loot"],
  ramp:      ["add {", "search your library for a land", "put a land", "basic land"],
  discard:   ["discard", "target player discards", "each opponent discards"],
  graveyard: ["graveyard", "flashback", "dredge", "unearth", "mill", "reanimate"],
  token:     ["create", "token", "populate", "convoke", "amass"],
  anthem:    ["creatures you control get", "creatures you control have", "+1/+1 counter"],
  aggro:     ["haste", "first strike", "double strike", "prowess", "unleash"],
  finisher:  ["trample", "flying", "indestructible", "annihilator", "infect"],
  combo:     ["untap", "storm", "infinite", "copy", "tutor", "search your library for a"],
  utility:   ["flash", "hexproof", "ward", "protection from", "shroud"],
  land:      ["land"],
  unknown:   [],
};

export function detectRole(card: StrategyCard): CardRole {
  const text = `${card.oracleText ?? ""} ${card.type}`.toLowerCase();
  for (const [role, signals] of Object.entries(ROLE_SIGNALS) as [CardRole, string[]][]) {
    if (role === "unknown") continue;
    if (signals.some((s) => text.includes(s))) return role;
  }
  return "unknown";
}

export function detectAllRoles(card: StrategyCard): CardRole[] {
  const text = `${card.oracleText ?? ""} ${card.type}`.toLowerCase();
  return (Object.entries(ROLE_SIGNALS) as [CardRole, string[]][])
    .filter(([role, signals]) => role !== "unknown" && signals.some((s) => text.includes(s)))
    .map(([role]) => role);
}

// ─── Keyword Similarity ───────────────────────────────────────────────────────

const KEYWORDS = [
  "flying", "trample", "haste", "vigilance", "lifelink", "deathtouch",
  "hexproof", "flash", "menace", "draw a card", "sacrifice", "exile",
  "counter", "destroy", "token", "graveyard", "+1/+1", "scry", "surveil",
  "trample", "first strike", "double strike", "reach", "protection",
] as const;

/**
 * Compute keyword overlap between two cards (0–1).
 * Used for effect similarity scoring.
 */
export function keywordSimilarity(a: StrategyCard, b: StrategyCard): number {
  const aText = `${a.oracleText ?? ""} ${a.type}`.toLowerCase();
  const bText = `${b.oracleText ?? ""} ${b.type}`.toLowerCase();
  const aKeywords = KEYWORDS.filter((kw) => aText.includes(kw));
  const bKeywords = KEYWORDS.filter((kw) => bText.includes(kw));
  if (aKeywords.length === 0 && bKeywords.length === 0) return 0.5;
  const union = new Set([...aKeywords, ...bKeywords]);
  const intersection = aKeywords.filter((kw) => bKeywords.includes(kw));
  return intersection.length / union.size;
}

/**
 * Are two cards the same creature type?
 * Matches type line after " — ".
 */
export function shareSubtype(a: StrategyCard, b: StrategyCard): boolean {
  const getSubtypes = (c: StrategyCard) =>
    new Set((c.type.split("—")[1] ?? "").toLowerCase().split(/\s+/).filter(Boolean));
  const aTypes = getSubtypes(a);
  const bTypes = getSubtypes(b);
  for (const t of aTypes) {
    if (t.length > 1 && bTypes.has(t)) return true;
  }
  return false;
}

// ─── Color Utilities ──────────────────────────────────────────────────────────

export function sameColor(a: StrategyCard, b: StrategyCard): boolean {
  const aColors = new Set(a.colorIdentity);
  const bColors = new Set(b.colorIdentity);
  if (aColors.size !== bColors.size) return false;
  for (const c of aColors) {
    if (!bColors.has(c)) return false;
  }
  return true;
}

export function sharesColor(a: StrategyCard, b: StrategyCard): boolean {
  const bColors = new Set(b.colorIdentity);
  return a.colorIdentity.some((c) => bColors.has(c));
}

export function differentColor(a: StrategyCard, b: StrategyCard): boolean {
  return !sharesColor(a, b);
}

// ─── Rarity Scoring ───────────────────────────────────────────────────────────

export function rarityScore(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case "mythic":   return 4;
    case "rare":     return 3;
    case "uncommon": return 2;
    default:         return 1;
  }
}

// ─── Price Utilities ──────────────────────────────────────────────────────────

export function priceUsd(card: StrategyCard): number | null {
  return card.priceUsd ?? null;
}

export function isWithinPriceBounds(
  card: StrategyCard,
  minPrice: number,
  maxPrice: number
): boolean {
  const p = priceUsd(card);
  if (p === null) return true; // unknown price: don't exclude
  if (minPrice > 0 && p < minPrice) return false;
  if (maxPrice > 0 && p > maxPrice) return false;
  return true;
}

// ─── Card Type Helpers ────────────────────────────────────────────────────────

export function isCreature(card: StrategyCard): boolean {
  return card.type.toLowerCase().includes("creature");
}

export function isLand(card: StrategyCard): boolean {
  return card.type.toLowerCase().includes("land");
}

export function isInstantOrSorcery(card: StrategyCard): boolean {
  const t = card.type.toLowerCase();
  return t.includes("instant") || t.includes("sorcery");
}

// ─── Heuristic Power Score ────────────────────────────────────────────────────
//
// Lightweight power proxy used when the full MTG analysis API is unavailable.
// Mirrors the heuristic in p1p1-generator.ts.

export function heuristicPowerScore(card: StrategyCard): number {
  let score = 50;

  const rarityBonus: Record<string, number> = {
    mythic: 20, rare: 12, uncommon: 4, common: 0, special: 8, bonus: 8,
  };
  score += rarityBonus[card.rarity.toLowerCase()] ?? 0;

  const cmc = card.cmc;
  if (cmc >= 1 && cmc <= 2) score += 8;
  else if (cmc >= 3 && cmc <= 4) score += 5;
  else if (cmc >= 5) score -= (cmc - 4) * 3;

  score += Math.min(card.colorIdentity.length * 2, 6);

  const typeLower = card.type.toLowerCase();
  if (typeLower.includes("instant")) score += 4;
  if (typeLower.includes("planeswalker")) score += 8;
  if (typeLower.includes("creature")) score += 2;

  return Math.max(0, Math.min(100, score));
}

// ─── Replacement Scoring ──────────────────────────────────────────────────────
//
// Score how well `candidate` replaces `target`.
// Combines keyword overlap, subtype overlap, CMC delta, and rarity.

export function replacementScore(target: StrategyCard, candidate: StrategyCard): number {
  const kwSim = keywordSimilarity(target, candidate);
  const subHits = shareSubtype(target, candidate) ? 8 : 0;
  const typePenalty = isCreature(target) !== isCreature(candidate) ? 15 : 0;
  const cmcPenalty = Math.abs(target.cmc - candidate.cmc) * 5;
  const baseScore = kwSim * 40 + subHits + rarityScore(candidate.rarity) * 3;
  return Math.max(0, Math.min(100, baseScore - typePenalty - cmcPenalty));
}

// ─── Popularity Proxy ─────────────────────────────────────────────────────────
//
// Without external analytics data, rarity + CMC efficiency is used as a
// crude popularity proxy. Higher rarities tend to see more dedicated play.

export function popularityProxy(card: StrategyCard): number {
  return rarityScore(card.rarity) * 15 + Math.max(0, 10 - card.cmc * 2);
}

/**
 * Hidden gem factor: high quality, low expected popularity → high score.
 * hiddenGemScore = powerScore × (1 - normalizedPopularity) × 2 (clamped 0–1)
 */
export function hiddenGemScore(card: StrategyCard): number {
  const power = heuristicPowerScore(card) / 100;
  const pop = popularityProxy(card) / 100;
  const underplayed = 1 - pop;
  return Math.min(1, power * underplayed * 2);
}
