import assert from "node:assert/strict";
import test from "node:test";

import { assertContainsAll, readSource } from "./support/source.mjs";

test("middleware permits only authentication endpoints without a session", async () => {
  const source = await readSource("../middleware.ts");
  assertContainsAll(
    assert,
    source,
    [
      /PUBLIC_PATHS = \["\/auth\/signin", "\/forbidden", "\/api\/auth"\]/,
      /authClient\.getSession/,
      /hasConsoleCandidateAccess/,
      /Authentication required/,
      /status: session\.user \? 403 : 401/,
      /destination\.pathname = "\/forbidden"/,
      /destination\.pathname = "\/auth\/signin"/,
      /searchParams\.set\("returnTo"/,
      /_next\/static\|_next\/image\|favicon\.ico/,
    ],
    "middleware",
  );
});

test("server authorization refreshes identity and removes banned site grants", async () => {
  const source = await readSource("lib/auth.ts");
  assertContainsAll(
    assert,
    source,
    [
      /authClient\.getSession\(cookieHeader\(\)\)/,
      /db\.user\.findUnique/,
      /if \(!freshUser \|\| freshUser\.bannedAt\)/,
      /isSiteBanActive/,
      /hasAdminAccess/,
      /freshUser\.role !== "MODERATOR"/,
      /!activeGrants\.length/,
      /role: isGlobalAdmin \? "ADMIN" : "MODERATOR"/,
    ],
    "getAdminIdentity",
  );
});

test("authorization helpers distinguish administrators, moderators, and capabilities", async () => {
  const source = await readSource("lib/auth.ts");
  assertContainsAll(
    assert,
    source,
    [
      /requireAdmin[\s\S]*identity\.user\.role !== "ADMIN"[\s\S]*redirect\("\/forbidden"\)/,
      /requireConsoleAccess[\s\S]*if \(!identity\.user\) redirect\("\/forbidden"\)/,
      /requireMarketplaceCapability[\s\S]*canUseCapability\(moderationActor\(identity\), "TCGREC", capability\)/,
      /platformRole: identity\.role/,
    ],
    "authorization helpers",
  );
});

test("mutation trust and audit helpers retain request evidence", async () => {
  const source = await readSource("lib/auth.ts");
  assertContainsAll(
    assert,
    source,
    [
      /x-forwarded-host/,
      /x-forwarded-proto/,
      /isTrustedMutationOrigin/,
      /Untrusted mutation origin/,
      /x-forwarded-for/,
      /x-real-ip/,
      /tcgAdminAuditLog\.create/,
      /user-agent/,
      /slice\(0, 500\)/,
    ],
    "request security helpers",
  );
});

const routeContracts = {
  "app/api/auth/otp/send/route.ts": [
    /otpSendRequestSchema\.safeParse/,
    /firstValidationMessage/,
    /status: 400/,
    /authClient\.sendOtp/,
    /error instanceof AuthServiceError/,
    /: 503/,
  ],
  "app/api/auth/otp/verify/route.ts": [
    /otpVerifyRequestSchema\.safeParse/,
    /status: 400/,
    /authClient\.verifyOtp/,
    /request\.headers\.get\("cookie"\)/,
    /response\.headers\.append\("set-cookie"/,
    /: 503/,
  ],
  "app/api/auth/signout/route.ts": [
    /\/api\/auth\/signout/,
    /method: "POST"/,
    /next-auth\.session-token/,
    /__Secure-next-auth\.session-token/,
    /expires: new Date\(0\)/,
    /httpOnly: true/,
    /sameSite: "lax"/,
  ],
  "app/api/advertising/cards/route.ts": [
    /getAdminIdentity/,
    /status: 401/,
    /identity\.user\.role !== "ADMIN"/,
    /status: 403/,
    /query\.length < 2 \|\| query\.length > 100/,
    /includePrintings: true/,
    /pageSize: 12/,
    /flatMap/,
    /card\.previewImageUrl \?\? card\.imageUrl/,
  ],
};

for (const [file, patterns] of Object.entries(routeContracts)) {
  test(`${file} preserves its request and response contract`, async () => {
    const source = await readSource(file);
    assert.match(source, /export async function (?:GET|POST)\(/);
    assertContainsAll(assert, source, patterns, file);
  });
}
