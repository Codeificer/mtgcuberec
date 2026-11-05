import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("stores site bans and per-site moderation grants in the shared account database", () => {
  const schema = readFileSync(
    new URL("../../../mtg-main/prisma/schema.prisma", import.meta.url),
    "utf8",
  );
  assert.match(schema, /enum ModerationSite[\s\S]*MTGCUBEREC[\s\S]*TCGREC/);
  assert.match(
    schema,
    /enum ModerationLevel[\s\S]*VIEWER[\s\S]*CONTENT_MODERATOR[\s\S]*USER_MODERATOR[\s\S]*SITE_ADMIN/,
  );
  assert.match(schema, /model UserSiteBan/);
  assert.match(schema, /model UserFeatureBan/);
  assert.match(schema, /model SiteModerationGrant/);
  assert.match(schema, /@@unique\(\[userId, site\]\)/);
});

test("searches privacy-preserving account risk signals for administrators", () => {
  const schema = readFileSync(
    new URL("../../../mtg-main/prisma/schema.prisma", import.meta.url),
    "utf8",
  );
  const risk = readFileSync(
    new URL("../../../tcg-main/lib/account-risk.ts", import.meta.url),
    "utf8",
  );
  const users = readFileSync(
    new URL("../src/app/(protected)/users/page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(schema, /model AccountRiskSignal/);
  assert.match(schema, /valueHash/);
  assert.match(schema, /protectedValue/);
  assert.match(risk, /hashRiskSignal/);
  assert.match(risk, /protectRiskSignalValue/);
  assert.match(users, /Sign-in IP address/);
  assert.match(users, /riskSignals:\s*\{\s*some:/);
  assert.match(users, /hashRiskSignal\("IP_ADDRESS"/);
  assert.match(users, /actor\.role === "ADMIN"/);
});

test("enforces the corresponding site ban at both public application boundaries", () => {
  const mtgAuth = readFileSync(
    new URL("../../../mtg-main/server/auth.ts", import.meta.url),
    "utf8",
  );
  const mtgTrpc = readFileSync(
    new URL("../../../mtg-main/server/trpc.ts", import.meta.url),
    "utf8",
  );
  const tcgSession = readFileSync(
    new URL("../../../tcg-main/app/api/auth/session/route.ts", import.meta.url),
    "utf8",
  );
  const tcgVerify = readFileSync(
    new URL(
      "../../../tcg-main/app/api/auth/otp/verify/route.ts",
      import.meta.url,
    ),
    "utf8",
  );
  const tcgAccess = readFileSync(
    new URL("../../../tcg-main/lib/site-access.ts", import.meta.url),
    "utf8",
  );
  assert.match(mtgAuth, /MTGCUBEREC/);
  assert.match(mtgAuth, /isSiteBanActive/);
  assert.match(mtgTrpc, /MTGCUBEREC/);
  assert.match(tcgSession, /isTcgRecAccessBlocked/);
  assert.match(tcgVerify, /isTcgRecAccessBlocked/);
  assert.match(tcgAccess, /TCGREC/);
  assert.match(tcgAccess, /isSiteBanActive/);
});

test("keeps shared identity site-neutral while MTGCubeRec denies its own banned sessions", () => {
  const auth = readFileSync(
    new URL("../../../mtg-main/server/auth.ts", import.meta.url),
    "utf8",
  );
  const sharedSession = readFileSync(
    new URL(
      "../../../mtg-main/app/api/auth/shared-session/route.ts",
      import.meta.url,
    ),
    "utf8",
  );
  const accountClient = readFileSync(
    new URL(
      "../../../packages/mtg-auth/src/account-client.ts",
      import.meta.url,
    ),
    "utf8",
  );

  assert.match(accountClient, /\/api\/auth\/shared-session/);
  assert.match(sharedSession, /getToken/);
  assert.match(sharedSession, /bannedAt/);
  assert.doesNotMatch(sharedSession, /MTGCUBEREC/);
  assert.match(auth, /accessRevoked/);
  assert.match(auth, /if \(token\.accessRevoked\)/);
});

test("checks the shared hierarchy before site bans or grant changes", () => {
  const actions = readFileSync(
    new URL("../src/app/actions.ts", import.meta.url),
    "utf8",
  );
  const details = readFileSync(
    new URL("../src/app/(protected)/users/[id]/page.tsx", import.meta.url),
    "utf8",
  );
  assert.match(actions, /canActOnUser/);
  assert.match(actions, /canAssignModerationLevel/);
  assert.match(actions, /recordAudit/);
  assert.match(details, /Site access/);
  assert.match(details, /Moderation grants/);
});

test("limits moderator visibility to assigned sites", () => {
  const users = readFileSync(
    new URL("../src/app/(protected)/users/page.tsx", import.meta.url),
    "utf8",
  );
  const details = readFileSync(
    new URL("../src/app/(protected)/users/[id]/page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(users, /visibleSites/);
  assert.match(users, /site:\s*\{\s*in:\s*visibleSites/);
  assert.match(details, /visibleSites/);
  assert.match(details, /visibleSites\.map/);
});
