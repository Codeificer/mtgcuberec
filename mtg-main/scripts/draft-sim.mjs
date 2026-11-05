#!/usr/bin/env node
/**
 * scripts/draft-sim.mjs
 *
 * Multi-player draft simulator using Playwright.
 *
 * Spins up N browser contexts (one per seat), each authenticated as a
 * different seeded user.  The first user creates a draft, generates an
 * invite link, and shares the token so that every other user can join.
 * All windows then draft simultaneously: each polls the draft state and
 * auto-picks cards as soon as their pack arrives.
 *
 * Packs queue up naturally behind slow seats — the server enforces
 * `currentSeat` assignment so no pack advances past a player who hasn't
 * acted yet.
 *
 * Usage:
 *   node scripts/draft-sim.mjs [--players 4] [--headless] [--base-url http://localhost:3001]
 *
 *   --players   Number of human seats (2–8, default: 4).
 *               Any remaining seats (totalPlayers=8) are filled with AI.
 *   --headless  Run browsers without a visible window (default: shows windows).
 *   --base-url  Next.js app URL (default: http://localhost:3001).
 *   --rounds    Draft rounds (default: 3).
 *   --cards     Cards per pack (default: 15).
 *   --think-ms  Simulated "thinking" delay per pick in ms (default: 800).
 *               Set to 0 for maximum speed.
 *
 * Prerequisites:
 *   1. The app must be running (npm run dev in core-rec/).
 *   2. The DB must be seeded (npm run db:seed or npm run db:seed:users).
 *   3. At least one cube must exist that is big enough for the draft.
 *   4. NEXTAUTH_SECRET must be in core-rec/.env (used to mint JWT cookies).
 *   5. Playwright browsers must be installed:
 *        npx playwright install chromium
 *
 * How authentication works:
 *   NextAuth v4 uses JWE (EncryptJWT / A256GCM) derived via HKDF from
 *   NEXTAUTH_SECRET.  We call next-auth's own `encode` function to mint
 *   a cookie that the server will accept without modification.
 */

import { chromium } from '@playwright/test';
import { encode } from 'next-auth/jwt';
import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

// Load .env so we can read NEXTAUTH_SECRET and DATABASE_URL without
// requiring the caller to export them manually.
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

// ---------------------------------------------------------------------------
// CLI args
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const flag = (name, def) => {
  const i = args.indexOf(name);
  if (i === -1) return def;
  return args[i + 1];
};
const boolFlag = (name) => args.includes(name);

const HUMAN_PLAYERS = Math.min(8, Math.max(2, parseInt(flag('--players', '4'), 10)));
const TOTAL_PLAYERS = 8; // fixed — remaining seats become AI
const ROUND_COUNT = parseInt(flag('--rounds', '3'), 10);
const CARDS_PER_PACK = parseInt(flag('--cards', '15'), 10);
const HEADLESS = boolFlag('--headless');
const BASE_URL = flag('--base-url', 'http://localhost:3001').replace(/\/$/, '');
const THINK_MS = parseInt(flag('--think-ms', '800'), 10);

console.log(`\n🃏  Draft Simulator`);
console.log(`   Human players : ${HUMAN_PLAYERS}`);
console.log(`   Total seats   : ${TOTAL_PLAYERS} (${TOTAL_PLAYERS - HUMAN_PLAYERS} AI)`);
console.log(`   Rounds        : ${ROUND_COUNT}`);
console.log(`   Cards/pack    : ${CARDS_PER_PACK}`);
console.log(`   Think delay   : ${THINK_MS}ms`);
console.log(`   Headless      : ${HEADLESS}`);
console.log(`   App URL       : ${BASE_URL}\n`);

// ---------------------------------------------------------------------------
// DB + users
// ---------------------------------------------------------------------------

const db = new PrismaClient();

/**
 * Load the first N seed users from the database.  The seeded users all have
 * known email addresses (from seed-users.mjs).  We only need their IDs and
 * names to mint JWTs.
 */
async function loadTestUsers(count) {
  const LOCAL_EMAILS = [
    'jace.beleren@cuberec.local',
    'chandra.nalaar@cuberec.local',
    'liliana.vess@cuberec.local',
    'nissa.revane@cuberec.local',
    'gideon.jura@cuberec.local',
    'teferi.akosa@cuberec.local',
    'urza.planeswalker@cuberec.local',
    'karn.silver@cuberec.local',
  ];

  const emails = LOCAL_EMAILS.slice(0, count);
  const users = await db.user.findMany({
    where: { email: { in: emails } },
    select: { id: true, email: true, name: true, role: true },
  });

  if (users.length < count) {
    console.error(
      `\n❌  Only found ${users.length}/${count} test users.  Run:\n` +
        `   cd core-rec && npm run db:seed:users\n`
    );
    process.exit(1);
  }

  // Return in the same order as LOCAL_EMAILS so seat assignment is predictable
  return emails.map((email) => users.find((u) => u.email === email));
}

/**
 * Find the first cube that has enough cards for this draft config.
 */
async function findDraftableCube() {
  const required = CARDS_PER_PACK * TOTAL_PLAYERS * ROUND_COUNT;
  const cubes = await db.cube.findMany({
    where: { visibility: { not: 'PRIVATE' } },
    select: { id: true, name: true, _count: { select: { cards: true } } },
    orderBy: { createdAt: 'asc' },
  });

  const suitable = cubes.find((c) => c._count.cards >= required);
  if (!suitable) {
    console.error(
      `\n❌  No cube with ≥${required} cards found.  Run:\n` + `   cd core-rec && npm run db:seed\n`
    );
    process.exit(1);
  }

  console.log(
    `   Using cube     : "${suitable.name}" (${suitable._count.cards} cards, needs ${required})\n`
  );
  return suitable;
}

// ---------------------------------------------------------------------------
// JWT cookie minting
// ---------------------------------------------------------------------------

/**
 * Mint a NextAuth v4 JWE cookie for a user.
 *
 * NextAuth v4 (JWT strategy) encrypts its tokens with EncryptJWT / A256GCM,
 * using a key derived from NEXTAUTH_SECRET via HKDF.  We call next-auth's
 * own `encode` function so the token is byte-for-byte identical to what the
 * server produces and accepts.
 */
async function mintNextAuthCookie(user) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    console.error('\n❌  NEXTAUTH_SECRET is not set.  Add it to core-rec/.env\n');
    process.exit(1);
  }

  const token = await encode({
    secret,
    token: {
      sub: user.id,
      id: user.id,
      role: user.role ?? 'USER',
      name: user.name,
      email: user.email,
    },
    maxAge: 30 * 24 * 60 * 60, // 30 days
  });

  // NextAuth uses `next-auth.session-token` in dev (HTTP) and
  // `__Secure-next-auth.session-token` in prod (HTTPS).
  const cookieName = BASE_URL.startsWith('https://')
    ? '__Secure-next-auth.session-token'
    : 'next-auth.session-token';

  return { name: cookieName, value: token };
}

// ---------------------------------------------------------------------------
// tRPC caller (raw fetch — avoids needing the full Next.js stack)
// ---------------------------------------------------------------------------

/**
 * Call a tRPC mutation/query via the HTTP endpoint.
 * Each call is authenticated via the provided JWT cookie.
 */
async function trpcCall(path, input, { cookieName, cookieValue, method = 'query' }) {
  const url =
    method === 'query'
      ? `${BASE_URL}/api/trpc/${path}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`
      : `${BASE_URL}/api/trpc/${path}`;

  const opts = {
    method: method === 'query' ? 'GET' : 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: `${cookieName}=${cookieValue}`,
    },
  };

  if (method !== 'query') {
    opts.body = JSON.stringify({ json: input });
  }

  const res = await fetch(url, opts);
  const body = await res.json();

  if (body.error) {
    const msg = body.error?.json?.message ?? JSON.stringify(body.error);
    throw new Error(`[tRPC ${path}] ${msg}`);
  }

  return body.result?.data?.json ?? body.result?.data;
}

// ---------------------------------------------------------------------------
// Per-player pick loop
// ---------------------------------------------------------------------------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Generate a stable action ID for idempotency.
 * The server deduplicates by actionId so re-submissions are safe.
 */
function makeActionId(participantId, packId, packVersion) {
  return `sim-${participantId}-${packId}-v${packVersion}`;
}

/**
 * Pick the first available card in a pack (simplest strategy).
 * Returns { pickedCardIds, burnedCardIds }.
 */
function pickFirst(pack, cardsSelectedPerTurn, cardsBurnedPerTurn) {
  const available = pack.cards.filter((c) => c.status === 'IN_PACK');
  const remaining = available.length;

  // Replicate calcTurnRequirements from engine.ts
  let requiredSelections = cardsSelectedPerTurn;
  let requiredBurns = cardsBurnedPerTurn;
  if (remaining <= 0) return { pickedCardIds: [], burnedCardIds: [] };
  if (remaining < requiredSelections + requiredBurns) {
    requiredSelections = Math.min(requiredSelections, remaining);
    requiredBurns = Math.max(0, remaining - requiredSelections);
  }

  const pickedCardIds = available.slice(0, requiredSelections).map((c) => c.id);
  const pickedSet = new Set(pickedCardIds);
  const burnedCardIds = available
    .filter((c) => !pickedSet.has(c.id))
    .slice(0, requiredBurns)
    .map((c) => c.id);

  return { pickedCardIds, burnedCardIds };
}

/**
 * One player's entire draft lifecycle.
 *
 * Polls the draft state every ~1.5 s and submits a pick whenever a pack is
 * sitting at this player's seat.  Returns when the session completes.
 */
async function runPlayer({ user, cookie, sessionId, participantId, isCreator, label }) {
  const cookieName = cookie.name;
  const cookieValue = cookie.value;

  let done = false;
  let totalPicks = 0;
  let lastRound = -1;

  console.log(`  [${label}] Starting draft loop (participantId=${participantId})`);

  while (!done) {
    await sleep(1500 + Math.random() * 500); // stagger polls slightly

    let state;
    try {
      state = await trpcCall('drafts.getState', { id: sessionId }, { cookieName, cookieValue });
    } catch (err) {
      console.warn(`  [${label}] getState error: ${err.message}`);
      continue;
    }

    if (!state) continue;

    if (state.status === 'COMPLETED') {
      console.log(`  [${label}] ✅ Draft complete. Total picks: ${totalPicks}`);
      done = true;
      break;
    }

    if (state.status === 'PAUSED') {
      console.log(`  [${label}] ⏸ Draft paused, waiting…`);
      continue;
    }

    if (state.status !== 'IN_PROGRESS') {
      console.warn(`  [${label}] Unexpected status: ${state.status}`);
      continue;
    }

    const currentRound = state.currentRound ?? 0;
    if (currentRound !== lastRound) {
      console.log(`  [${label}] 📦 Round ${currentRound + 1} of ${ROUND_COUNT}`);
      lastRound = currentRound;
    }

    // Find the participant record for this seat in the current state
    const myParticipant = (state.participants ?? []).find((p) => p.id === participantId);
    if (!myParticipant) continue;

    // Look for a pack currently assigned to this seat
    const myPack = (state.packs ?? []).find(
      (p) =>
        p.status === 'ACTIVE' &&
        p.roundNumber === currentRound &&
        p.currentSeat === myParticipant.seatPosition
    );

    if (!myPack) {
      // No pack at our seat — either we're waiting for a pack to arrive or we've
      // finished all picks this round.  Log a dot to show we're alive.
      process.stdout.write('.');
      continue;
    }

    const available = (myPack.cards ?? []).filter((c) => c.status === 'IN_PACK');
    if (available.length === 0) {
      // Pack exists but is empty — shouldn't happen; server should have
      // advanced it.  Skip this tick.
      continue;
    }

    // Simulate "thinking" time
    if (THINK_MS > 0) await sleep(THINK_MS + Math.random() * 300);

    const { pickedCardIds, burnedCardIds } = pickFirst(
      myPack,
      state.cardsSelectedPerTurn ?? 1,
      state.cardsBurnedPerTurn ?? 0
    );

    if (pickedCardIds.length === 0) continue;

    const actionId = makeActionId(participantId, myPack.id, myPack.version);

    try {
      await trpcCall(
        'drafts.submitTurnAction',
        {
          sessionId,
          packId: myPack.id,
          participantId,
          packVersion: myPack.version,
          actionId,
          pickedCardIds,
          burnedCardIds,
        },
        { cookieName, cookieValue, method: 'mutation' }
      );
      totalPicks++;
      console.log(
        `  [${label}] 🎴 Pick ${totalPicks}: ${available.find((c) => c.id === pickedCardIds[0])?.name ?? pickedCardIds[0]}` +
          (burnedCardIds.length > 0 ? ` (burned ${burnedCardIds.length})` : '')
      );
    } catch (err) {
      // CONFLICT (stale pack) is safe to retry next tick
      if (err.message.includes('Stale pack') || err.message.includes('already_applied')) {
        continue;
      }
      // Log other errors but keep running
      console.warn(`  [${label}] submitTurnAction error: ${err.message}`);
    }
  }
}

// ---------------------------------------------------------------------------
// Orchestrator
// ---------------------------------------------------------------------------

async function main() {
  // ── 1. Load test users and cube ─────────────────────────────────────────
  const users = await loadTestUsers(HUMAN_PLAYERS);
  const cube = await findDraftableCube();

  // ── 2. Mint JWT cookies for each user ───────────────────────────────────
  const cookies = await Promise.all(users.map((u) => mintNextAuthCookie(u)));

  // ── 3. Create the draft (Player 1 as creator) ───────────────────────────
  const creator = users[0];
  const creatorCookie = cookies[0];

  console.log(`🚀  Player 1 (${creator.name}) is creating the draft…`);
  let sessionData;
  try {
    sessionData = await trpcCall(
      'drafts.create',
      {
        cubeId: cube.id,
        totalPlayers: TOTAL_PLAYERS,
        humanPlayerCount: HUMAN_PLAYERS,
        cardsPerPack: CARDS_PER_PACK,
        roundCount: ROUND_COUNT,
        cardsSelectedPerTurn: 1,
        cardsBurnedPerTurn: 0,
        passingDirection: 'alternating',
      },
      { cookieName: creatorCookie.name, cookieValue: creatorCookie.value, method: 'mutation' }
    );
  } catch (err) {
    console.error(`\n❌  Failed to create draft: ${err.message}\n`);
    await db.$disconnect();
    process.exit(1);
  }

  const sessionId = sessionData.id;
  console.log(`   Draft created  : ${BASE_URL}/drafts/${sessionId}`);

  // ── 4. Generate invite token ─────────────────────────────────────────────
  let inviteToken;
  try {
    const tokenData = await trpcCall(
      'drafts.generateInviteToken',
      { sessionId },
      { cookieName: creatorCookie.name, cookieValue: creatorCookie.value, method: 'mutation' }
    );
    inviteToken = tokenData.inviteToken;
    console.log(`   Invite link    : ${BASE_URL}/drafts/join/${inviteToken}\n`);
  } catch (err) {
    console.error(`\n❌  Failed to generate invite token: ${err.message}\n`);
    await db.$disconnect();
    process.exit(1);
  }

  // ── 5. Other players join via the invite link ────────────────────────────
  // Join sequentially to avoid race conditions on seat assignment
  const participantIds = new Array(HUMAN_PLAYERS).fill(null);

  // Creator is already seat 0 — find their participantId
  const initialState = await trpcCall(
    'drafts.getState',
    { id: sessionId },
    { cookieName: creatorCookie.name, cookieValue: creatorCookie.value }
  );
  const creatorParticipant = (initialState.participants ?? []).find(
    (p) => !p.isAI && p.userId === creator.id
  );
  if (!creatorParticipant) {
    console.error('\n❌  Could not find creator participant in draft state.\n');
    await db.$disconnect();
    process.exit(1);
  }
  participantIds[0] = creatorParticipant.id;
  console.log(`  [Player 1] Seat 0 claimed (${creator.name})`);

  for (let i = 1; i < HUMAN_PLAYERS; i++) {
    const u = users[i];
    const c = cookies[i];
    try {
      const joinData = await trpcCall(
        'drafts.joinViaInvite',
        { inviteToken },
        { cookieName: c.name, cookieValue: c.value, method: 'mutation' }
      );
      participantIds[i] = joinData.participantId;
      console.log(`  [Player ${i + 1}] Seat ${i} claimed (${u.name})`);
    } catch (err) {
      console.error(`\n❌  Player ${i + 1} (${u.name}) failed to join: ${err.message}\n`);
      await db.$disconnect();
      process.exit(1);
    }
  }

  console.log(`\n🏁  All ${HUMAN_PLAYERS} human seats filled.  Starting parallel draft…\n`);

  // ── 6. Launch browser windows (optional — visual monitoring) ───────────
  let browser;
  const pages = [];

  try {
    browser = await chromium.launch({
      headless: HEADLESS,
      slowMo: HEADLESS ? 0 : 50,
    });

    for (let i = 0; i < HUMAN_PLAYERS; i++) {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 900 },
      });
      await ctx.addCookies([
        {
          ...cookies[i],
          domain: new URL(BASE_URL).hostname,
          path: '/',
          httpOnly: true,
          sameSite: 'Lax',
        },
      ]);
      const page = await ctx.newPage();
      pages.push({ page, ctx });

      // Navigate each window to the draft page for live visual monitoring.
      // The browser windows show the real draft UI updating in real time.
      await page.goto(`${BASE_URL}/drafts/${sessionId}`, {
        waitUntil: 'domcontentloaded',
        timeout: 15000,
      });
      console.log(`  [Player ${i + 1}] Browser window opened at ${BASE_URL}/drafts/${sessionId}`);
    }
  } catch (err) {
    console.warn(`  ⚠️  Browser windows could not be opened: ${err.message}`);
    console.warn(`     The draft will still run headlessly via direct API calls.\n`);
  }

  // ── 7. Run all player loops in parallel ──────────────────────────────────
  const playerPromises = users.map((user, i) =>
    runPlayer({
      user,
      cookie: cookies[i],
      sessionId,
      participantId: participantIds[i],
      isCreator: i === 0,
      label: `Player ${i + 1} (${user.name.split(' ')[0]})`,
    })
  );

  // Also keep browser pages polling (they auto-refetch on their own since the
  // UI uses a 3-second polling interval).  The API calls above are authoritative.

  await Promise.all(playerPromises);

  // ── 8. Wrap up ──────────────────────────────────────────────────────────
  console.log(`\n🎉  All players have finished drafting!`);
  console.log(`   Results page: ${BASE_URL}/drafts/${sessionId}/results\n`);

  if (browser) {
    // Pause briefly so the user can inspect the final state
    if (!HEADLESS) {
      console.log('   Browser windows open. Press Ctrl+C to exit or wait 30 s…');
      await sleep(30_000);
    }
    await browser.close();
  }

  await db.$disconnect();
}

main().catch(async (err) => {
  console.error('\n❌  Simulator error:', err);
  await db.$disconnect();
  process.exit(1);
});
