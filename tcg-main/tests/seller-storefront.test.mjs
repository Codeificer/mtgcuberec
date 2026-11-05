import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  hasSellerStorefrontFilters,
  normalizeSellerStorefrontFilters,
  sellerStorefrontHref,
} from "../lib/seller-storefront.ts";

test("normalizes seller storefront search, facets, sort, and pagination", () => {
  const filters = normalizeSellerStorefrontFilters({
    q: "  Sol Ring  ",
    condition: "NEAR_MINT",
    finish: "FOIL",
    language: "JA",
    itemType: "ACCESSORY",
    category: "playmats",
    sort: "handling",
    page: "3",
  });

  assert.deepEqual(filters, {
    q: "Sol Ring",
    condition: "NEAR_MINT",
    finish: "FOIL",
    language: "ja",
    itemType: "ACCESSORY",
    category: "playmats",
    sort: "handling",
    page: 3,
  });
  assert.equal(hasSellerStorefrontFilters(filters), true);
  assert.equal(
    sellerStorefrontHref("mint-card-co", filters, 2),
    "/shop/sellers/mint-card-co?q=Sol+Ring&condition=NEAR_MINT&finish=FOIL&language=ja&itemType=ACCESSORY&category=playmats&sort=handling&page=2",
  );
});

test("drops unsupported storefront controls and keeps the canonical base URL clean", () => {
  const filters = normalizeSellerStorefrontFilters({
    condition: "MINTISH",
    finish: "SIGNED",
    language: "not a language",
    sort: "popular",
    page: "-50",
  });

  assert.deepEqual(filters, {
    q: "",
    condition: "",
    finish: "",
    language: "",
    itemType: "",
    category: "",
    sort: "landed",
    page: 1,
  });
  assert.equal(hasSellerStorefrontFilters(filters), false);
  assert.equal(
    sellerStorefrontHref("mint-card-co", filters),
    "/shop/sellers/mint-card-co",
  );
});

test("backs the seller landing page with public active-offer search", () => {
  const sellerRoute = readFileSync(
    new URL(
      "../../apps/medusa-backend/src/api/store/marketplace/sellers/[slug]/route.ts",
      import.meta.url,
    ),
    "utf8",
  );
  const page = readFileSync(
    new URL("../app/shop/sellers/[slug]/page.tsx", import.meta.url),
    "utf8",
  );
  const cards = readFileSync(
    new URL("../components/seller-storefront.tsx", import.meta.url),
    "utf8",
  );

  assert.match(sellerRoute, /search: typeof request\.query\.q/);
  assert.match(sellerRoute, /sellerSlug: seller\.slug/);
  assert.match(sellerRoute, /request\.query\.category/);
  assert.match(page, /Search this shop/);
  assert.match(page, /Accessory category/);
  assert.match(page, /Returns disclosed before purchase/);
  assert.match(page, /sellerStorefrontHref/);
  assert.match(cards, /AddOfferToCart/);
  assert.match(cards, /offer\.catalog\.imageUrl/);
  assert.match(cards, /offer\.itemType === "ACCESSORY"/);
});
