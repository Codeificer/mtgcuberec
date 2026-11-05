import assert from "node:assert/strict";
import test from "node:test";
import { optimizeMultiSellerCart, rewardPointsForActivity } from "../src/index";

test("optimizer includes shipping and seller-group costs", () => {
  const result = optimizeMultiSellerCart({
    needs: [
      { key: "bolt", quantity: 1 },
      { key: "ring", quantity: 1 },
    ],
    offers: [
      {
        id: "a1",
        needKey: "bolt",
        sellerId: "a",
        unitPriceMinor: 100,
        shippingMinor: 500,
        availableQuantity: 1,
      },
      {
        id: "b1",
        needKey: "bolt",
        sellerId: "b",
        unitPriceMinor: 200,
        shippingMinor: 100,
        availableQuantity: 1,
      },
      {
        id: "b2",
        needKey: "ring",
        sellerId: "b",
        unitPriceMinor: 200,
        shippingMinor: 100,
        availableQuantity: 1,
      },
    ],
    sellerGroupCostMinor: 50,
  });
  assert.equal(result.totalMinor, 550);
  assert.equal(result.sellerCount, 1);
  assert.deepEqual(result.selected.map((offer) => offer.id).sort(), [
    "b1",
    "b2",
  ]);
});

test("reward activities use stable point rules", () => {
  assert.equal(rewardPointsForActivity("PURCHASE", 12_399), 123);
  assert.equal(rewardPointsForActivity("REVIEW"), 25);
  assert.equal(rewardPointsForActivity("REFERRAL"), 250);
});
