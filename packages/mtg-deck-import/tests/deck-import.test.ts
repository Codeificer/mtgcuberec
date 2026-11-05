import assert from "node:assert/strict";
import test from "node:test";
import { detectDeckFormat, parseDeckList } from "../src/index";

test("preserves the TCGRec import behavior", () => {
  assert.equal(detectDeckFormat("4 Lightning Bolt (M11) 149"), "arena");
  assert.deepEqual(parseDeckList("2 Lightning Bolt\n1x lightning bolt").cards.map(({ name, quantity, board }) => ({ name, quantity, board })), [{ name: "Lightning Bolt", quantity: 3, board: "mainboard" }]);
});
