/**
 * Scryfall bulk data sync processor.
 *
 * Implements Section 24.9: Incremental Scryfall Synchronization
 * - Fetches bulk Oracle card data from Scryfall
 * - Diffs incoming records against stored canonical records
 * - Classifies changes as gameplay-semantic, printing, legality, or presentation
 * - Only gameplay-semantic changes trigger reparsing
 */

import { getMtgDb, syncKeywordAbilitiesFromCards } from "@repo/mtg-db";
import { createGunzip } from "zlib";
import { Readable } from "stream";
import readline from "readline";
import {
  resolveScryfallImages,
  scryfallGameplayHash,
  type ScryfallCardRecord,
} from "@repo/mtg-scryfall";

const db = getMtgDb();

const SCRYFALL_BULK_URL = "https://api.scryfall.com/bulk-data/oracle-cards";

// Scryfall requires a descriptive User-Agent per their API policy
const SCRYFALL_HEADERS = {
  "User-Agent": "MTGAnalysisService/1.0 (https://github.com/your-repo)",
  "Accept": "application/json",
};

const GAMEPLAY_SEMANTIC_FIELDS = new Set([
  "mana_cost", "cmc", "colors", "color_identity", "type_line",
  "oracle_text", "power", "toughness", "loyalty", "defense", "keywords",
]);

export async function scryfallSyncProcessor(
  jobId: string,
  _payload: unknown
): Promise<void> {
  // Update job progress
  const setProgress = (p: number) =>
    db.job.update({ where: { id: jobId }, data: { progress: p } });

  // 1. Fetch bulk data URL
  await setProgress(5);
  const metaRes = await fetch(SCRYFALL_BULK_URL, { headers: SCRYFALL_HEADERS });
  if (!metaRes.ok) throw new Error(`Scryfall bulk meta fetch failed: ${metaRes.status}`);
  const meta = await metaRes.json() as {
    download_uri?: string;
    jsonl_download_uri?: string;
    updated_at: string;
  };

  // Scryfall returns either download_uri (JSON) or jsonl_download_uri (JSONL gzip)
  const downloadUrl = meta.download_uri ?? meta.jsonl_download_uri;
  if (!downloadUrl) throw new Error("Scryfall meta response missing download URL");

  const syncRecord = await db.scryfallSync.create({
    data: {
      bulkDataType: "oracle_cards",
      sourceUrl: downloadUrl,
      sourceVersion: meta.updated_at,
      status: "RUNNING",
    },
  });

  await setProgress(10);

  // 2. Download oracle cards bulk file
  // Scryfall serves JSONL gzip — decompress with zlib before parsing
  const dataRes = await fetch(downloadUrl, { headers: SCRYFALL_HEADERS });
  if (!dataRes.ok) throw new Error(`Scryfall data fetch failed: ${dataRes.status}`);

  const isGzip = downloadUrl.endsWith(".gz");
  const isJsonl = downloadUrl.includes(".jsonl");

  await setProgress(20);

  let newCards = 0, updatedCards = 0, unchangedCards = 0;
  let processedCount = 0;

  async function processCard(sc: ScryfallCardRecord) {
    const newHash = scryfallGameplayHash(sc);
    const existing = await db.card.findUnique({ where: { oracleId: sc.oracle_id } });

    // Resolve representative image URI: top-level image_uris.normal, or
    // first card face's image_uris.normal for double-faced cards.
    const resolvedImageUri = resolveScryfallImages(sc).normal;

    if (!existing) {
      // New card — insert and queue for parse + embed
      await db.card.create({
        data: {
          oracleId: sc.oracle_id,
          name: sc.name,
          manaCost: sc.mana_cost ?? null,
          manaValue: sc.cmc,
          colors: sc.colors ?? [],
          colorIdentity: sc.color_identity ?? [],
          typeLine: sc.type_line,
          oracleText: sc.oracle_text ?? null,
          power: sc.power ?? null,
          toughness: sc.toughness ?? null,
          loyalty: sc.loyalty ?? null,
          defense: sc.defense ?? null,
          keywords: sc.keywords ?? [],
          legalities: sc.legalities ?? {},
          imageUri: resolvedImageUri,
          dataVersion: meta.updated_at,
          fieldHash: newHash,
        },
      });

      // Queue parse job for new card (parse → embed → new_card_impact pipeline)
      await db.job.createMany({
        data: [
          {
            type: "parse_card",
            status: "PENDING" as const,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            payload: { oracle_id: sc.oracle_id, reason: "new_card" } as any,
            clientId: null as string | null,
          },
          {
            type: "new_card_impact",
            status: "PENDING" as const,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            payload: { new_oracle_id: sc.oracle_id } as any,
            clientId: null as string | null,
          },
        ],
      });

      newCards++;
    } else if (existing.fieldHash !== newHash) {
      // Changed card — classify changes
      const changedFields = classifyChangedFields(existing, sc);
      const isGameplaySemantic = changedFields.gameplay_semantic.length > 0;

      await db.card.update({
        where: { oracleId: sc.oracle_id },
        data: {
          name: sc.name,
          manaCost: sc.mana_cost ?? null,
          manaValue: sc.cmc,
          colors: sc.colors ?? [],
          colorIdentity: sc.color_identity ?? [],
          typeLine: sc.type_line,
          oracleText: sc.oracle_text ?? null,
          power: sc.power ?? null,
          toughness: sc.toughness ?? null,
          keywords: sc.keywords ?? [],
          legalities: sc.legalities ?? {},
          imageUri: resolvedImageUri,
          dataVersion: meta.updated_at,
          fieldHash: newHash,
        },
      });

      await db.cardFieldChangeLog.create({
        data: {
          oracleId: sc.oracle_id,
          changedFields: changedFields,
          changeType: isGameplaySemantic ? "gameplay_semantic" : "printing",
          triggeredWork: isGameplaySemantic ? ["reparse", "re_embed", "re_analyze"] : [],
          syncJobId: jobId,
        },
      });

      if (isGameplaySemantic) {
        await db.job.create({
          data: {
            type: "parse_card",
            status: "PENDING",
            payload: { oracle_id: sc.oracle_id, reason: "gameplay_change" },
          },
        });
      }

      updatedCards++;
    } else {
      // Card unchanged gameplay-wise — but backfill imageUri if it was null
      if (!existing.imageUri && resolvedImageUri) {
        await db.card.update({
          where: { oracleId: sc.oracle_id },
          data: { imageUri: resolvedImageUri },
        });
      }
      unchangedCards++;
    }

    processedCount++;
    if (processedCount % 500 === 0) {
      // Estimated progress assuming ~30k-40k cards
      const progress = Math.min(90, 20 + Math.round((processedCount / 35000) * 70));
      await setProgress(progress);
    }
  }

  // Stream process to avoid holding entire dataset in memory
  if (isJsonl) {
    const webStream = dataRes.body;
    if (!webStream) throw new Error("No response body available from Scryfall");
    let nodeStream: NodeJS.ReadableStream = Readable.fromWeb(webStream as any);
    if (isGzip) {
      const gunzip = createGunzip();
      nodeStream = nodeStream.pipe(gunzip);
    }

    const rl = readline.createInterface({
      input: nodeStream,
      crlfDelay: Infinity,
    });

    for await (const line of rl) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const card = JSON.parse(trimmed) as ScryfallCardRecord;
      await processCard(card);
    }
  } else {
    const jsonText = await dataRes.text();
    const cards = JSON.parse(jsonText) as ScryfallCardRecord[];
    for (const card of cards) {
      await processCard(card);
    }
  }

  await db.scryfallSync.update({
    where: { id: syncRecord.id },
    data: {
      status: "COMPLETED",
      newCards,
      updatedCards,
      unchangedCards,
      completedAt: new Date(),
    },
  });

  // Refresh the admin/scoring ability vocabulary after the canonical card
  // keyword arrays have been synchronized.
  await syncKeywordAbilitiesFromCards(db);

  await setProgress(100);
  console.log(
    `[ScryfallSync] Done: ${newCards} new, ${updatedCards} updated, ${unchangedCards} unchanged`
  );
}

function classifyChangedFields(
  existing: { name: string; manaCost: string | null; manaValue: number; colors: string[]; oracleText: string | null; typeLine: string },
  incoming: ScryfallCardRecord
): { gameplay_semantic: string[]; printing: string[]; presentation: string[] } {
  const gameplay_semantic: string[] = [];
  const printing: string[] = [];
  const presentation: string[] = [];

  if (existing.manaCost !== (incoming.mana_cost ?? null)) gameplay_semantic.push("mana_cost");
  if (existing.manaValue !== incoming.cmc) gameplay_semantic.push("cmc");
  if (JSON.stringify(existing.colors) !== JSON.stringify(incoming.colors)) gameplay_semantic.push("colors");
  if (existing.oracleText !== (incoming.oracle_text ?? null)) gameplay_semantic.push("oracle_text");
  if (existing.typeLine !== incoming.type_line) gameplay_semantic.push("type_line");
  if (existing.name !== incoming.name) presentation.push("name");

  return { gameplay_semantic, printing, presentation };
}
