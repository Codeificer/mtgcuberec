import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  REFERRAL_COOKIE,
  createReferralCode,
  createReferralToken,
  hashReferralToken,
  isEligibleReferralConversion,
  normalizeReferralCode,
  parseReferralCookie,
  referralCookieValue,
} from "../lib/referrals.mjs";

const captureRoute = readFileSync(
  new URL("../app/api/referrals/capture/route.ts", import.meta.url),
  "utf8",
);
const dashboardRoute = readFileSync(
  new URL("../app/api/referrals/route.ts", import.meta.url),
  "utf8",
);
const verifyRoute = readFileSync(
  new URL("../app/api/auth/otp/verify/route.ts", import.meta.url),
  "utf8",
);
const dashboard = readFileSync(
  new URL("../components/referral-dashboard.tsx", import.meta.url),
  "utf8",
);
const landing = readFileSync(
  new URL("../components/referral-landing.tsx", import.meta.url),
  "utf8",
);
const schema = readFileSync(
  new URL("../../mtg-main/prisma/schema.prisma", import.meta.url),
  "utf8",
);

test("creates URL-safe personal codes and opaque referral cookies", () => {
  const code = createReferralCode();
  const token = createReferralToken();
  const value = referralCookieValue(code, token);

  assert.match(code, /^[a-z2-9]{10}$/);
  assert.equal(normalizeReferralCode(code.toUpperCase()), code);
  assert.equal(normalizeReferralCode("not a code"), null);
  assert.equal(REFERRAL_COOKIE, "tcgrec_referral");
  assert.ok(value);
  assert.deepEqual(parseReferralCookie(value), { code, token });
  assert.equal(hashReferralToken(token)?.length, 64);
  assert.equal(parseReferralCookie("v1.invalid.token"), null);
});

test("attributes only a new account created inside the 30-day window", () => {
  const visit = new Date("2026-10-01T12:00:00.000Z");
  assert.equal(
    isEligibleReferralConversion({
      firstVisitedAt: visit,
      userCreatedAt: new Date("2026-10-01T12:05:00.000Z"),
      now: new Date("2026-10-20T12:00:00.000Z"),
    }),
    true,
  );
  assert.equal(
    isEligibleReferralConversion({
      firstVisitedAt: visit,
      userCreatedAt: new Date("2026-09-01T12:00:00.000Z"),
      now: new Date("2026-10-01T12:05:00.000Z"),
    }),
    false,
  );
  assert.equal(
    isEligibleReferralConversion({
      firstVisitedAt: visit,
      userCreatedAt: new Date("2026-10-01T12:05:00.000Z"),
      now: new Date("2026-11-01T12:00:01.000Z"),
    }),
    false,
  );
});

test("ships a same-origin acquisition loop and private referral dashboard", () => {
  assert.match(captureRoute, /rejectCrossOrigin\(request\)/);
  assert.match(captureRoute, /referralProgramId_tokenHash/);
  assert.match(captureRoute, /session\.user\?\.id === program\.userId/);
  assert.match(dashboardRoute, /isTcgRecAccessBlocked/);
  assert.match(dashboardRoute, /uniqueVisitors/);
  assert.match(dashboardRoute, /signupCount/);
  assert.match(verifyRoute, /recordReferralConversion/);
  assert.match(dashboard, /navigator\.share/);
  assert.match(dashboard, /New TCGRec member/);
  assert.doesNotMatch(dashboard, /referredUserId|email/);
  assert.match(landing, /Join TCGRec free/);
  assert.match(landing, /\/api\/referrals\/capture/);
  assert.match(schema, /model TcgReferralProgram/);
  assert.match(schema, /referredUserId\s+String\s+@unique/);
});
