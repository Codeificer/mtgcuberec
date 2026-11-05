import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("requires a human related-account review before TCGRec and global bans", () => {
  const page = read("../src/app/(protected)/users/[id]/page.tsx");
  const actions = read("../src/app/actions.ts");

  assert.match(page, /Potentially related accounts/);
  assert.match(page, /not proof/);
  assert.match(page, /riskReviewAcknowledged/);
  assert.match(actions, /values\.riskReviewAcknowledged !== "yes"/);
  assert.match(actions, /linkedCandidateCount/);
});

test("combines account, address, and sell-list evidence without automatic enforcement", () => {
  const review = read("../src/lib/account-risk.ts");
  const marketplace = read(
    "../../medusa-backend/src/api/marketplace/internal/admin/[resource]/route.ts",
  );
  const cases = read("../src/app/(protected)/marketplace/cases/[id]/page.tsx");

  assert.match(review, /Same first-party security cookie/);
  assert.match(review, /Same browser fingerprint/);
  assert.match(review, /Same exact IP address/);
  assert.match(review, /revealRiskSignalValue/);
  assert.match(review, /account-name similarity/);
  assert.match(marketplace, /compareAddresses/);
  assert.match(marketplace, /inventorySimilarity/);
  assert.match(marketplace, /sell-list similarity/);
  assert.match(review, /saved_address/);
  assert.match(review, /same saved-address postal code/);
  assert.match(cases, /security\/name link/);
});

test("keeps account review available while the risk-signal migration is pending", () => {
  const review = read("../src/lib/account-risk.ts");
  const page = read("../src/app/(protected)/users/[id]/page.tsx");

  assert.match(review, /prismaError\.code === "P2021"/);
  assert.match(review, /endsWith\("account_risk_signals"\)/);
  assert.match(review, /securitySignalsAvailable: false/);
  assert.match(page, /Security-signal history is temporarily unavailable/);
});
