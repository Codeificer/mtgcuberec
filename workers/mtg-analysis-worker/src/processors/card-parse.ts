/**
 * Card semantic parse processor.
 *
 * Implements Section 5 (Semantic Card Representation) and Section 12 (LLM responsibilities).
 * Deterministic rules resolve straightforward cases first.
 * Ambiguous text gets NEEDS_REVIEW status — never blocks unrelated ingestion.
 */

import { getMtgDb } from "@repo/mtg-db";
import type { CardEffect, EffectType } from "@repo/mtg-types";

const db = getMtgDb();

interface CardParsePayload {
  oracle_id: string;
  reason?: string;
}

const PARSER_VERSION = "1.0";
const ONTOLOGY_VERSION = "1.0";

// ── Deterministic rule-based parser ──────────────────────────────────────────

const EFFECT_PATTERNS: Array<{ pattern: RegExp; effect: EffectType }> = [
  { pattern: /deals? (\d+|X) damage/i, effect: "DAMAGE" },
  { pattern: /destroys?/i, effect: "DESTROY" },
  { pattern: /exile/i, effect: "EXILE" },
  { pattern: /counter target/i, effect: "COUNTER" },
  { pattern: /draw (\d+|a) card/i, effect: "DRAW" },
  { pattern: /discard/i, effect: "DISCARD" },
  { pattern: /mill/i, effect: "MILL" },
  { pattern: /gain (\d+|X) life/i, effect: "LIFE_GAIN" },
  { pattern: /lose (\d+|X) life/i, effect: "LIFE_LOSS" },
  { pattern: /gets? \+\d+\/\+\d+/i, effect: "PUMP" },
  { pattern: /gets? -\d+\/-\d+/i, effect: "DEBUFF" },
  { pattern: /returns? .* to (its owner.s hand|your hand)/i, effect: "BOUNCE" },
  { pattern: /tap target/i, effect: "TAP" },
  { pattern: /untap/i, effect: "UNTAP" },
  { pattern: /add \{[WUBRG]\}|adds? (\d+|X) mana/i, effect: "RAMP" },
  { pattern: /search your library/i, effect: "TUTOR" },
  { pattern: /return .* from .* graveyard/i, effect: "REANIMATE" },
  { pattern: /create (\d+|a) \S+ token/i, effect: "TOKEN_CREATE" },
  { pattern: /copy/i, effect: "COPY" },
  { pattern: /sacrifice/i, effect: "SACRIFICE" },
  { pattern: /protection from/i, effect: "PROTECTION" },
  { pattern: /prevent (all |the next )?damage/i, effect: "PREVENT_DAMAGE" },
  { pattern: /gains? \S+ until end of turn/i, effect: "GRANT_KEYWORD" },
  { pattern: /put (\d+|a|X) \+\d+\/\+\d+ counter/i, effect: "ADD_COUNTER" },
  { pattern: /remove .* counter/i, effect: "REMOVE_COUNTER" },
  { pattern: /gain control of/i, effect: "CONTROL_CHANGE" },
];

const TARGET_PATTERNS: Array<{ pattern: RegExp; target: string }> = [
  { pattern: /target creature or player/i, target: "creature | player" },
  { pattern: /target creature/i, target: "creature" },
  { pattern: /target player/i, target: "player" },
  { pattern: /target planeswalker/i, target: "planeswalker" },
  { pattern: /target permanent/i, target: "permanent" },
  { pattern: /target spell/i, target: "spell" },
  { pattern: /any target/i, target: "creature | player | planeswalker" },
  { pattern: /each opponent/i, target: "each_opponent" },
  { pattern: /each player/i, target: "each_player" },
];

function detectTiming(typeLine: string, oracleText: string): CardEffect["timing"] {
  if (typeLine.includes("Instant")) return "instant";
  if (typeLine.includes("Sorcery")) return "sorcery";
  if (/when .* enters/i.test(oracleText)) return "etb";
  if (/when .* is tapped/i.test(oracleText)) return "triggered";
  if (/\{[^}]+\}:/.test(oracleText)) return "activated";
  if (typeLine.includes("Creature") || typeLine.includes("Artifact")) return "static";
  return "static";
}

function parseEffects(oracleText: string | null, typeLine: string): CardEffect[] {
  if (!oracleText) return [];

  const timing = detectTiming(typeLine, oracleText);
  const effects: CardEffect[] = [];

  for (const { pattern, effect } of EFFECT_PATTERNS) {
    if (pattern.test(oracleText)) {
      const targets: string[] = [];
      for (const tp of TARGET_PATTERNS) {
        if (tp.pattern.test(oracleText)) {
          targets.push(tp.target);
          break;
        }
      }

      const amountMatch = oracleText.match(/(\d+|X) damage|draw (\d+|a)|gain (\d+)/i);
      const amount = amountMatch ? (amountMatch[1] ?? amountMatch[2] ?? amountMatch[3] ?? null) : null;

      const optional = /you may/i.test(oracleText);

      effects.push({
        effect_type: effect,
        amount,
        targets,
        timing,
        conditions: [],
        duration: null,
        optional,
        additional_cost: /as an additional cost/i.test(oracleText)
          ? "additional_cost"
          : null,
      });

      // Only capture the primary effect per sentence block
      break;
    }
  }

  return effects;
}

function determineParseStatus(
  oracleText: string | null,
  effects: CardEffect[],
  typeLine: string
): "OK" | "PARTIAL" | "NEEDS_REVIEW" | "UNSUPPORTED" {
  if (!oracleText || oracleText.trim() === "") return "OK"; // vanilla / french-vanilla
  if (effects.length === 0) return "NEEDS_REVIEW";
  if (oracleText.length > 200 && effects.length < 2) return "PARTIAL";
  return "OK";
}

export async function cardParseProcessor(
  jobId: string,
  payload: unknown
): Promise<void> {
  const { oracle_id } = payload as CardParsePayload;

  const card = await db.card.findUnique({ where: { oracleId: oracle_id } });
  if (!card) throw new Error(`Card not found: ${oracle_id}`);

  const effects = parseEffects(card.oracleText, card.typeLine);
  const parseStatus = determineParseStatus(card.oracleText, effects, card.typeLine);

  const existingSemantic = await db.cardSemantics.findFirst({
    where: { oracleId: oracle_id, parserVersion: PARSER_VERSION },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const j = (v: unknown) => v as any;
  const semanticData = {
    oracleId: oracle_id,
    machineParse: j(effects),
    effectiveParse: j(effects),
    parseStatus,
    parserVersion: PARSER_VERSION,
    ontologyVersion: ONTOLOGY_VERSION,
    parsedAt: new Date(),
  };

  if (existingSemantic) {
    await db.cardSemantics.update({
      where: { id: existingSemantic.id },
      data: semanticData,
    });
  } else {
    await db.cardSemantics.create({ data: semanticData });
  }

  // If NEEDS_REVIEW — create a review item but do not block other cards
  if (parseStatus === "NEEDS_REVIEW") {
    const existingReview = await db.reviewItem.findFirst({
      where: { oracleId: oracle_id, itemType: "card_parse", status: "OPEN" },
    });
    if (!existingReview) {
      await db.reviewItem.create({
        data: {
          itemType: "card_parse",
          referenceId: oracle_id,
          oracleId: oracle_id,
          reason: `Parser could not confidently parse: ${card.oracleText?.slice(0, 100)}`,
          priority: 1,
        },
      });
    }
  }

  // Queue embedding job — skip if one is already PENDING for this oracle_id.
  // The DB enforces a partial unique index on (payload->>'oracle_id') for
  // PENDING embed_card jobs; use createMany with skipDuplicates to avoid
  // throwing when a retry of this parse_card job re-enqueues the same card.
  await db.job.createMany({
    data: [{ type: "embed_card", status: "PENDING", payload: { oracle_id } }],
    skipDuplicates: true,
  });

  console.log(`[CardParse] ${oracle_id} (${card.name}): ${parseStatus}`);
}
