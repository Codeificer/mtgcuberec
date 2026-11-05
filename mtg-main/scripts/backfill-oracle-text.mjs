#!/usr/bin/env node
/**
 * scripts/backfill-oracle-text.mjs
 *
 * Copies oracleText from CardCache into the three card tables that now have
 * the column:  CubeCard, MaybeboardCard, DraftPackCard
 *
 * Uses the canonical CardCache as the source of truth (populated by
 * bulk-import.mjs from Scryfall's oracle_text field).
 *
 * Run from the project root:
 *   node scripts/backfill-oracle-text.mjs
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
}

const db = new PrismaClient();
const BATCH_SIZE = 500;

function log(msg) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${msg}`);
}

// ---------------------------------------------------------------------------
// Generic backfill: for every row in `table` with a null oracleText, look up
// the scryfallId in CardCache and update if we have text.
// ---------------------------------------------------------------------------
async function backfillTable(tableName, findMany, updateMany) {
  log(`${tableName}: fetching rows with null oracleText…`);

  // Collect all distinct scryfallIds that need backfilling
  const rows = await findMany();
  if (rows.length === 0) {
    log(`${tableName}: nothing to backfill`);
    return;
  }

  const ids = [...new Set(rows.map(r => r.scryfallId))];
  log(`${tableName}: ${rows.length} rows across ${ids.length} distinct scryfallIds`);

  // Fetch oracleText from CardCache for all those IDs
  const cacheRows = await db.cardCache.findMany({
    where: { scryfallId: { in: ids }, oracleText: { not: null } },
    select: { scryfallId: true, oracleText: true },
  });

  const textMap = new Map(cacheRows.map(r => [r.scryfallId, r.oracleText]));
  log(`${tableName}: found oracleText for ${textMap.size} / ${ids.length} scryfallIds in CardCache`);

  if (textMap.size === 0) {
    log(`${tableName}: no matching CardCache entries — skipping`);
    return;
  }

  // Batch-update
  let updated = 0;
  const scryfallIdsWithText = [...textMap.keys()];

  for (let i = 0; i < scryfallIdsWithText.length; i += BATCH_SIZE) {
    const batch = scryfallIdsWithText.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(sid =>
        updateMany(sid, textMap.get(sid))
      )
    );
    updated += batch.length;
    log(`  …${updated} / ${scryfallIdsWithText.length} scryfallIds updated`);
  }

  log(`${tableName}: done — ${updated} scryfallIds backfilled`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  log('=== Oracle Text Backfill ===');

  // CubeCard
  await backfillTable(
    'CubeCard',
    () => db.cubeCard.findMany({
      where: { oracleText: null },
      select: { scryfallId: true },
    }),
    (sid, text) => db.cubeCard.updateMany({
      where: { scryfallId: sid, oracleText: null },
      data: { oracleText: text },
    }),
  );

  // MaybeboardCard
  await backfillTable(
    'MaybeboardCard',
    () => db.maybeboardCard.findMany({
      where: { oracleText: null },
      select: { scryfallId: true },
    }),
    (sid, text) => db.maybeboardCard.updateMany({
      where: { scryfallId: sid, oracleText: null },
      data: { oracleText: text },
    }),
  );

  // DraftPackCard
  await backfillTable(
    'DraftPackCard',
    () => db.draftPackCard.findMany({
      where: { oracleText: null },
      select: { scryfallId: true },
    }),
    (sid, text) => db.draftPackCard.updateMany({
      where: { scryfallId: sid, oracleText: null },
      data: { oracleText: text },
    }),
  );

  log('\n=== Backfill complete ===');
  await db.$disconnect();
}

main().catch(err => {
  console.error(err);
  db.$disconnect().finally(() => process.exit(1));
});
