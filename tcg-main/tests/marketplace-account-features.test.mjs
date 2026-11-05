import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("account marketplace route exposes durable buyer and seller tools", () => {
  const hub = read("components/marketplace-account-hub.tsx");
  const route = read("app/api/marketplace/account/route.ts");
  for (const phrase of [
    "Card watchlists",
    "Saved searches",
    "Restock & release alerts",
    "Follow sellers",
    "Printing profile",
    "Trade-in credit & rewards",
    "Buylists, bundles, and storefront news",
  ])
    assert.match(hub, new RegExp(phrase.replace(/[&]/g, "\\&"), "i"));
  assert.match(route, /marketplaceAccountActionSchema/);
});

test("neutral card search uses the live multi-game provider without curated results", () => {
  const search = read("components/cross-game-card-search-page.tsx");
  const provider = read("lib/multi-game-catalog.ts");
  assert.match(search, /searchMultiGameCatalog/);
  assert.match(search, /listPublicOffers/);
  assert.match(search, /prices only from\s+TCGRec sellers/);
  assert.doesNotMatch(search, /searchCuratedCards/);
  assert.match(provider, /TCGAPI_KEY/);
  assert.match(provider, /\/search\?/);
  assert.doesNotMatch(
    provider,
    /market_price|low_price|lowest_with_shipping|price_as_of/,
  );
});

test("marketplace notification triggers cover watches, sellers, and preorders", () => {
  const triggers = read("../packages/notifications/src/triggers.ts");
  assert.match(triggers, /marketplace\.saved-search-match/);
  assert.match(triggers, /marketplace\.restock/);
  assert.match(triggers, /marketplace\.followed-seller-update/);
  assert.match(triggers, /marketplace\.preorder-available/);
});
