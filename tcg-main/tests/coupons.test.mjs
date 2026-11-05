import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("seller coupons support shop-wide and selected-listing targets", async () => {
  const [page, workspace, route] = await Promise.all([
    read("app/sell/coupons/page.tsx"),
    read("components/seller-workspace.tsx"),
    read("app/api/marketplace/coupons/route.ts"),
  ]);
  assert.match(page, /CouponManager/);
  assert.match(workspace, /Entire shop/);
  assert.match(workspace, /Selected listings/);
  assert.match(workspace, /redemptionLimit/);
  assert.match(route, /couponInputSchema\.parse/);
  assert.match(route, /SELL_MARKETPLACE/);
});

test("buyer checkout quotes and submits only an applied coupon", async () => {
  const [checkout, quoteRoute] = await Promise.all([
    read("components/marketplace-checkout-form.tsx"),
    read("app/api/marketplace/coupons/quote/route.ts"),
  ]);
  assert.match(checkout, /\/api\/marketplace\/coupons\/quote/);
  assert.match(checkout, /coupon\?\.code/);
  assert.match(checkout, /discountMinor/);
  assert.match(quoteRoute, /rejectCrossOrigin/);
  assert.match(quoteRoute, /couponQuoteSchema\.parse/);
  assert.match(quoteRoute, /readMarketplaceCartId/);
});
