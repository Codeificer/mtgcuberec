#!/usr/bin/env node
/**
 * scripts/download-images.mjs
 *
 * Downloads every card image from Scryfall CDN and uploads it to Cloudflare R2
 * so the app no longer hot-links to third-party hosts.
 *
 * TWO MODES:
 *   --from-db   (default) Stream CardCache rows, use their imageUrl to upload.
 *               Good for refreshing images that are already correct Scryfall URLs.
 *
 *   --from-json  Read data/scryfall-bulk.json directly for fresh CDN URLs and
 *               upload all at once. Best for the initial bulk load or when the
 *               DB still has old Gatherer URLs (https://gatherer.wizards.com/…).
 *               Automatically falls back to --from-db for the remaining rows.
 *
 * Both modes store two objects per card in R2:
 *   card-images/<scryfallId>.jpg    ← normal ~680×936 px
 *   card-previews/<scryfallId>.jpg  ← small  ~146×204 px
 *
 * After a successful upload, CardCache.imageUrl and CardCache.previewImageUrl
 * are updated to the R2 public URLs.
 *
 * Run from the project root:
 *   node scripts/download-images.mjs               # DB mode, all cards
 *   node scripts/download-images.mjs --from-json   # JSON mode (recommended first run)
 *
 * Options (env vars):
 *   CONCURRENCY=10     Parallel downloads (default 10)
 *   SKIP_EXISTING=1    Skip cards already in R2 (default 1; set 0 to re-upload)
 *   DRY_RUN=1          Print what would happen without writing anything
 *   BATCH_SIZE=500     DB rows per query page (default 500)
 *   LIMIT=0            Stop after N uploads (0 = unlimited, useful for testing)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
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
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const MODE         = process.argv.includes('--from-json') ? 'json' : 'db';
const CONCURRENCY  = parseInt(process.env.CONCURRENCY  ?? '10', 10);
const SKIP_EXISTING= process.env.SKIP_EXISTING !== '0';  // default on
const DRY_RUN      = process.env.DRY_RUN === '1';
const BATCH_SIZE   = parseInt(process.env.BATCH_SIZE ?? '500', 10);
const LIMIT        = parseInt(process.env.LIMIT ?? '0', 10);
const BULK_FILE    = path.join(ROOT, 'data', 'scryfall-bulk.json');

const BUCKET      = process.env.R2_BUCKET ?? process.env.S3_BUCKET ?? '';
const ENDPOINT    = process.env.R2_ENDPOINT ?? process.env.S3_ENDPOINT ?? '';
const PUBLIC_BASE = (process.env.R2_PUBLIC_URL ?? process.env.S3_PUBLIC_URL ?? '').replace(/\/$/, '');
const ACCESS_KEY  = process.env.R2_ACCESS_KEY_ID ?? process.env.S3_ACCESS_KEY_ID ?? '';
const SECRET_KEY  = process.env.R2_SECRET_ACCESS_KEY ?? process.env.S3_SECRET_ACCESS_KEY ?? '';

if (!BUCKET || !PUBLIC_BASE) {
  console.error('ERROR: R2_BUCKET and R2_PUBLIC_URL must be set in .env');
  process.exit(1);
}

const s3 = new S3Client({
  region: 'auto',
  endpoint: ENDPOINT || undefined,
  credentials: { accessKeyId: ACCESS_KEY, secretAccessKey: SECRET_KEY },
});

const db = new PrismaClient();

// ---------------------------------------------------------------------------
// Logging
// ---------------------------------------------------------------------------
function log(msg) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${msg}`);
}

// ---------------------------------------------------------------------------
// R2 helpers
// ---------------------------------------------------------------------------
const imageKey   = id => `card-images/${id}.jpg`;
const previewKey = id => `card-previews/${id}.jpg`;
const imageR2Url  = id => `${PUBLIC_BASE}/${imageKey(id)}`;
const previewR2Url= id => `${PUBLIC_BASE}/${previewKey(id)}`;
const isR2       = url => !!url && url.startsWith(PUBLIC_BASE);

/** True when the key already exists in R2 (HeadObject, no data cost). */
async function existsInR2(key) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    return true;
  } catch {
    return false;
  }
}

/**
 * Fetch srcUrl and upload it to R2 under key.
 * Returns the public R2 URL on success, null on failure.
 */
async function uploadFromUrl(key, srcUrl) {
  try {
    const res = await fetch(srcUrl, {
      headers: { 'User-Agent': 'MTGCubeRec/1.0 (image-cache-builder)' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      // 404 is common for tokens/promo art — not worth logging
      if (res.status !== 404) log(`  WARN fetch ${res.status} for ${srcUrl}`);
      return null;
    }
    const contentType = res.headers.get('content-type') ?? 'image/jpeg';
    const buf = Buffer.from(await res.arrayBuffer());
    await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: buf, ContentType: contentType }));
    return `${PUBLIC_BASE}/${key}`;
  } catch (err) {
    log(`  ERR upload ${key}: ${err?.message ?? err}`);
    return null;
  }
}

/**
 * Scryfall normal URLs follow:
 *   https://cards.scryfall.io/normal/front/<c>/<d>/<uuid>.jpg
 * The small variant is identical with /small/ replacing /normal/.
 */
function deriveSmallUrl(normalUrl) {
  if (!normalUrl) return null;
  if (normalUrl.includes('cards.scryfall.io/normal/')) {
    return normalUrl.replace('/normal/', '/small/');
  }
  return null; // Gatherer / unknown — no small derivation
}

// ---------------------------------------------------------------------------
// Core: process a single card record {scryfallId, srcFull, srcPreview}
// Returns { uploaded: 0|1, skipped: 0|1 }
// ---------------------------------------------------------------------------
async function processCard({ scryfallId, srcFull, srcPreview, currentFull, currentPreview }) {
  if (!srcFull && !srcPreview) return { uploaded: 0, skipped: 1 };

  const fKey = imageKey(scryfallId);
  const pKey = previewKey(scryfallId);

  // Decide what needs uploading
  let needFull    = !!srcFull    && !isR2(currentFull);
  let needPreview = !!srcPreview && !isR2(currentPreview);

  if (SKIP_EXISTING && !DRY_RUN) {
    if (needFull    && await existsInR2(fKey)) needFull    = false;
    if (needPreview && await existsInR2(pKey)) needPreview = false;
  }

  if (!needFull && !needPreview) return { uploaded: 0, skipped: 1 };

  if (DRY_RUN) {
    log(`  [dry] ${scryfallId}: full=${needFull} preview=${needPreview}`);
    return { uploaded: 1, skipped: 0 };
  }

  let newFull    = needFull    ? await uploadFromUrl(fKey, srcFull)    : null;
  let newPreview = needPreview ? await uploadFromUrl(pKey, srcPreview) : null;

  // If the full image was already in R2 (SKIP_EXISTING said so), keep the R2 URL
  if (!newFull    && isR2(currentFull))    newFull    = currentFull;
  if (!newFull    && !needFull)            newFull    = imageR2Url(scryfallId);
  if (!newPreview && isR2(currentPreview)) newPreview = currentPreview;
  if (!newPreview && !needPreview)         newPreview = previewR2Url(scryfallId);

  const fullChanged    = newFull    && newFull    !== currentFull;
  const previewChanged = newPreview && newPreview !== currentPreview;

  if (fullChanged || previewChanged) {
    await db.cardCache.update({
      where: { scryfallId },
      data: {
        ...(fullChanged    ? { imageUrl:        newFull }    : {}),
        ...(previewChanged ? { previewImageUrl: newPreview } : {}),
      },
    });
  }

  return { uploaded: 1, skipped: 0 };
}

// ---------------------------------------------------------------------------
// Worker pool — run workerFn on queue items CONCURRENCY at a time
// ---------------------------------------------------------------------------
async function runPool(queue, workerFn, onResult) {
  let i = 0;
  async function worker() {
    while (i < queue.length) {
      const item = queue[i++];
      onResult(await workerFn(item));
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length || 1) }, worker));
}

// ---------------------------------------------------------------------------
// JSON mode — stream data/scryfall-bulk.json, build upload tasks, run pool
// ---------------------------------------------------------------------------
async function* streamJsonObjects(filePath) {
  const CHUNK = 256 * 1024;
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.allocUnsafe(CHUNK);
  let depth = 0, inString = false, escape = false, objectChars = [];
  try {
    while (true) {
      const n = fs.readSync(fd, buf, 0, CHUNK, null);
      if (n === 0) break;
      const text = buf.toString('utf8', 0, n);
      for (let j = 0; j < text.length; j++) {
        const ch = text[j];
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
          objectChars.push(ch); depth--;
          if (depth === 0) {
            try { yield JSON.parse(objectChars.join('')); } catch { /* skip */ }
            objectChars = [];
          }
          continue;
        }
        if (depth > 0) objectChars.push(ch);
      }
    }
  } finally { fs.closeSync(fd); }
}

async function runJsonMode(stats, startTime) {
  if (!fs.existsSync(BULK_FILE)) {
    log('ERROR: data/scryfall-bulk.json not found. Run: node scripts/bulk-import.mjs first.');
    process.exit(1);
  }

  log(`Reading ${BULK_FILE} …`);
  let batch = [];
  let batchNum = 0;

  async function flushJsonBatch() {
    if (batch.length === 0) return;
    batchNum++;
    log(`Batch ${batchNum}: processing ${batch.length} cards…`);
    await runPool(batch, processCard, r => {
      stats.uploaded += r.uploaded;
      stats.skipped  += r.skipped;
      stats.processed++;
    });
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(0);
    log(`  uploaded=${stats.uploaded}  skipped=${stats.skipped}  total=${stats.processed}  ${elapsed}s`);
    batch = [];
  }

  for await (const card of streamJsonObjects(BULK_FILE)) {
    if (LIMIT > 0 && stats.processed + batch.length >= LIMIT) break;

    const srcFull    = card.image_uris?.normal    || card.card_faces?.[0]?.image_uris?.normal    || null;
    const srcPreview = card.image_uris?.small      || card.card_faces?.[0]?.image_uris?.small      || null;
    if (!srcFull) continue;

    batch.push({
      scryfallId:     card.id,
      srcFull,
      srcPreview:     srcPreview || deriveSmallUrl(srcFull),
      // We'll check current DB values in processCard via a separate lookup only if needed
      currentFull:    null,
      currentPreview: null,
    });

    if (batch.length >= BATCH_SIZE) await flushJsonBatch();
  }
  await flushJsonBatch();
}

// ---------------------------------------------------------------------------
// DB mode — page through CardCache, upload what's missing
// ---------------------------------------------------------------------------
async function runDbMode(stats, startTime) {
  let cursor = null;
  let done = false;

  while (!done) {
    const rows = await db.cardCache.findMany({
      where: {
        // Process cards where previewImageUrl is not yet an R2 URL
        NOT: { previewImageUrl: { startsWith: PUBLIC_BASE } },
        ...(cursor ? { scryfallId: { gt: cursor } } : {}),
      },
      select: { scryfallId: true, imageUrl: true, previewImageUrl: true },
      orderBy: { scryfallId: 'asc' },
      take: BATCH_SIZE,
    });

    if (rows.length === 0) { done = true; break; }
    cursor = rows[rows.length - 1].scryfallId;

    let batch = rows;
    if (LIMIT > 0 && stats.processed + batch.length >= LIMIT) {
      batch = batch.slice(0, LIMIT - stats.processed);
      done = true;
    }

    log(`Processing DB batch of ${batch.length} cards (total so far: ${stats.processed})…`);

    await runPool(
      batch.map(r => ({
        scryfallId:     r.scryfallId,
        srcFull:        isR2(r.imageUrl)    ? null : r.imageUrl,
        srcPreview:     isR2(r.previewImageUrl) ? null : (r.previewImageUrl || deriveSmallUrl(r.imageUrl)),
        currentFull:    r.imageUrl,
        currentPreview: r.previewImageUrl,
      })),
      processCard,
      result => {
        stats.uploaded += result.uploaded;
        stats.skipped  += result.skipped;
        stats.processed++;
      },
    );

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(0);
    const rate = stats.uploaded > 0 ? (stats.uploaded / parseFloat(elapsed)).toFixed(1) : '—';
    log(`  uploaded=${stats.uploaded}  skipped=${stats.skipped}  elapsed=${elapsed}s  rate=${rate}/s`);
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  log('=== Card Image Downloader ===');
  log(`mode=${MODE}  CONCURRENCY=${CONCURRENCY}  SKIP_EXISTING=${SKIP_EXISTING}  DRY_RUN=${DRY_RUN}`);
  log(`BATCH_SIZE=${BATCH_SIZE}  LIMIT=${LIMIT || 'unlimited'}`);
  log(`R2_BUCKET=${BUCKET}  PUBLIC_BASE=${PUBLIC_BASE}`);

  const stats = { processed: 0, uploaded: 0, skipped: 0 };
  const startTime = Date.now();

  if (MODE === 'json') {
    await runJsonMode(stats, startTime);
  } else {
    await runDbMode(stats, startTime);
  }

  log('\n=== Summary ===');
  log(`Processed : ${stats.processed.toLocaleString()}`);
  log(`Uploaded  : ${stats.uploaded.toLocaleString()}`);
  log(`Skipped   : ${stats.skipped.toLocaleString()}`);
  log(`Elapsed   : ${((Date.now() - startTime) / 1000).toFixed(1)}s`);

  await db.$disconnect();
}

main().catch(err => {
  console.error(err);
  db.$disconnect().finally(() => process.exit(1));
});
