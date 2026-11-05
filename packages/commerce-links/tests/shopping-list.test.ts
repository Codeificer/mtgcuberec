import assert from "node:assert/strict";
import test from "node:test";
import {
  addShoppingItem,
  normalizeShoppingItems,
  removeShoppingItem,
  setShoppingItemCondition,
  setShoppingItemFinish,
  setShoppingItemQuantity,
  shoppingItemKey,
  shoppingListCsv,
  shoppingListText,
  summarizeShoppingItems,
  type ShoppingListItem,
} from "../src/index";

const solRing: ShoppingListItem = {
  gameSlug: "magic-the-gathering",
  gameName: "Magic: The Gathering",
  printingId: "sol-ring-cmm-396",
  cardName: "Sol Ring",
  setCode: "CMM",
  setName: "Commander Masters",
  collectorNumber: "396",
  finish: "regular",
  condition: "any",
  quantity: 1,
  unitPriceMinor: 149,
  currency: "USD",
  imageUrl: null,
  priceSource: "MTGCubeRec CardCache",
};

test("deduplicates the same game, printing, and finish while bounding quantities", () => {
  const once = addShoppingItem([], solRing);
  const twice = addShoppingItem(once, { ...solRing, quantity: 2 });
  assert.equal(twice.length, 1);
  assert.equal(twice[0]?.quantity, 3);
  assert.notEqual(
    shoppingItemKey(solRing),
    shoppingItemKey({ ...solRing, finish: "foil" }),
  );
  assert.equal(setShoppingItemQuantity(twice, shoppingItemKey(solRing), 500)[0]?.quantity, 99);
  assert.deepEqual(removeShoppingItem(twice, shoppingItemKey(solRing)), []);
});

test("changes a printing finish without losing the item or using the wrong reference price", () => {
  const item = {
    ...solRing,
    regularPriceMinor: 149,
    foilPriceMinor: 389,
  };
  const foil = setShoppingItemFinish([item], shoppingItemKey(item), "foil");
  assert.equal(foil.length, 1);
  assert.equal(foil[0]?.finish, "foil");
  assert.equal(foil[0]?.unitPriceMinor, 389);

  const any = setShoppingItemFinish(foil, shoppingItemKey(foil[0]!), "any");
  assert.equal(any[0]?.unitPriceMinor, 149);

  const nearMint = setShoppingItemCondition(any, shoppingItemKey(any[0]!), "near-mint");
  assert.equal(nearMint[0]?.condition, "near-mint");
});

test("keeps currencies separate and does not treat missing prices as zero", () => {
  const summary = summarizeShoppingItems([
    { ...solRing, quantity: 2 },
    {
      ...solRing,
      printingId: "island-eur",
      cardName: "Island",
      quantity: 3,
      currency: "EUR",
      unitPriceMinor: 25,
    },
    {
      ...solRing,
      printingId: "unknown-price",
      cardName: "Mystery Card",
      quantity: 4,
      unitPriceMinor: null,
    },
  ]);
  assert.deepEqual(summary.subtotals, { USD: 298, EUR: 75 });
  assert.equal(summary.totalQuantity, 9);
  assert.equal(summary.missingPriceQuantity, 4);
});

test("normalizes untrusted persisted items and exports actionable lists", () => {
  const normalized = normalizeShoppingItems([
    { ...solRing, quantity: 2 },
    { ...solRing, printingId: "", cardName: "Invalid" },
    { ...solRing, printingId: "foil-ring", finish: "foil", unitPriceMinor: -3 },
  ]);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[1]?.unitPriceMinor, null);
  assert.match(shoppingListText(normalized), /^2 Sol Ring \[CMM #396\]/m);
  assert.match(shoppingListCsv(normalized), /"Magic: The Gathering","Sol Ring"/);
});
