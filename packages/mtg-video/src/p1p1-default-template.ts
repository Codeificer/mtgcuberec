/**
 * P1P1 Default Template — "p1p1-default"
 *
 * The default visual template for P1P1 short-form videos.
 *
 * Scene structure:
 *   Scene 1 (intro):          Large "WHAT'S YOUR P1P1?" text
 *   Scene 2–N (card_reveal):  Each card with pick number overlay
 *   Scene N+1 (multi_card):   All cards together
 *   Scene N+2 (call_to_action): "WHAT'S YOUR PICK? / COMMENT BELOW"
 *
 * Template configuration:
 *   cardRevealDuration   - seconds per card (default: 2)
 *   introDuration        - seconds for intro (default: 2)
 *   allCardsDuration     - seconds for all-cards scene (default: 3)
 *   ctaDuration          - seconds for CTA (default: 3)
 *   revealStyle          - "sequential" | "simultaneous"
 *   showPickNumbers      - boolean (default: true)
 *   backgroundColor      - hex or css color (default: "#0a0a0a")
 *   accentColor          - hex or css color (default: "#e5c77b")
 *   fontFamily           - (default: "Inter, system-ui, sans-serif")
 *   showBranding         - boolean (default: true)
 */

import {
  type VideoTemplate,
  type VideoComposition,
  type Scene,
  makeScene,
  registerTemplate,
  ContentTypeSchema,
} from "./index";

const TEMPLATE_ID = "p1p1-default";
const TEMPLATE_VERSION = 1;

const DEFAULT_OPTIONS: Record<string, unknown> = {
  cardRevealDuration: 2,
  introDuration: 2,
  allCardsDuration: 3,
  ctaDuration: 3,
  revealStyle: "sequential",
  showPickNumbers: true,
  backgroundColor: "#0a0a0a",
  accentColor: "#e5c77b",
  fontFamily: "Inter, system-ui, sans-serif",
  showBranding: true,
};

class P1P1DefaultTemplate implements VideoTemplate {
  readonly id = TEMPLATE_ID;
  readonly version = TEMPLATE_VERSION;
  readonly supportedContentTypes = ["p1p1" as const];
  readonly name = "P1P1 Default";
  readonly description =
    "Clean sequential card reveal with pick numbers and call-to-action";
  readonly defaultOptions = DEFAULT_OPTIONS;

  buildScenes(composition: VideoComposition): Scene[] {
    if (composition.content.type !== "p1p1") {
      throw new Error(
        `${TEMPLATE_ID} only supports p1p1 compositions, got ${composition.content.type}`
      );
    }

    const opts = { ...DEFAULT_OPTIONS, ...(composition.templateOptions ?? {}) };
    const cards = composition.content.data.cards;
    const cardCount = cards.length;

    const introDuration = Number(opts.introDuration);
    const cardRevealDuration = Number(opts.cardRevealDuration);
    const allCardsDuration = Number(opts.allCardsDuration);
    const ctaDuration = Number(opts.ctaDuration);
    const revealStyle = opts.revealStyle as string;
    const showPickNumbers = Boolean(opts.showPickNumbers);
    const backgroundColor = opts.backgroundColor as string;
    const accentColor = opts.accentColor as string;
    const fontFamily = opts.fontFamily as string;

    const scenes: Scene[] = [];
    let t = 0;

    // ── Intro ──
    scenes.push(
      makeScene("scene-intro", "intro", t, introDuration, {
        layout: {
          backgroundColor,
          accentColor,
          fontFamily,
          headline: composition.content.data.headline,
          subheadline: composition.content.data.subheadline,
          animations: [
            { name: "fade_in", duration: 0.5, delay: 0, easing: "ease-out" },
          ],
        },
      })
    );
    t += introDuration;

    // ── Card Reveals ──
    if (revealStyle === "simultaneous") {
      // All cards animate on at once
      scenes.push(
        makeScene("scene-all-cards-simultaneous", "multi_card", t, allCardsDuration + cardRevealDuration, {
          cardIndices: cards.map((_, i) => i),
          layout: {
            backgroundColor,
            accentColor,
            fontFamily,
            revealStyle: "simultaneous",
            showPickNumbers,
            animations: [
              { name: "stagger_in", duration: 0.4, delay: 0.1, easing: "ease-out" },
            ],
          },
        })
      );
      t += allCardsDuration + cardRevealDuration;
    } else {
      // Sequential: one card at a time
      for (let i = 0; i < cardCount; i++) {
        scenes.push(
          makeScene(`scene-card-${i}`, "card_reveal", t, cardRevealDuration, {
            cardIndices: [i],
            data: { pickNumber: i + 1, totalCards: cardCount },
            layout: {
              backgroundColor,
              accentColor,
              fontFamily,
              showPickNumbers,
              animations: [
                { name: "slide_in_up", duration: 0.4, delay: 0, easing: "ease-out" },
                { name: "card_float", duration: cardRevealDuration - 0.4, delay: 0.4, easing: "ease-in-out" },
              ],
            },
          })
        );
        t += cardRevealDuration;
      }

      // All cards scene
      scenes.push(
        makeScene("scene-all-cards", "multi_card", t, allCardsDuration, {
          cardIndices: cards.map((_, i) => i),
          layout: {
            backgroundColor,
            accentColor,
            fontFamily,
            showPickNumbers,
            animations: [
              { name: "stagger_in", duration: 0.3, delay: 0.05, easing: "ease-out" },
            ],
          },
        })
      );
      t += allCardsDuration;
    }

    // ── CTA ──
    scenes.push(
      makeScene("scene-cta", "call_to_action", t, ctaDuration, {
        layout: {
          backgroundColor,
          accentColor,
          fontFamily,
          primaryText: "WHAT'S YOUR PICK?",
          secondaryText: composition.content.data.callToAction,
          animations: [
            { name: "scale_in", duration: 0.5, delay: 0, easing: "ease-out" },
          ],
        },
      })
    );
    t += ctaDuration;

    return scenes;
  }

  validateOptions(options: Record<string, unknown>): string | null {
    const { cardRevealDuration, introDuration, allCardsDuration, ctaDuration, revealStyle } =
      options;

    if (
      cardRevealDuration !== undefined &&
      (typeof cardRevealDuration !== "number" || cardRevealDuration < 0.5)
    ) {
      return "cardRevealDuration must be a number >= 0.5";
    }
    if (
      introDuration !== undefined &&
      (typeof introDuration !== "number" || introDuration < 0.5)
    ) {
      return "introDuration must be a number >= 0.5";
    }
    if (
      allCardsDuration !== undefined &&
      (typeof allCardsDuration !== "number" || allCardsDuration < 0.5)
    ) {
      return "allCardsDuration must be a number >= 0.5";
    }
    if (
      ctaDuration !== undefined &&
      (typeof ctaDuration !== "number" || ctaDuration < 0.5)
    ) {
      return "ctaDuration must be a number >= 0.5";
    }
    if (
      revealStyle !== undefined &&
      revealStyle !== "sequential" &&
      revealStyle !== "simultaneous"
    ) {
      return "revealStyle must be 'sequential' or 'simultaneous'";
    }

    return null;
  }
}

export const p1p1DefaultTemplate = new P1P1DefaultTemplate();
