import assert from "node:assert/strict";
import test from "node:test";
import {
  SHOPPING_LIST_STORAGE_KEY,
  clearShoppingList,
  persistShoppingList,
  readShoppingList,
} from "../lib/shopping-list-storage.mjs";

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  removeItem(key) { this.values.delete(key); }
  setItem(key, value) { this.values.set(key, String(value)); }
}

const item = {
  gameSlug: "magic-the-gathering",
  gameName: "Magic: The Gathering",
  printingId: "abc-123",
  cardName: "Sol Ring",
  setCode: "CMM",
  setName: "Commander Masters",
  collectorNumber: "396",
  finish: "regular",
  quantity: 1,
  unitPriceMinor: 149,
  currency: "USD",
  imageUrl: null,
  priceSource: "MTGCubeRec CardCache",
};

test("persists only normalized shopping-list items", () => {
  const storage = new MemoryStorage();
  persistShoppingList([item, { nonsense: true }], storage);
  assert.equal(readShoppingList(storage).length, 1);
  assert.match(storage.getItem(SHOPPING_LIST_STORAGE_KEY), /Sol Ring/);
});

test("clears the browser shopping list without touching unrelated data", () => {
  const storage = new MemoryStorage();
  storage.setItem(SHOPPING_LIST_STORAGE_KEY, JSON.stringify([item]));
  storage.setItem("unrelated", "keep");
  clearShoppingList(storage);
  assert.deepEqual(readShoppingList(storage), []);
  assert.equal(storage.getItem("unrelated"), "keep");
});
