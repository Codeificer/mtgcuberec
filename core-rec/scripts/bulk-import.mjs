#!/usr/bin/env node
/**
 * scripts/bulk-import.mjs
 *
 * Standalone script that downloads the Scryfall default_cards bulk file
 * to data/scryfall-bulk.json and upserts every card into CardCache.
 *
 * Run from the project root:
 *   node scripts/bulk-import.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

// ---------------------------------------------------------------------------
// Bootstrap — load .env
// ---------------------------------------------------------------------------
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
  console.log('[env] Loaded .env');
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const BULK_DATA_INDEX = 'https://api.scryfall.com/bulk-data/default-cards';
const DATA_DIR = path.join(ROOT, 'data');
const BULK_FILE = path.join(DATA_DIR, 'scryfall-bulk.json');
const META_FILE = path.join(DATA_DIR, 'scryfall-bulk.meta.json');
const STALE_DAYS = 7;
const BATCH_SIZE = 200;

const db = new PrismaClient();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function log(msg) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${msg}`);
}

function readMeta() {
  try { return JSON.parse(fs.readFileSync(META_FILE, 'utf8')); }
  catch { return null; }
}

function isStale(meta) {
  if (!meta || !fs.existsSync(BULK_FILE)) return true;
  const age = Date.now() - new Date(meta.downloadedAt).getTime();
  return age > STALE_DAYS * 24 * 60 * 60 * 1000;
}

// ---------------------------------------------------------------------------
// Download
// ---------------------------------------------------------------------------
import zlib from 'zlib';
import readline from 'readline';
import { Readable } from 'stream';

async function downloadBulkFile(downloadUri, updatedAt) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  log(`Downloading to ${BULK_FILE} …`);

  const res = await fetch(downloadUri, { headers: { 'User-Agent': 'MTGCubeRec/1.0' } });
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);

  const isGz = downloadUri.endsWith('.gz');
  const isJsonl = downloadUri.includes('.jsonl');

  const nodeStream = Readable.fromWeb(res.body);
  const decompressedStream = isGz ? nodeStream.pipe(zlib.createGunzip()) : nodeStream;

  const writer = fs.createWriteStream(BULK_FILE);
  let bytes = 0;
  let lastLog = 0;

  if (isJsonl) {
    // Convert JSONL stream to a single JSON array format: [\n{...},\n{...}\n]
    writer.write('[\n');
    let first = true;
    const rl = readline.createInterface({ input: decompressedStream });
    for await (const line of rl) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (!first) {
        writer.write(',\n');
      } else {
        first = false;
      }
      writer.write(trimmed);
      bytes += Buffer.byteLength(trimmed);
      const mb = Math.floor(bytes / 1024 / 1024);
      if (mb >= lastLog + 50) {
        log(`  …${mb} MB downloaded & decompressed`);
        lastLog = mb;
      }
    }
    writer.write('\n]');
  } else {
    decompressedStream.on('data', (chunk) => {
      bytes += chunk.length;
      const mb = Math.floor(bytes / 1024 / 1024);
      if (mb >= lastLog + 50) {
        log(`  …${mb} MB downloaded`);
        lastLog = mb;
      }
    });
    decompressedStream.pipe(writer);
    await new Promise((resolve, reject) => {
      decompressedStream.on('end', resolve);
      decompressedStream.on('error', reject);
    });
  }

  writer.end();
  await new Promise((resolve, reject) => {
    writer.on('finish', resolve);
    writer.on('error', reject);
  });

  const meta = { downloadedAt: new Date().toISOString(), updatedAt, downloadUri };
  fs.writeFileSync(META_FILE, JSON.stringify(meta, null, 2));
  log(`Saved ${(bytes / 1024 / 1024).toFixed(1)} MB → ${BULK_FILE}`);
}

// ---------------------------------------------------------------------------
// Stream-parse the local JSON array file using bracket-depth tracking.
// The file is a JSON array where each element may span multiple lines.
// We scan character-by-character to extract complete {...} objects.
// ---------------------------------------------------------------------------
async function* streamJsonObjects(filePath) {
  const CHUNK = 256 * 1024; // 256 KB read buffer
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.allocUnsafe(CHUNK);
  let partial = '';
  let depth = 0;
  let inString = false;
  let escape = false;

  // Build up complete object strings character by character
  let objectChars = [];

  try {
    while (true) {
      const bytesRead = fs.readSync(fd, buf, 0, CHUNK, null);
      if (bytesRead === 0) break;

      const chunk = buf.toString('utf8', 0, bytesRead);
      const text = partial + chunk;
      partial = '';
      let i = 0;

      while (i < text.length) {
        const ch = text[i];

        if (escape) {
          if (depth > 0) objectChars.push(ch);
          escape = false;
          i++;
          continue;
        }

        if (inString) {
          if (ch === '\\') {
            if (depth > 0) objectChars.push(ch);
            escape = true;
          } else if (ch === '"') {
            inString = false;
            if (depth > 0) objectChars.push(ch);
          } else {
            if (depth > 0) objectChars.push(ch);
          }
          i++;
          continue;
        }

        if (ch === '"') {
          inString = true;
          if (depth > 0) objectChars.push(ch);
          i++;
          continue;
        }

        if (ch === '{') {
          depth++;
          objectChars.push(ch);
          i++;
          continue;
        }

        if (ch === '}') {
          objectChars.push(ch);
          depth--;
          if (depth === 0) {
            // Complete top-level object — parse it
            const json = objectChars.join('');
            objectChars = [];
            try {
              yield JSON.parse(json);
            } catch {
              // skip malformed
            }
          }
          i++;
          continue;
        }

        // Any other character: accumulate if inside an object
        if (depth > 0) objectChars.push(ch);
        i++;
      }
    }
  } finally {
    fs.closeSync(fd);
  }
}

// ---------------------------------------------------------------------------
// Transform
// ---------------------------------------------------------------------------
function transformCard(data) {
  if (!data.id || !data.name || !data.type_line) return null;

  // Use Scryfall CDN URLs — Gatherer is deprecated and throttles heavily.
  const imageUrl =
    data.image_uris?.normal ||
    data.card_faces?.[0]?.image_uris?.normal ||
    null;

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
    prices: data.prices ?? null,
    legalities: data.legalities ?? null,
  };
}

// ---------------------------------------------------------------------------
// Flush batch
// ---------------------------------------------------------------------------
async function flushBatch(batch, result) {
  if (!batch.length) return;
  try {
    await db.$transaction(
      batch.map(row =>
        db.cardCache.upsert({
          where: { scryfallId: row.scryfallId },
          create: row,
          update: {
            oracleId: row.oracleId,
            illustrationId: row.illustrationId,
            name: row.name, manaCost: row.manaCost, cmc: row.cmc,
            colors: row.colors, colorIdentity: row.colorIdentity,
            type: row.type, oracleText: row.oracleText,
            power: row.power, toughness: row.toughness, loyalty: row.loyalty,
            rarity: row.rarity, set: row.set, setName: row.setName,
            collectorNumber: row.collectorNumber,
            imageUrl: row.imageUrl, previewImageUrl: row.previewImageUrl,
            prices: row.prices, legalities: row.legalities,
          },
        })
      ),
      { timeout: 30000 }
    );
    result.upserted += batch.length;
  } catch (err) {
    console.error('[batch error]', err.message);
    result.errors += batch.length;
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  log('Fetching bulk-data index…');
  const indexRes = await fetch(BULK_DATA_INDEX, { headers: { 'User-Agent': 'MTGCubeRec/1.0' } });
  if (!indexRes.ok) throw new Error(`Index fetch failed: ${indexRes.status}`);
  const index = await indexRes.json();
  const downloadUri = index.download_uri || index.jsonl_download_uri;
  const updatedAt = index.updated_at;
  log(`Scryfall bulk file updated at: ${updatedAt}`);

  const meta = readMeta();
  if (isStale(meta)) {
    log(`Local file missing or stale — downloading…`);
    await downloadBulkFile(downloadUri, updatedAt);
  } else {
    log(`Using cached file (downloaded ${meta.downloadedAt})`);
  }

  log('Parsing and upserting into CardCache…');
  const result = { total: 0, upserted: 0, skipped: 0, errors: 0 };
  let batch = [];
  const startMs = Date.now();

  for await (const raw of streamJsonObjects(BULK_FILE)) {
    result.total++;
    const row = transformCard(raw);
    if (!row) { result.skipped++; continue; }
    batch.push(row);
    if (batch.length >= BATCH_SIZE) {
      await flushBatch(batch, result);
      batch = [];
      const elapsed = ((Date.now() - startMs) / 1000).toFixed(0);
      const rate = (result.upserted / ((Date.now() - startMs) / 1000)).toFixed(0);
      log(`  upserted ${result.upserted.toLocaleString()} / ${result.total.toLocaleString()}  (${rate}/s, ${elapsed}s)`);
    }
  }

  await flushBatch(batch, result);
  const elapsed = ((Date.now() - startMs) / 1000).toFixed(1);
  log(`\nDone in ${elapsed}s`);
  log(`  total:    ${result.total.toLocaleString()}`);
  log(`  upserted: ${result.upserted.toLocaleString()}`);
  log(`  skipped:  ${result.skipped.toLocaleString()}`);
  log(`  errors:   ${result.errors.toLocaleString()}`);
  await db.$disconnect();
}

main().catch(err => {
  console.error(err);
  db.$disconnect().finally(() => process.exit(1));
});
