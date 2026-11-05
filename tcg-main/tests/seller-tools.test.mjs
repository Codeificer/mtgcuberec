import assert from "node:assert/strict";
import test from "node:test";
import { parseSellerInventoryCsv } from "../lib/seller-inventory-file.ts";
import { summarizeSellerActivity } from "../lib/seller-metrics.ts";
import {
  listingPhotoUrls,
  marketplacePhotoUrlsAreOwned,
  selectListingImage,
} from "../lib/listing-images.ts";
import {
  massEntryTotals,
  mergeMassEntryCards,
} from "../lib/shop-mass-entry.ts";

test("parses bounded exact-printing seller CSV imports", () => {
  const parsed = parseSellerInventoryCsv(
    [
      "scryfall_id,card_name,set_code,quantity,finish,condition",
      '00000000-0000-4000-8000-000000000001,"Lightning Bolt",lea,3,foil,LP',
      "not-an-id,Bad Row,lea,1,nonfoil,NM",
    ].join("\n"),
    "stock.csv",
  );

  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].cardName, "Lightning Bolt");
  assert.equal(parsed.rows[0].quantity, 3);
  assert.equal(parsed.rows[0].finish, "FOIL");
  assert.equal(parsed.rows[0].condition, "LIGHTLY_PLAYED");
  assert.equal(parsed.rows[0].source, "MANUAL");
  assert.equal(parsed.issues.length, 1);
});

test("rejects seller CSV files without required identity columns", () => {
  const parsed = parseSellerInventoryCsv("name,quantity\nSol Ring,1");
  assert.deepEqual(parsed.rows, []);
  assert.match(parsed.issues[0], /scryfall_id and card_name/);
});

test("summarizes inventory, listing, fulfillment, fee, and top-card insights", () => {
  const summary = summarizeSellerActivity({
    inventory: [
      { id: "one", available_quantity: 3, reserved_quantity: 1 },
      { id: "two", available_quantity: 2, reserved_quantity: 0 },
    ],
    offers: [
      { inventory_item_id: "one", status: "ACTIVE", unit_price_minor: 250 },
      { inventory_item_id: "two", status: "DRAFT", unit_price_minor: 100 },
    ],
    orders: [
      {
        state: "PAID",
        total_minor: 700,
        fee_minor: 70,
        lines: [
          {
            quantity: 2,
            line_total_minor: 500,
            catalog_snapshot: { cardName: "Lightning Bolt" },
          },
        ],
      },
      {
        state: "CANCELLED",
        total_minor: 900,
        fee_minor: 90,
        lines: [
          {
            quantity: 4,
            line_total_minor: 800,
            catalog_snapshot: { cardName: "Cancelled Card" },
          },
        ],
      },
    ],
  });

  assert.equal(summary.unitsAvailable, 5);
  assert.equal(summary.unitsReserved, 1);
  assert.equal(summary.activeListings, 1);
  assert.equal(summary.draftListings, 1);
  assert.equal(summary.listingValueMinor, 750);
  assert.equal(summary.ordersToShip, 1);
  assert.equal(summary.grossMinor, 700);
  assert.equal(summary.proceedsMinor, 630);
  assert.deepEqual(summary.topCards, [
    { name: "Lightning Bolt", quantity: 2, salesMinor: 500 },
  ]);
});

test("prefers seller photos and labels catalog images as representative", () => {
  assert.deepEqual(
    listingPhotoUrls({
      items: ["https://cdn.example/marketplace/seller/card.jpg"],
    }),
    ["https://cdn.example/marketplace/seller/card.jpg"],
  );
  assert.equal(
    selectListingImage([], "https://cards.example/catalog.jpg").kind,
    "catalog",
  );
  assert.match(
    selectListingImage([], "https://cards.example/catalog.jpg").label,
    /representative only/,
  );
  assert.equal(
    selectListingImage(
      ["https://cdn.example/marketplace/seller/card.jpg"],
      "https://cards.example/catalog.jpg",
    ).kind,
    "seller",
  );
});

test("accepts only TCGRec-owned marketplace photo references", () => {
  assert.equal(marketplacePhotoUrlsAreOwned([], ""), true);
  assert.equal(
    marketplacePhotoUrlsAreOwned(
      ["https://cdn.example/marketplace/user/card.jpg"],
      "https://cdn.example/",
    ),
    true,
  );
  assert.equal(
    marketplacePhotoUrlsAreOwned(
      ["https://other.example/card.jpg"],
      "https://cdn.example",
    ),
    false,
  );
});

test("reuses deck-list entries while merging mainboard and sideboard quantities for Shop mass entry", () => {
  const entries = mergeMassEntryCards([
    {
      name: "Lightning Bolt",
      quantity: 4,
      board: "mainboard",
      raw: "4 Lightning Bolt",
    },
    {
      name: "lightning bolt",
      quantity: 2,
      board: "sideboard",
      raw: "2 lightning bolt",
    },
    { name: "Sol Ring", quantity: 1, board: "mainboard", raw: "1 Sol Ring" },
  ]);
  assert.deepEqual(entries, [
    { name: "Lightning Bolt", quantity: 6 },
    { name: "Sol Ring", quantity: 1 },
  ]);
});

test("summarizes selected live offers without treating unavailable cards as purchasable", () => {
  const offer = { unitPriceMinor: 125 };
  assert.deepEqual(
    massEntryTotals([
      {
        key: "bolt",
        name: "Lightning Bolt",
        requestedQuantity: 4,
        quantity: 3,
        status: "partial",
        offer,
        shoppingItem: null,
      },
      {
        key: "ring",
        name: "Sol Ring",
        requestedQuantity: 1,
        quantity: 0,
        status: "unavailable",
        offer: null,
        shoppingItem: null,
      },
    ]),
    { requested: 5, available: 3, unavailable: 2, subtotalMinor: 375 },
  );
});
