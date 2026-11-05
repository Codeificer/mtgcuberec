import assert from "node:assert/strict";
import test from "node:test";
import { scoreMarketplaceRisk } from "../../apps/medusa-backend/src/lib/marketplace-risk.ts";

const baseline = {
  category: "DAMAGED_ITEM",
  message: "The card arrived with a crease.",
  orderTotalMinor: 2_500,
  minutesFromPurchase: 4_000,
  buyerOrderCount: 8,
  buyerCaseCount: 1,
  buyerRefundedOrderCount: 0,
  sellerStatus: "ACTIVE",
  sellerAgeDays: 300,
  sellerOrderCount: 80,
  sellerCaseCount: 2,
  sellerDisputedOrderCount: 1,
  sellerRatingAverage: 4.8,
  sellerRatingCount: 35,
  buyerMetadata: {
    accountAgeDays: 400,
    emailVerified: true,
    phoneVerified: false,
    banned: false,
    abuseFlagged: false,
  },
};

test("keeps ordinary case metadata at low advisory risk", () => {
  const result = scoreMarketplaceRisk(baseline);
  assert.equal(result.level, "LOW");
  assert.equal(result.score, 0);
  assert.equal(result.engine, "RULES_V1");
});

test("explains high-risk signals without making an enforcement decision", () => {
  const result = scoreMarketplaceRisk({
    ...baseline,
    category: "PAYMENT_OR_SCAM_CONCERN",
    message: "The seller asked for a gift card payment over Telegram.",
    buyerMetadata: { ...baseline.buyerMetadata, accountAgeDays: 2 },
    sellerStatus: "SUSPENDED",
  });
  assert.equal(result.level, "HIGH");
  assert.ok(result.score >= 60);
  assert.ok(
    result.signals.some((signal) => signal.code === "off_platform_language"),
  );
  assert.match(result.summary, /moderator must verify/i);
});
