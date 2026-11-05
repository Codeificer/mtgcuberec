/**
 * Shared Scene Builder Helpers
 *
 * Strategies compose scenes using these helpers rather than building raw SceneSpec
 * objects by hand. This keeps scene creation consistent and easy to refactor.
 *
 * Each helper returns a fully-typed SceneSpec. The renderer converts SceneSpecs
 * into VideoComposition Scenes.
 */

import type { SceneSpec, StrategyCard } from "./types";

/** 
 * Hook scene — opening text shown before any card content.
 * Corresponds to "UPGRADE THIS CARD" / "3 CARDS. 1 CUT." etc.
 */
export function hookScene(text: string, opts: { subtext?: string; durationSeconds?: number } = {}): SceneSpec {
  return { type: "hook", text, subtext: opts.subtext, durationSeconds: opts.durationSeconds ?? 2 };
}

/**
 * Card reveal scene — a single card animates onto screen.
 */
export function cardRevealScene(card: StrategyCard, opts: { label?: string; durationSeconds?: number } = {}): SceneSpec {
  return { type: "card_reveal", card, label: opts.label, durationSeconds: opts.durationSeconds ?? 2 };
}

/**
 * Card pair scene — two cards shown side-by-side (comparison / versus).
 */
export function cardPairScene(
  cardA: StrategyCard,
  cardB: StrategyCard,
  opts: { vsLabel?: string; durationSeconds?: number } = {}
): SceneSpec {
  return { type: "card_pair", cardA, cardB, vsLabel: opts.vsLabel ?? "vs", durationSeconds: opts.durationSeconds ?? 3 };
}

/**
 * Card grid scene — multiple cards in a grid (used for top-N, 3-cards-1-cut, etc.)
 */
export function cardGridScene(cards: StrategyCard[], opts: { title?: string; durationSeconds?: number } = {}): SceneSpec {
  return { type: "card_grid", cards, title: opts.title, durationSeconds: opts.durationSeconds ?? 3 };
}

/**
 * Countdown scene — animated countdown timer.
 */
export function countdownScene(from: number, opts: { durationSeconds?: number } = {}): SceneSpec {
  return { type: "countdown", from, durationSeconds: opts.durationSeconds ?? from };
}

/**
 * Price reveal scene — card with its price tier shown.
 */
export function priceRevealScene(
  card: StrategyCard,
  price: string,
  opts: { tier?: string; durationSeconds?: number } = {}
): SceneSpec {
  return { type: "price_reveal", card, price, tier: opts.tier, durationSeconds: opts.durationSeconds ?? 2.5 };
}

/**
 * Stat reveal scene — card with a labeled stat shown (e.g. "Popularity: 12%").
 */
export function statRevealScene(
  card: StrategyCard,
  statLabel: string,
  statValue: string,
  opts: { durationSeconds?: number } = {}
): SceneSpec {
  return { type: "stat_reveal", card, statLabel, statValue, durationSeconds: opts.durationSeconds ?? 2 };
}

/**
 * Ranked reveal scene — card shown with its rank number (used for top-5 countdowns).
 */
export function rankedRevealScene(rank: number, card: StrategyCard, opts: { durationSeconds?: number } = {}): SceneSpec {
  return { type: "ranked_reveal", rank, card, durationSeconds: opts.durationSeconds ?? 2.5 };
}

/**
 * Question scene — text-only "which would you run?" screen.
 */
export function questionScene(text: string, opts: { durationSeconds?: number } = {}): SceneSpec {
  return { type: "question", text, durationSeconds: opts.durationSeconds ?? 2 };
}

/**
 * Answer reveal scene — show the strategy's recommended card/cut after suspense.
 */
export function answerRevealScene(
  card: StrategyCard,
  opts: { explanation?: string; durationSeconds?: number } = {}
): SceneSpec {
  return { type: "answer_reveal", card, explanation: opts.explanation, durationSeconds: opts.durationSeconds ?? 3 };
}

/**
 * Reason list scene — bullet-point list of reasons for the recommendation.
 */
export function reasonListScene(reasons: string[], opts: { durationSeconds?: number } = {}): SceneSpec {
  return { type: "reason_list", reasons, durationSeconds: opts.durationSeconds ?? 3 };
}

/**
 * Call-to-action scene — final screen prompting engagement.
 */
export function ctaScene(primaryText: string, opts: { secondaryText?: string; durationSeconds?: number } = {}): SceneSpec {
  return { type: "cta", primaryText, secondaryText: opts.secondaryText, durationSeconds: opts.durationSeconds ?? 3 };
}

/**
 * Compute the total duration of a scene list (sum of each scene's durationSeconds, defaulting to 2s).
 */
export function totalSceneDuration(scenes: SceneSpec[]): number {
  return scenes.reduce((sum, s) => sum + (("durationSeconds" in s ? s.durationSeconds : undefined) ?? 2), 0);
}
