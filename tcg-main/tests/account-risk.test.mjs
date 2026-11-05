import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("captures first-party risk signals only after verified TCGRec authentication", () => {
  const form = read("../components/otp-form.tsx");
  const route = read("../app/api/auth/otp/verify/route.ts");
  const recorder = read("../lib/account-risk.ts");

  assert.match(form, /@fingerprintjs\/fingerprintjs/);
  assert.match(form, /monitoring:\s*false/);
  assert.match(route, /authClient\.verifyOtp/);
  assert.match(route, /recordSuccessfulAuthRisk/);
  assert.ok(
    route.indexOf("await authClient.verifyOtp") <
      route.indexOf("await recordSuccessfulAuthRisk"),
  );
  assert.match(recorder, /httpOnly:\s*true/);
  assert.match(recorder, /hashRiskSignal/);
  assert.match(recorder, /protectRiskSignalValue/);
  assert.match(recorder, /ACCOUNT_RISK_RETENTION_DAYS/);
  assert.match(recorder, /Risk telemetry must never break/);
});

test("discloses the security cookie and fingerprint in the privacy catalog", () => {
  const preferences = read("../lib/privacy-preferences.mjs");
  const privacy = read("../app/privacy/page.tsx");

  assert.match(preferences, /tcgrec_risk_device/);
  assert.match(preferences, /FingerprintJS open-source browser signal/);
  assert.match(preferences, /category:\s*"essential"/);
  assert.match(privacy, /exact value is separately encrypted/);
  assert.match(privacy, /180\s+days/);
});
