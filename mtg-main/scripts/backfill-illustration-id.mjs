#!/usr/bin/env node
/**
 * scripts/backfill-illustration-id.mjs
 *
 * One-time backfill: reads illustration_id from the local all_cards bulk file
 * and writes it into CardCache.illustrationId for every matching scryfallId.
 *
 * Run from project root:
 *   node scripts/backfill-illustration-id.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

// Load .env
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

const DATA_DIR = path.join(ROOT, 'data');
const BULK_FILE = path.join(DATA_DIR, 'scryfall-all_cards.json');
const BATCH_SIZE = 500;

const db = new PrismaClient();

function log(msg) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${msg}`);
}

// Stream-parse JSON array from file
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

async function main() {
  if (!fs.existsSync(BULK_FILE)) {
    console.error(`Bulk file not found: ${BULK_FILE}`);
    process.exit(1);
  }

  log(`Reading ${BULK_FILE} …`);

  // Collect scryfallId → illustrationId pairs
  /** @type {Map<string, string>} */
  const pairs = new Map();
  let read = 0;

  for await (const card of streamJsonObjects(BULK_FILE)) {
    if (card.id && card.illustration_id) {
      pairs.set(card.id, card.illustration_id);
    }
    read++;
    if (read % 100000 === 0) log(`  …read ${read.toLocaleString()} cards`);
  }
  log(`Done reading. ${pairs.size.toLocaleString()} cards have illustration_id out of ${read.toLocaleString()} total.`);

  // Batch-update CardCache
  log('Updating CardCache…');
  const entries = [...pairs.entries()];
  let updated = 0;

  for (let i = 0; i < entries.length; i += BATCH_SIZE) {
    const batch = entries.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(([scryfallId, illustrationId]) =>
        db.cardCache.updateMany({
          where: { scryfallId },
          data: { illustrationId },
        })
      )
    );
    updated += batch.length;
    if (updated % 50000 === 0 || updated === entries.length) {
      log(`  …${updated.toLocaleString()} / ${entries.length.toLocaleString()}`);
    }
  }

  log(`Backfill complete — ${updated.toLocaleString()} rows updated.`);
  await db.$disconnect();
}

main().catch(err => {
  console.error(err);
  db.$disconnect().finally(() => process.exit(1));
});
