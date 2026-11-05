/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Card embedding processor.
 *
 * Implements Section 6.1 (Candidate Generation).
 * - Builds a text representation of the card's effective semantics
 * - Generates a vector embedding (using OpenAI or a stub)
 * - Stores it in CardEmbedding
 * - Enqueues ANN candidate retrieval + pair analysis jobs
 *
 * The ANN index is approximated here via pgvector cosine similarity.
 * A full ANN library (e.g. hnswlib) would replace the pgvector scan in production.
 */

import { getMtgDb } from "@repo/mtg-db";
import { isViableReplacementTypeLine } from "@repo/mtg-domain";
import { logError } from "../error-log";

const db = getMtgDb();

const EMBEDDING_VERSION = "1.0";
const CANDIDATE_COUNT = parseInt(process.env.ANN_CANDIDATE_COUNT ?? "50", 10);

interface EmbedCardPayload {
  oracle_id: string;
  reason?: string;
}

interface ParsedEffect {
  effect_type: string;
  amount: string | null;
  targets: string[];
  timing: string;
}

// ── Text representation for embedding ────────────────────────────────────────

function buildEmbeddingText(card: {
  name: string;
  typeLine: string;
  manaCost: string | null;
  manaValue: number;
  colors: string[];
  oracleText: string | null;
  power: string | null;
  toughness: string | null;
  keywords: string[];
}, effects: ParsedEffect[]): string {
  const effectSummary = effects
    .map((e) => `${e.effect_type}(${e.amount ?? "?"}) targets:${e.targets.join("|")} timing:${e.timing}`)
    .join("; ");

  return [
    `Name: ${card.name}`,
    `Type: ${card.typeLine}`,
    `Cost: ${card.manaCost ?? "free"} MV:${card.manaValue}`,
    `Colors: ${card.colors.join("")}`,
    `Keywords: ${card.keywords.join(", ")}`,
    `Stats: ${card.power ?? "?"}/${card.toughness ?? "?"}`,
    `Effects: ${effectSummary || (card.oracleText?.slice(0, 200) ?? "")}`,
  ].join(" | ");
}

// ── Embedding generation ──────────────────────────────────────────────────────

async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    // Fallback: produce a deterministic pseudo-embedding for testing
    // In production, this must be replaced with a real embedding model
    return deterministicEmbedding(text);
  }

  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "text-embedding-3-small",
      input: text,
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI embedding failed: ${res.status} ${await res.text()}`);
  }

  const data = await res.json() as { data: Array<{ embedding: number[] }> };
  return data.data[0].embedding;
}

/** Deterministic stub embedding for dev/test (no OpenAI key required). */
function deterministicEmbedding(text: string): number[] {
  const dims = 1536;
  const vec: number[] = new Array(dims).fill(0);
  for (let i = 0; i < text.length; i++) {
    vec[i % dims] += text.charCodeAt(i) / 1000;
  }
  // Normalize
  const magnitude = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / magnitude);
}

// ── ANN candidate retrieval (pgvector cosine scan) ────────────────────────────

/**
 * Retrieve top-K candidate oracle IDs by cosine similarity.
 * In production this would use an HNSW index; for now we use pgvector's
 * `<=>` operator as an exact cosine scan with an ivfflat index.
 *
 * Since Prisma doesn't natively support vector operations, we use $queryRawUnsafe.
 */
async function retrieveCandidates(
  oracleId: string,
  vector: number[],
  k: number
): Promise<string[]> {
  const vectorStr = `[${vector.join(",")}]`;

  // pgvector cosine distance: <=> operator using the native vector_pgv column
  const rows = await db.$queryRawUnsafe<Array<{ oracle_id: string }>>(
    `SELECT ce."oracleId" AS oracle_id
     FROM card_embeddings ce
     WHERE ce."oracleId" != $1
       AND ce."embeddingVersion" = $2
       AND ce.vector_pgv IS NOT NULL
     ORDER BY ce.vector_pgv <=> $3::vector
     LIMIT $4`,
    oracleId,
    EMBEDDING_VERSION,
    vectorStr,
    k
  );

  return rows.map((r) => r.oracle_id);
}

// ── Pre-filter candidates by compatibility ────────────────────────────────────

async function filterCandidates(
  sourceCard: { typeLine: string; manaValue: number; colors: string[] },
  candidateIds: string[]
): Promise<string[]> {
  if (candidateIds.length === 0) return [];

  const candidates = await db.card.findMany({
    where: { oracleId: { in: candidateIds } },
    select: { oracleId: true, typeLine: true, manaValue: true, colors: true },
  });

  return candidates
    .filter((c) => {
      // Type compatibility: at least one type class in common (creature, instant, sorcery, etc.)
      const sourceTypes = extractTypeClasses(sourceCard.typeLine);
      const candidateTypes = extractTypeClasses(c.typeLine);
      const typeOverlap = sourceTypes.some((t) => candidateTypes.includes(t));

      // Mana range filter: within ±2 mana value (configurable)
      const mvRange = Math.abs(c.manaValue - sourceCard.manaValue) <= 2;

      return (
        isViableReplacementTypeLine(sourceCard.typeLine, c.typeLine) &&
        (typeOverlap || mvRange)
      );
    })
    .map((c) => c.oracleId);
}

function extractTypeClasses(typeLine: string): string[] {
  const known = ["Creature", "Instant", "Sorcery", "Artifact", "Enchantment", "Planeswalker", "Land", "Battle"];
  return known.filter((t) => typeLine.includes(t));
}

// ── Main processor ────────────────────────────────────────────────────────────

export async function embedCardProcessor(
  _jobId: string,
  payload: unknown
): Promise<void> {
  const { oracle_id } = payload as EmbedCardPayload;

  const card = await db.card.findUnique({
    where: { oracleId: oracle_id },
    include: { semantics: { orderBy: { parsedAt: "desc" }, take: 1 } },
  });

  if (!card) throw new Error(`Card not found: ${oracle_id}`);

  const sem = card.semantics[0];
  // effectiveParse is stored as JsonValue; cast through unknown for type safety
  const effects = Array.isArray(sem?.effectiveParse)
    ? (sem.effectiveParse as unknown as ParsedEffect[])
    : [];

  // 1. Build embedding text and generate vector
  const embeddingText = buildEmbeddingText(card, effects);
  const vector = await generateEmbedding(embeddingText);

  // 2. Store/update embedding
  // Write to both columns:
  //   vector     — jsonb string (Prisma-managed, kept for compatibility)
  //   vector_pgv — native pgvector(1536) column for ANN queries
  const vectorJson = JSON.stringify(vector);
  const vectorStr = `[${vector.join(",")}]`;

  const existing = await db.cardEmbedding.findUnique({ where: { oracleId: oracle_id } });
  if (existing) {
    await db.cardEmbedding.update({
      where: { oracleId: oracle_id },
      data: { vector: vectorJson, embeddingVersion: EMBEDDING_VERSION, embeddedAt: new Date() },
    });
  } else {
    await db.cardEmbedding.create({
      data: { oracleId: oracle_id, vector: vectorJson, embeddingVersion: EMBEDDING_VERSION },
    });
  }

  // Update the native vector column used for ANN (pgvector)
  await db.$executeRawUnsafe(
    `UPDATE card_embeddings SET vector_pgv = $1::vector WHERE "oracleId" = $2`,
    vectorStr,
    oracle_id
  );

  // 3. Retrieve ANN candidates
  let candidateIds: string[] = [];
  try {
    const rawCandidates = await retrieveCandidates(oracle_id, vector, CANDIDATE_COUNT * 2);
    candidateIds = await filterCandidates(
      { typeLine: card.typeLine, manaValue: card.manaValue, colors: card.colors },
      rawCandidates
    );
    candidateIds = candidateIds.slice(0, CANDIDATE_COUNT);
  } catch (err) {
    // Re-throw connection errors so processJob can trigger the reconnect loop.
    // Any other failure (e.g. pgvector not installed) falls back to type-based candidates.
    const code = (err as { code?: string })?.code;
    if (code === "P1017" || code === "P1001") throw err;
    logError({ level: "warn", msg: `ANN retrieval failed for ${oracle_id}, using type fallback`, err });
    candidateIds = await fallbackCandidates(oracle_id, card.typeLine, card.manaValue);
  }

  // 4. Enqueue pair analysis jobs — skip pairs already analyzed or already queued
  if (candidateIds.length > 0) {
    // Compute canonical ordering (same logic as pairAnalysisProcessor)
    const canonicalPairs = candidateIds.map((candidateId) => {
      const [a, b] = oracle_id < candidateId
        ? [oracle_id, candidateId]
        : [candidateId, oracle_id];
      return { a, b };
    });

    // Check which pairs already have a completed PairAnalysis
    const existingAnalyses = await db.pairAnalysis.findMany({
      where: {
        OR: canonicalPairs.map(({ a, b }) => ({ cardAOracleId: a, cardBOracleId: b })),
      },
      select: { cardAOracleId: true, cardBOracleId: true },
    });
    const analyzedSet = new Set(
      existingAnalyses.map(({ cardAOracleId, cardBOracleId }) => `${cardAOracleId}|${cardBOracleId}`)
    );

    // Check which of these specific pairs already have a PENDING or RUNNING job.
    // We query by canonical pair keys rather than loading the entire jobs table.
    const pairKeyFilter = canonicalPairs.map(({ a, b }) =>
      `('${a.replace(/'/g, "''")}','${b.replace(/'/g, "''")}')`
    ).join(",");

    const queuedRows = await db.$queryRawUnsafe<Array<{ a: string; b: string }>>(
      `SELECT
         LEAST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id') AS a,
         GREATEST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id') AS b
       FROM jobs
       WHERE type = 'analyze_pair'
         AND status IN ('PENDING','RUNNING')
         AND (
           LEAST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id'),
           GREATEST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id')
         ) IN (${pairKeyFilter})`
    );
    const queuedSet = new Set(queuedRows.map(({ a, b }) => `${a}|${b}`));

    const newPairs = canonicalPairs.filter(({ a, b }) => {
      const key = `${a}|${b}`;
      return !analyzedSet.has(key) && !queuedSet.has(key);
    });

    if (newPairs.length > 0) {
      await db.job.createMany({
        data: newPairs.map(({ a, b }) => ({
          type: "analyze_pair",
          status: "PENDING",
          payload: { card_a_oracle_id: a, card_b_oracle_id: b } as any,
          clientId: null as string | null,
        })),
        skipDuplicates: true,
      });
    }

    console.log(
      `[EmbedCard] ${oracle_id} (${card.name}): ${newPairs.length}/${candidateIds.length} new pair jobs queued (${analyzedSet.size} already analyzed, ${candidateIds.length - newPairs.length - analyzedSet.size} already queued)`
    );
  }

}

/** Fallback: find candidates by matching type line when pgvector is unavailable. */
async function fallbackCandidates(
  oracleId: string,
  typeLine: string,
  manaValue: number
): Promise<string[]> {
  const typeClasses = extractTypeClasses(typeLine);
  if (typeClasses.length === 0) return [];

  const primaryType = typeClasses[0];
  const cards = await db.card.findMany({
    where: {
      oracleId: { not: oracleId },
      typeLine: { contains: primaryType },
      manaValue: { gte: Math.max(0, manaValue - 1), lte: manaValue + 1 },
    },
    select: { oracleId: true, typeLine: true },
    take: 30,
    orderBy: { name: "asc" },
  });

  return cards
    .filter((card) => isViableReplacementTypeLine(typeLine, card.typeLine))
    .map((c) => c.oracleId);
}
