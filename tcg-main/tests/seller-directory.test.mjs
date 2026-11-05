import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  normalizeSellerDirectoryFilters,
  sellerDirectoryHref,
} from "../lib/seller-directory.ts";

test("normalizes seller directory filters and preserves them in pagination", () => {
  const filters = normalizeSellerDirectoryFilters({
    q: "  Card Shop  ",
    country: "us",
    sort: "inventory",
    page: "3",
  });

  assert.deepEqual(filters, {
    q: "Card Shop",
    country: "US",
    sort: "inventory",
    page: 3,
  });
  assert.equal(
    sellerDirectoryHref(filters, 2),
    "/shop/sellers?q=Card+Shop&country=US&sort=inventory&page=2",
  );
});

test("drops unsupported seller directory controls", () => {
  const filters = normalizeSellerDirectoryFilters({
    country: "United States",
    sort: "popular",
    page: "-2",
  });

  assert.deepEqual(filters, {
    q: "",
    country: "",
    sort: "rating",
    page: 1,
  });
  assert.equal(sellerDirectoryHref(filters), "/shop/sellers");
});

test("backs seller discovery with a dedicated public marketplace read", () => {
  const route = readFileSync(
    new URL(
      "../../apps/medusa-backend/src/api/store/marketplace/sellers/route.ts",
      import.meta.url,
    ),
    "utf8",
  );
  const page = readFileSync(
    new URL("../app/shop/sellers/page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(route, /publicSellerDirectory/);
  assert.match(route, /request\.query\.country/);
  assert.match(page, /Find a card seller/);
  assert.match(page, /activeListingCount/);
  assert.match(page, /Visit storefront/);
});
