import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("seller operations console covers cost, repricing, bulk, labels, fulfillment, vacation, promotions, tax, and returns", () => {
  const source = read("components/seller-operations-console.tsx");
  for (const phrase of [
    "Inventory economics",
    "Automated repricing",
    "bulk editor",
    "Barcode & location labels",
    "Shipping labels & fulfillment evidence",
    "Vacation mode",
    "Seller tax center",
    "Returns management",
  ])
    assert.match(source, new RegExp(phrase, "i"));
  const promotions = read("components/seller-workspace.tsx");
  assert.match(promotions, /freeShipping/);
  assert.match(promotions, /Minimum eligible spend/);
  assert.match(source, /Open seller orders/);
  const fulfillment = read("components/seller-workspace.tsx");
  assert.match(fulfillment, /Compare live rates/);
  assert.match(fulfillment, /defaultShipFromAddress/);
  assert.match(fulfillment, /Add a packing video/);
  assert.match(fulfillment, /Share\s+this\s+video\s+with\s+the\s+customer/);
  assert.match(
    read("../apps/medusa-backend/src/jobs/reprice-marketplace-offers.ts"),
    /schedule: "17 \* \* \* \*"/,
  );
  assert.match(fulfillment, /shipFromAddress/);
  assert.match(
    read("../apps/medusa-backend/src/api/marketplace/internal/seller/route.ts"),
    /shipFromAddress: input\.shipFromAddress/,
  );
  assert.match(read("app/sell/settings/page.tsx"), /SellerShipFromAddressForm/);
  assert.match(fulfillment, /Replace default address/);
});
