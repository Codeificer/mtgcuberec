/**
 * Scryfall bulk-data importer
 *
 * Workflow:
 *  1. Fetch the bulk-data index from Scryfall to get the current download URL
 *     and updated_at timestamp.
 *  2. If a local copy exists at data/scryfall-bulk.json and is fresher than
 *     STALE_DAYS, skip the download and read from the local file.
 *  3. Otherwise download the file (~500 MB) and save it to
 *     data/scryfall-bulk.json alongside a small metadata sidecar.
 *  4. Stream-parse the local file line-by-line and upsert every card into the
 *     CardCache table in batches of BATCH_SIZE.
 *
 * The data/ directory is gitignored; only the code is committed.
 */

import fs from 'fs';
import path from 'path';
import { db } from '@/lib/db';
import { Prisma } from '@prisma/client';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const BULK_DATA_INDEX = 'https://api.scryfall.com/bulk-data/default-cards';
const DATA_DIR = path.join(process.cwd(), 'data');
const BULK_FILE = path.join(DATA_DIR, 'scryfall-bulk.json');
const META_FILE = path.join(DATA_DIR, 'scryfall-bulk.meta.json');
/** Re-download if the local file is older than this many days */
const STALE_DAYS = 7;
const BATCH_SIZE = 500;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BulkImportResult {
  total: number;
  upserted: number;
  skipped: number;
  errors: number;
}

export type ProgressCallback = (msg: string) => void;

interface BulkMeta {
  downloadedAt: string;  // ISO timestamp of when we saved the file
  updatedAt: string;     // Scryfall's updated_at for the bulk file
  downloadUri: string;
}

// ---------------------------------------------------------------------------
// Local file helpers
// ---------------------------------------------------------------------------

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readMeta(): BulkMeta | null {
  try {
    return JSON.parse(fs.readFileSync(META_FILE, 'utf8')) as BulkMeta;
  } catch {
    return null;
  }
}

function writeMeta(meta: BulkMeta) {
  fs.writeFileSync(META_FILE, JSON.stringify(meta, null, 2), 'utf8');
}

function isStale(meta: BulkMeta | null): boolean {
  if (!meta) return true;
  if (!fs.existsSync(BULK_FILE)) return true;
  const age = Date.now() - new Date(meta.downloadedAt).getTime();
  return age > STALE_DAYS * 24 * 60 * 60 * 1000;
}

// ---------------------------------------------------------------------------
// Download the bulk file and save it to disk
// ---------------------------------------------------------------------------

async function downloadBulkFile(
  downloadUri: string,
  updatedAt: string,
  onProgress: ProgressCallback,
): Promise<void> {
  ensureDataDir();
  onProgress(`Downloading bulk file to ${BULK_FILE} …`);

  const res = await fetch(downloadUri, {
    headers: { 'User-Agent': 'MTGCubeRec/1.0' },
  });
  if (!res.ok || !res.body) {
    throw new Error(`Download failed: ${res.status} ${res.statusText}`);
  }

  const writer = fs.createWriteStream(BULK_FILE);
  const reader = res.body.getReader();
  let bytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      writer.write(Buffer.from(value));
      bytes += value.length;
      if (bytes % (50 * 1024 * 1024) < value.length) {
        onProgress(`  …downloaded ${(bytes / 1024 / 1024).toFixed(0)} MB`);
      }
    }
  } finally {
    writer.end();
  }

  // Wait for the write stream to finish
  await new Promise<void>((resolve, reject) => {
    writer.on('finish', resolve);
    writer.on('error', reject);
  });

  writeMeta({ downloadedAt: new Date().toISOString(), updatedAt, downloadUri });
  onProgress(`Saved ${(bytes / 1024 / 1024).toFixed(1)} MB to ${BULK_FILE}`);
}

// ---------------------------------------------------------------------------
// Stream-parse the local JSON file line-by-line
// The bulk file is a JSON array; each card occupies exactly one line.
// ---------------------------------------------------------------------------

async function* streamLocalCards(): AsyncGenerator<any> {
  const fileStream = fs.createReadStream(BULK_FILE, { encoding: 'utf8' });
  let buffer = '';

  for await (const chunk of fileStream) {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const raw of lines) {
      const line = raw.trim().replace(/^,/, '').replace(/^\[/, '').replace(/\]$/, '').trim();
      if (!line || line === '[' || line === ']') continue;
      try {
        yield JSON.parse(line);
      } catch {
        // malformed line — skip
      }
    }
  }

  if (buffer.trim()) {
    const line = buffer.trim().replace(/^,/, '').replace(/^\[/, '').replace(/\]$/, '').trim();
    if (line) {
      try { yield JSON.parse(line); } catch { /* ignore */ }
    }
  }
}

// ---------------------------------------------------------------------------
// Transform a raw Scryfall record into a CardCache row
// ---------------------------------------------------------------------------

function transformBulkCard(data: any): Prisma.CardCacheCreateInput | null {
  if (!data.id || !data.name || !data.type_line) return null;

  // Prefer Scryfall CDN URLs — Gatherer is deprecated and throttles heavily.
  // For double-faced cards, image_uris lives on card_faces[0].
  const imageUrl =
    data.image_uris?.normal ||
    data.card_faces?.[0]?.image_uris?.normal ||
    null;

  // Small preview (~146×204 px) — separate Scryfall CDN path.
  // If no separate small URL exists, omit it; download-images.mjs derives it.
  const previewImageUrl =
    data.image_uris?.small ||
    data.card_faces?.[0]?.image_uris?.small ||
    null;

  return {
    scryfallId: data.id,
    oracleId: data.oracle_id ?? null,
    illustrationId: data.illustration_id ?? null,
    name: data.name,
    manaCost: data.mana_cost ?? null,
    cmc: data.cmc ?? 0,
    colors: data.colors ?? [],
    colorIdentity: data.color_identity ?? [],
    type: data.type_line,
    oracleText: data.oracle_text ?? null,
    power: data.power ?? null,
    toughness: data.toughness ?? null,
    loyalty: data.loyalty ?? null,
    rarity: data.rarity ?? 'common',
    set: data.set ?? '',
    setName: data.set_name ?? '',
    collectorNumber: data.collector_number ?? '',
    imageUrl,
    previewImageUrl: (previewImageUrl && previewImageUrl !== imageUrl) ? previewImageUrl : null,
    prices: data.prices ?? Prisma.JsonNull,
    legalities: data.legalities ?? Prisma.JsonNull,
  };
}

// ---------------------------------------------------------------------------
// Batch upsert into CardCache
// ---------------------------------------------------------------------------

async function flushBatch(
  batch: Prisma.CardCacheCreateInput[],
  result: BulkImportResult,
) {
  if (batch.length === 0) return;
  try {
    await db.$transaction(
      batch.map((row) =>
        db.cardCache.upsert({
          where: { scryfallId: row.scryfallId },
          create: row,
          update: {
            name: row.name,
            manaCost: row.manaCost,
            cmc: row.cmc,
            colors: row.colors,
            colorIdentity: row.colorIdentity,
            type: row.type,
            oracleText: row.oracleText,
            power: row.power,
            toughness: row.toughness,
            loyalty: row.loyalty,
            rarity: row.rarity,
            set: row.set,
            setName: row.setName,
            collectorNumber: row.collectorNumber,
            oracleId: row.oracleId,
            illustrationId: row.illustrationId,
            imageUrl: row.imageUrl,
            previewImageUrl: row.previewImageUrl,
            prices: row.prices,
            legalities: row.legalities,
          },
        }),
      ),
    );
    result.upserted += batch.length;
  } catch (err) {
    console.error('[bulk-import] Batch error:', err);
    result.errors += batch.length;
  }
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

export async function importBulkData(
  onProgress: ProgressCallback = console.log,
): Promise<BulkImportResult> {
  // Step 1: fetch index to get current download URL + updated_at
  onProgress('Fetching bulk-data index from Scryfall…');
  const indexRes = await fetch(BULK_DATA_INDEX, {
    headers: { 'User-Agent': 'MTGCubeRec/1.0' },
  });
  if (!indexRes.ok) throw new Error(`Index fetch failed: ${indexRes.status}`);
  const index = await indexRes.json();
  const downloadUri: string = index.download_uri;
  const updatedAt: string = index.updated_at;

  // Step 2: decide whether to re-download
  const meta = readMeta();
  if (isStale(meta)) {
    onProgress(`Local file is missing or older than ${STALE_DAYS} days — downloading…`);
    await downloadBulkFile(downloadUri, updatedAt, onProgress);
  } else {
    onProgress(`Using cached file (last downloaded ${meta!.downloadedAt}, Scryfall updated ${meta!.updatedAt})`);
  }

  // Step 3: stream-parse local file → upsert
  onProgress('Parsing local file and upserting into CardCache…');
  const result: BulkImportResult = { total: 0, upserted: 0, skipped: 0, errors: 0 };
  let batch: Prisma.CardCacheCreateInput[] = [];

  for await (const raw of streamLocalCards()) {
    result.total++;
    const row = transformBulkCard(raw);
    if (!row) { result.skipped++; continue; }
    batch.push(row);
    if (batch.length >= BATCH_SIZE) {
      await flushBatch(batch, result);
      batch = [];
      onProgress(`  …upserted ${result.upserted.toLocaleString()} / ~${result.total.toLocaleString()}`);
    }
  }

  await flushBatch(batch, result);
  onProgress(`Done — total=${result.total} upserted=${result.upserted} skipped=${result.skipped} errors=${result.errors}`);
  return result;
}

/**
 * Returns metadata about the locally stored bulk file, or null if it hasn't
 * been downloaded yet.
 */
export function getBulkFileMeta(): BulkMeta | null {
  return readMeta();
}

/**
 * Returns true if the local bulk file exists and is within the stale window.
 */
export function hasFreshBulkFile(): boolean {
  return !isStale(readMeta());
}
