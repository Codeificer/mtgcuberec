#!/usr/bin/env node
/**
 * scripts/backfill-cube-key-cards.mjs
 *
 * One-time backfill: for every cube that has no manually-selected key cards
 * (isKeyCard = true), auto-select the highest-CMC cards (up to 5) as key
 * cards so the cube card thumbnail has something to display.
 *
 * coverImage is a separately-managed field (user-uploaded cover art) and is
 * NOT touched by this script.
 *
 * Cubes that already have ≥1 isKeyCard card are skipped — those represent
 * deliberate user choices.
 *
 * Run from the project root:
 *   node scripts/backfill-cube-key-cards.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

// ── Bootstrap: load .env ─────────────────────────────────────────────────────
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
const KEY_CARD_LIMIT = 5; // max cards to mark as key cards per cube

function log(msg) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${msg}`);
}

async function main() {
  log('=== Cube Key Card Backfill ===');

  // ── Step 1: find all cubes ────────────────────────────────────────────────
  log('Fetching all cubes…');
  const allCubes = await db.cube.findMany({
    select: { id: true, name: true },
  });

  log(`Found ${allCubes.length} cubes total.`);

  if (allCubes.length === 0) {
    log('Nothing to do.');
    await db.$disconnect();
    return;
  }

  let skipped = 0;
  let backfilled = 0;
  let noCards = 0;

  for (const cube of allCubes) {
    // ── Step 2: skip cubes where user already chose their key cards ────────
    const existingKeyCard = await db.cubeCard.findFirst({
      where: { cubeId: cube.id, isKeyCard: true },
      select: { id: true },
    });

    if (existingKeyCard) {
      skipped++;
      continue;
    }

    // ── Step 3: fetch the highest-CMC cards that have an imageUrl ─────────
    const topCards = await db.cubeCard.findMany({
      where: { cubeId: cube.id, imageUrl: { not: null } },
      orderBy: [{ cmc: 'desc' }, { name: 'asc' }],
      take: KEY_CARD_LIMIT,
      select: { id: true, name: true, cmc: true },
    });

    if (topCards.length === 0) {
      noCards++;
      log(`  [SKIP] "${cube.name}" (${cube.id}) — no cards with images found`);
      continue;
    }

    // ── Step 4: mark key cards only (coverImage is not touched) ───────────
    await db.cubeCard.updateMany({
      where: { cubeId: cube.id, id: { in: topCards.map(c => c.id) } },
      data: { isKeyCard: true },
    });

    backfilled++;
    log(
      `  [OK] "${cube.name}" (${cube.id}) — set ${topCards.length} key card(s), ` +
        `top card: ${topCards[0].name} (CMC ${topCards[0].cmc})`
    );
  }

  log('');
  log('=== Backfill complete ===');
  log(`  Backfilled : ${backfilled}`);
  log(`  Skipped    : ${skipped} (already had key cards set by user)`);
  log(`  No images  : ${noCards} (no cards with imageUrl found)`);

  await db.$disconnect();
}

main().catch(err => {
  console.error(err);
  db.$disconnect().finally(() => process.exit(1));
});
