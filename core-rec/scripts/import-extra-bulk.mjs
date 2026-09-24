#!/usr/bin/env node
/**
 * scripts/import-extra-bulk.mjs
 *
 * Downloads and imports the three remaining Scryfall bulk-data datasets:
 *   • rulings      — card rulings keyed by oracle_id (~26 MB)
 *   • oracle_tags  — Tagger oracle tags keyed by oracle_id (~18 MB)
 *   • art_tags     — Tagger art/illustration tags (~41 MB)
 *
 * All three are stored as JSON columns on the existing CardCache rows.
 * Because they are keyed by oracle_id (shared across printings), one
 * oracle_id → many scryfallIds; we update every matching CardCache row.
 *
 * Run from the project root:
 *   node scripts/import-extra-bulk.mjs
 *
 * Options (env vars):
 *   SKIP_DOWNLOAD=1   Use existing local files without re-downloading
 *   ONLY=rulings      Import only one dataset (rulings|oracle_tags|art_tags)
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
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    const val = t.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
  console.log('[env] Loaded .env');
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const DATA_DIR = path.join(ROOT, 'data');
const BULK_INDEX_URL = 'https://api.scryfall.com/bulk-data';
const SKIP_DOWNLOAD = process.env.SKIP_DOWNLOAD === '1';
const ONLY = process.env.ONLY ?? null; // 'rulings' | 'oracle_tags' | 'art_tags'
/** Batch size for DB updates (oracle_ids per batch) */
const BATCH_SIZE = 200;

const db = new PrismaClient();

// ---------------------------------------------------------------------------
// Utilities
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

function isStale(type, staleHours = 24) {
  const meta = readMeta(type);
  if (!meta || !fs.existsSync(filePath(type))) return true;
  const age = Date.now() - new Date(meta.downloadedAt).getTime();
  return age > staleHours * 3600 * 1000;
}

// ---------------------------------------------------------------------------
// Download helper
// ---------------------------------------------------------------------------
import zlib from 'zlib';
import readline from 'readline';
import { Readable } from 'stream';

async function download(url, destPath, label) {
  log(`Downloading ${label} → ${path.basename(destPath)} …`);
  const res = await fetch(url, { headers: { 'User-Agent': 'MTGCubeRec/1.0' } });
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status} ${url}`);

  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

  const isGz = url.endsWith('.gz');
  const isJsonl = url.includes('.jsonl');

  const nodeStream = Readable.fromWeb(res.body);
  const decompressedStream = isGz ? nodeStream.pipe(zlib.createGunzip()) : nodeStream;

  const writer = fs.createWriteStream(destPath);
  let bytes = 0;
  let lastLog = 0;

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
      if (mb >= lastLog + 10) { log(`  …${mb} MB`); lastLog = mb; }
    }
    writer.write('\n]');
  } else {
    decompressedStream.on('data', (chunk) => {
      bytes += chunk.length;
      const mb = Math.floor(bytes / 1024 / 1024);
      if (mb >= lastLog + 10) { log(`  …${mb} MB`); lastLog = mb; }
    });
    decompressedStream.pipe(writer);
    await new Promise((resolve, reject) => {
      decompressedStream.on('end', resolve);
      decompressedStream.on('error', reject);
    });
  }

  writer.end();
  await new Promise((resolve, reject) => { writer.on('finish', resolve); writer.on('error', reject); });
  log(`Saved ${(bytes / 1024 / 1024).toFixed(1)} MB`);
  return bytes;
}

// ---------------------------------------------------------------------------
// Stream-parse a JSON array file using bracket-depth tracking.
// Works whether each object is on one line or spans multiple lines.
// ---------------------------------------------------------------------------
async function* streamJsonObjects(filePath) {
  const CHUNK = 256 * 1024;
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.allocUnsafe(CHUNK);
  let depth = 0;
  let inString = false;
  let escape = false;
  let objectChars = [];

  try {
    while (true) {
      const bytesRead = fs.readSync(fd, buf, 0, CHUNK, null);
      if (bytesRead === 0) break;
      const text = buf.toString('utf8', 0, bytesRead);
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (escape) { if (depth > 0) objectChars.push(ch); escape = false; continue; }
        if (inString) {
          if (ch === '\\') { if (depth > 0) objectChars.push(ch); escape = true; }
          else if (ch === '"') { inString = false; if (depth > 0) objectChars.push(ch); }
          else { if (depth > 0) objectChars.push(ch); }
          continue;
        }
        if (ch === '"') { inString = true; if (depth > 0) objectChars.push(ch); continue; }
        if (ch === '{') { depth++; objectChars.push(ch); continue; }
        if (ch === '}') {
          objectChars.push(ch);
          depth--;
          if (depth === 0) {
            try { yield JSON.parse(objectChars.join('')); } catch { /* skip */ }
            objectChars = [];
          }
          continue;
        }
        if (depth > 0) objectChars.push(ch);
      }
    }
  } finally {
    fs.closeSync(fd);
  }
}

// ---------------------------------------------------------------------------
// Fetch bulk-data index and return download URIs by type
// ---------------------------------------------------------------------------
async function fetchBulkIndex() {
  log('Fetching bulk-data index from Scryfall…');
  const res = await fetch(BULK_INDEX_URL, { headers: { 'User-Agent': 'MTGCubeRec/1.0' } });
  if (!res.ok) throw new Error(`Index fetch failed: ${res.status}`);
  const data = await res.json();
  const byType = {};
  for (const entry of data.data) {
    byType[entry.type] = { uri: entry.download_uri || entry.jsonl_download_uri, updatedAt: entry.updated_at };
  }
  return byType;
}

// ===========================================================================
// RULINGS
// Scryfall format: [{object:"ruling", oracle_id, source, published_at, comment}]
// Strategy: load all rulings into a Map<oracle_id, ruling[]>, then
//           batch-update CardCache rows by oracle_id.
// ===========================================================================
async function importRulings(downloadUri) {
  const file = filePath('rulings');
  const type = 'rulings';

  if (!SKIP_DOWNLOAD && isStale(type)) {
    const bytes = await download(downloadUri, file, 'Rulings');
    fs.writeFileSync(metaPath(type), JSON.stringify({ downloadedAt: new Date().toISOString(), downloadUri }));
    log(`Rulings file saved (${(bytes / 1024 / 1024).toFixed(1)} MB)`);
  } else {
    log(`Rulings: using cached file`);
  }

  log('Building oracle_id → rulings map…');
  /** @type {Map<string, Array<{source:string, published_at:string, comment:string}>>} */
  const byOracle = new Map();
  let total = 0;

  for await (const r of streamJsonObjects(file)) {
    if (!r.oracle_id) continue;
    const entry = { source: r.source, published_at: r.published_at, comment: r.comment };
    const list = byOracle.get(r.oracle_id);
    if (list) list.push(entry);
    else byOracle.set(r.oracle_id, [entry]);
    total++;
  }
  log(`Loaded ${total.toLocaleString()} rulings for ${byOracle.size.toLocaleString()} oracle IDs`);

  log('Updating CardCache rows with rulings…');
  let updated = 0;
  const oracleIds = [...byOracle.keys()];

  for (let i = 0; i < oracleIds.length; i += BATCH_SIZE) {
    const batch = oracleIds.slice(i, i + BATCH_SIZE);
    // Update all CardCache rows whose oracleId is in this batch
    await Promise.all(
      batch.map(oid =>
        db.cardCache.updateMany({
          where: { oracleId: oid },
          data: { rulings: byOracle.get(oid) },
        })
      )
    );
    updated += batch.length;
    if (updated % 2000 === 0 || updated === oracleIds.length) {
      log(`  …${updated.toLocaleString()} / ${oracleIds.size?.toLocaleString() ?? oracleIds.length.toLocaleString()} oracle IDs`);
    }
  }
  log(`Rulings: done — ${updated.toLocaleString()} oracle IDs updated`);
}

// ===========================================================================
// ORACLE TAGS
// Scryfall format: [{object:"tag", id, label, slug, type, taggings:[{oracle_id, weight}]}]
// Strategy: load all tags into a Map<oracle_id, string[]> (label list),
//           then batch-update CardCache by oracle_id.
// ===========================================================================
async function importOracleTags(downloadUri) {
  const file = filePath('oracle_tags');
  const type = 'oracle_tags';

  if (!SKIP_DOWNLOAD && isStale(type)) {
    const bytes = await download(downloadUri, file, 'Oracle Tags');
    fs.writeFileSync(metaPath(type), JSON.stringify({ downloadedAt: new Date().toISOString(), downloadUri }));
    log(`Oracle tags file saved (${(bytes / 1024 / 1024).toFixed(1)} MB)`);
  } else {
    log(`Oracle tags: using cached file`);
  }

  log('Building oracle_id → tags map…');
  /** @type {Map<string, string[]>} */
  const byOracle = new Map();
  let tagCount = 0;

  for await (const tag of streamJsonObjects(file)) {
    if (!Array.isArray(tag.taggings) || !tag.label) continue;
    for (const tagging of tag.taggings) {
      if (!tagging.oracle_id) continue;
      const list = byOracle.get(tagging.oracle_id);
      if (list) list.push(tag.label);
      else byOracle.set(tagging.oracle_id, [tag.label]);
      tagCount++;
    }
  }
  log(`Loaded ${tagCount.toLocaleString()} tag assignments for ${byOracle.size.toLocaleString()} oracle IDs`);

  log('Updating CardCache rows with oracle tags…');
  let updated = 0;
  const oracleIds = [...byOracle.keys()];

  for (let i = 0; i < oracleIds.length; i += BATCH_SIZE) {
    const batch = oracleIds.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(oid =>
        db.cardCache.updateMany({
          where: { oracleId: oid },
          data: { oracleTags: byOracle.get(oid) },
        })
      )
    );
    updated += batch.length;
    if (updated % 2000 === 0 || updated === oracleIds.length) {
      log(`  …${updated.toLocaleString()} / ${oracleIds.length.toLocaleString()} oracle IDs`);
    }
  }
  log(`Oracle tags: done — ${updated.toLocaleString()} oracle IDs updated`);
}

// ===========================================================================
// ART TAGS
// Format: [{object:"tag", id, label, slug, type:"illustration",
//           taggings:[{illustration_id, weight}]}]
// Art tags are keyed by illustration_id (not oracle_id).
// Strategy: build illustration_id → tags[], then batch-update CardCache
//           rows whose illustrationId matches.
// ===========================================================================
async function importArtTags(downloadUri) {
  const file = filePath('art_tags');
  const type = 'art_tags';

  if (!SKIP_DOWNLOAD && isStale(type)) {
    const bytes = await download(downloadUri, file, 'Art Tags');
    fs.writeFileSync(metaPath(type), JSON.stringify({ downloadedAt: new Date().toISOString(), downloadUri }));
    log(`Art tags file saved (${(bytes / 1024 / 1024).toFixed(1)} MB)`);
  } else {
    log(`Art tags: using cached file`);
  }

  log('Building illustration_id → art tags map…');
  /** @type {Map<string, string[]>} */
  const byIllustration = new Map();
  let tagCount = 0;
  let sampleLogged = false;

  for await (const tag of streamJsonObjects(file)) {
    if (!Array.isArray(tag.taggings) || !tag.label) continue;

    if (!sampleLogged) {
      log(`Art tag sample tagging keys: ${Object.keys(tag.taggings[0] ?? {}).join(', ')}`);
      sampleLogged = true;
    }

    for (const tagging of tag.taggings) {
      const illId = tagging.illustration_id;
      if (!illId) continue;
      const list = byIllustration.get(illId);
      if (list) list.push(tag.label);
      else byIllustration.set(illId, [tag.label]);
      tagCount++;
    }
  }
  log(`Loaded ${tagCount.toLocaleString()} art tag assignments for ${byIllustration.size.toLocaleString()} illustration IDs`);

  if (byIllustration.size === 0) {
    log('Art tags: no illustration_id taggings found — skipping DB update');
    return;
  }

  log('Updating CardCache rows with art tags…');
  let updated = 0;
  const illustrationIds = [...byIllustration.keys()];

  for (let i = 0; i < illustrationIds.length; i += BATCH_SIZE) {
    const batch = illustrationIds.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(illId =>
        db.cardCache.updateMany({
          where: { illustrationId: illId },
          data: { artTags: byIllustration.get(illId) },
        })
      )
    );
    updated += batch.length;
    if (updated % 2000 === 0 || updated === illustrationIds.length) {
      log(`  …${updated.toLocaleString()} / ${illustrationIds.length.toLocaleString()} illustration IDs`);
    }
  }
  log(`Art tags: done — ${updated.toLocaleString()} illustration IDs updated`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  log('=== Scryfall Extra Bulk Import ===');
  log(`SKIP_DOWNLOAD=${SKIP_DOWNLOAD}  ONLY=${ONLY ?? 'all'}`);

  // Fetch the index once to get fresh download URIs
  const index = await fetchBulkIndex();

  const tasks = [
    { key: 'rulings',     fn: importRulings,     uri: index['rulings']?.uri },
    { key: 'oracle_tags', fn: importOracleTags,   uri: index['oracle_tags']?.uri },
    { key: 'art_tags',    fn: importArtTags,       uri: index['art_tags']?.uri },
  ].filter(t => !ONLY || t.key === ONLY);

  for (const task of tasks) {
    if (!task.uri) { log(`WARN: No download URI found for ${task.key} — skipping`); continue; }
    log(`\n--- ${task.key} ---`);
    const start = Date.now();
    await task.fn(task.uri);
    log(`${task.key} finished in ${((Date.now() - start) / 1000).toFixed(1)}s`);
  }

  log('\n=== All done ===');
  await db.$disconnect();
}

main().catch(err => {
  console.error(err);
  db.$disconnect().finally(() => process.exit(1));
});
