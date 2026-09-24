#!/usr/bin/env node
/**
 * scripts/download-scryfall-bulk.mjs
 *
 * Downloads one or more of the large Scryfall card-object bulk datasets to the
 * data/ directory.  These files are too large to commit to git (gitignored) but
 * are used locally for analytics, card-art pipelines, or ad-hoc queries.
 *
 * Datasets managed:
 *   all_cards       → data/scryfall-all_cards.json       (~2 GB)
 *   oracle_cards    → data/scryfall-oracle_cards.json    (~120 MB, one entry per oracle)
 *   unique_artwork  → data/scryfall-unique_artwork.json  (~900 MB, one entry per artwork)
 *
 * Each file gets a companion data/scryfall-<type>.meta.json sidecar that
 * records downloadedAt, updatedAt, and downloadUri — the same format used by
 * scryfall-bulk.meta.json (default_cards).
 *
 * Usage:
 *   node scripts/download-scryfall-bulk.mjs               # download all three
 *   node scripts/download-scryfall-bulk.mjs all_cards     # download one
 *   node scripts/download-scryfall-bulk.mjs oracle_cards unique_artwork
 *
 * Environment:
 *   FORCE=1   Re-download even if the local file is fresh (< STALE_DAYS old)
 *   STALE_DAYS=<n>   Override the freshness window (default: 7 days)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// ---------------------------------------------------------------------------
// Bootstrap — load .env
// ---------------------------------------------------------------------------
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    const val = t.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const DATA_DIR = path.join(ROOT, 'data');
const BULK_INDEX_URL = 'https://api.scryfall.com/bulk-data';
const STALE_DAYS = parseInt(process.env.STALE_DAYS ?? '7', 10);
const FORCE = process.env.FORCE === '1';

/** All three datasets this script manages */
const ALL_TYPES = ['all_cards', 'oracle_cards', 'unique_artwork'];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function log(msg) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${msg}`);
}

function filePath(type) {
  return path.join(DATA_DIR, `scryfall-${type}.json`);
}

function metaPath(type) {
  return path.join(DATA_DIR, `scryfall-${type}.meta.json`);
}

function readMeta(type) {
  try { return JSON.parse(fs.readFileSync(metaPath(type), 'utf8')); }
  catch { return null; }
}

function isStale(type) {
  if (FORCE) return true;
  const meta = readMeta(type);
  if (!meta || !fs.existsSync(filePath(type))) return true;
  const ageMs = Date.now() - new Date(meta.downloadedAt).getTime();
  return ageMs > STALE_DAYS * 24 * 60 * 60 * 1000;
}

// ---------------------------------------------------------------------------
// Fetch the bulk-data index and return a map of type → { uri, updatedAt }
// ---------------------------------------------------------------------------
async function fetchBulkIndex() {
  log('Fetching bulk-data index from Scryfall…');
  const res = await fetch(BULK_INDEX_URL, { headers: { 'User-Agent': 'MTGCubeRec/1.0' } });
  if (!res.ok) throw new Error(`Index fetch failed: ${res.status}`);
  const data = await res.json();
  /** @type {Record<string, {uri: string, updatedAt: string}>} */
  const byType = {};
  for (const entry of data.data) {
    byType[entry.type] = { uri: entry.download_uri || entry.jsonl_download_uri, updatedAt: entry.updated_at };
  }
  return byType;
}

// ---------------------------------------------------------------------------
// Download a single file with progress logging
// ---------------------------------------------------------------------------
import zlib from 'zlib';
import readline from 'readline';
import { Readable } from 'stream';

async function downloadFile(type, uri, updatedAt) {
  const dest = filePath(type);
  log(`Downloading ${type} → ${path.basename(dest)} …`);

  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

  const res = await fetch(uri, { headers: { 'User-Agent': 'MTGCubeRec/1.0' } });
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status} ${uri}`);

  const isGz = uri.endsWith('.gz');
  const isJsonl = uri.includes('.jsonl');

  const nodeStream = Readable.fromWeb(res.body);
  const decompressedStream = isGz ? nodeStream.pipe(zlib.createGunzip()) : nodeStream;

  const writer = fs.createWriteStream(dest);
  let bytes = 0;
  let lastLogMb = 0;

  if (isJsonl) {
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
      if (mb >= lastLogMb + 100) {
        log(`  …${mb} MB downloaded & decompressed`);
        lastLogMb = mb;
      }
    }
    writer.write('\n]');
  } else {
    decompressedStream.on('data', (chunk) => {
      bytes += chunk.length;
      const mb = Math.floor(bytes / 1024 / 1024);
      if (mb >= lastLogMb + 100) {
        log(`  …${mb} MB downloaded`);
        lastLogMb = mb;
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

  const meta = {
    downloadedAt: new Date().toISOString(),
    updatedAt,
    downloadUri: uri,
  };
  fs.writeFileSync(metaPath(type), JSON.stringify(meta, null, 2));

  log(`Saved ${(bytes / 1024 / 1024).toFixed(1)} MB → ${dest}`);
  return bytes;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  // Determine which types to process from CLI args (default: all three)
  const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const requested = args.length > 0 ? args : ALL_TYPES;

  const unknown = requested.filter(t => !ALL_TYPES.includes(t));
  if (unknown.length > 0) {
    console.error(`Unknown type(s): ${unknown.join(', ')}`);
    console.error(`Valid types: ${ALL_TYPES.join(', ')}`);
    process.exit(1);
  }

  log('=== Scryfall Bulk Download ===');
  log(`Types: ${requested.join(', ')}  |  STALE_DAYS=${STALE_DAYS}  FORCE=${FORCE}`);

  // Fetch the index once to get current download URIs and updated_at timestamps
  const index = await fetchBulkIndex();

  let allSkipped = true;

  for (const type of requested) {
    const entry = index[type];
    if (!entry) {
      log(`WARN: No entry found in Scryfall index for type "${type}" — skipping`);
      continue;
    }

    if (!isStale(type)) {
      const meta = readMeta(type);
      log(`${type}: up to date (downloaded ${meta.downloadedAt}, Scryfall updated ${entry.updatedAt}) — skipping`);
      log(`  Use FORCE=1 to re-download`);
      continue;
    }

    allSkipped = false;
    const start = Date.now();
    await downloadFile(type, entry.uri, entry.updatedAt);
    log(`${type}: done in ${((Date.now() - start) / 1000).toFixed(1)}s`);
  }

  if (allSkipped) {
    log('\nAll files are up to date. Nothing downloaded.');
  } else {
    log('\n=== All downloads complete ===');
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
