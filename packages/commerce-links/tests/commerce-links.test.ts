import assert from "node:assert/strict";
import test from "node:test";
import {
  ACCESSORY_CATEGORIES,
  accessoryCategoryByHandle,
  magicMarketplaceLinks,
  tcgPlayerCardUrl,
  tcgPlayerMassEntryPayload,
} from "../src/index";

test("marketplace and affiliate links preserve card names", () => {
  assert.equal(magicMarketplaceLinks("Black Lotus")[0]?.label, "TCGplayer");
  assert.equal(
    new URL(tcgPlayerCardUrl("Black Lotus")).searchParams.get("q"),
    "Black Lotus",
  );
  assert.equal(
    tcgPlayerMassEntryPayload([{ name: "Island", quantity: 3 }]),
    "3 Island",
  );
});

test("accessory taxonomy exposes the supported non-card product categories", () => {
  assert.deepEqual(
    ACCESSORY_CATEGORIES.map((category) => category.name),
    [
      "Playmats",
      "Card Sleeves",
      "Deck Boxes",
      "Life Counters",
      "Storage Binders",
      "Protective Pages",
      "Dice",
    ],
  );
  assert.equal(
    new Set(ACCESSORY_CATEGORIES.map((category) => category.handle)).size,
    7,
  );
  assert.equal(
    accessoryCategoryByHandle("protective-pages")?.name,
    "Protective Pages",
  );
  assert.equal(accessoryCategoryByHandle("cards"), null);
});
