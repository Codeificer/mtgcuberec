import assert from "node:assert/strict";
import test from "node:test";

import { detectDeckFormat, parseDeckList } from "../lib/deck-import.mjs";

test("imports quantities and merges duplicate plain-text cards", () => {
  const result = parseDeckList(
    "4 Lightning Bolt\n1 Sol Ring\n2x Lightning Bolt",
  );
  assert.equal(result.format, "plain");
  assert.equal(result.totalCards, 7);
  assert.deepEqual(
    result.cards.map(({ name, quantity, board }) => ({
      name,
      quantity,
      board,
    })),
    [
      { name: "Lightning Bolt", quantity: 6, board: "mainboard" },
      { name: "Sol Ring", quantity: 1, board: "mainboard" },
    ],
  );
});

test("detects Arena, XMage, Forge, MTGO, and CubeCobra formats", () => {
  assert.equal(detectDeckFormat("1 Lightning Bolt (A25) 141"), "arena");
  assert.equal(detectDeckFormat("1 [MH2:2] Arcbound Javelineer"), "xmage");
  assert.equal(detectDeckFormat("[Main]\n1 Lightning Bolt|A25"), "forge");
  assert.equal(
    detectDeckFormat("1 Lightning Bolt\nSideboard\n2 Pyroblast"),
    "mtgo",
  );
  assert.equal(
    detectDeckFormat(
      'Name,CMC,Type,Set,Board\n"Sol Ring",1,Artifact,CMM,mainboard',
    ),
    "cubecobra-csv",
  );
});

test("preserves deck metadata and separates sideboard cards", () => {
  const result = parseDeckList(
    "NAME: Burn test\n4 Lightning Bolt\nSideboard\n2 Pyroblast",
  );
  assert.equal(result.deckName, "Burn test");
  assert.equal(result.cards[1].board, "sideboard");
  assert.equal(result.totalCards, 6);
});
