import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("loads active feature bans into the server-only marketplace identity", () => {
  const server = read("../lib/marketplace-server.ts");
  const route = read("../lib/marketplace-route.ts");

  assert.match(server, /featureBans/);
  assert.match(server, /isFeatureBanActive/);
  assert.match(server, /restrictedFeatures/);
  assert.match(route, /feature_restricted/);
});

test("enforces buying restrictions at cart and checkout boundaries", () => {
  for (const path of [
    "../app/api/cart/marketplace-items/route.ts",
    "../app/api/cart/marketplace-items/[lineId]/route.ts",
    "../app/api/marketplace/checkout/route.ts",
  ]) {
    assert.match(
      read(path),
      /marketplaceMutationContext\(request, "BUY_MARKETPLACE"\)/,
    );
  }
});

test("enforces selling restrictions across seller mutations and scan setup", () => {
  for (const path of [
    "../app/api/marketplace/seller/route.ts",
    "../app/api/marketplace/imports/route.ts",
    "../app/api/marketplace/images/route.ts",
    "../app/api/marketplace/inventory/route.ts",
    "../app/api/marketplace/inventory/[id]/route.ts",
    "../app/api/marketplace/offers/manage/route.ts",
    "../app/api/marketplace/offers/manage/[id]/route.ts",
    "../app/api/marketplace/offers/manage/[id]/[action]/route.ts",
    "../app/api/marketplace/orders/fulfill/route.ts",
  ]) {
    assert.match(
      read(path),
      /marketplaceMutationContext\(request, "SELL_MARKETPLACE"\)/,
    );
  }
  assert.match(read("../lib/card-scan-route.ts"), /SELL_MARKETPLACE/);
});
