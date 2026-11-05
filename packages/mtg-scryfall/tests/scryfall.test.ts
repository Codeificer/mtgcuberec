import assert from "node:assert/strict";
import test from "node:test";
import { resolveScryfallImages, scryfallGameplayHash } from "../src/index";

const card = { id: "printing", oracle_id: "one", name: "Card", cmc: 1, colors: [], color_identity: [], type_line: "Creature", keywords: [], legalities: {}, set: "set", set_name: "Set", collector_number: "1", rarity: "common", image_uris: { normal: "normal", small: "small" } };

test("resolves top-level and double-faced images", () => {
  assert.deepEqual(resolveScryfallImages(card), { normal: "normal", small: "small" });
  assert.deepEqual(resolveScryfallImages({ ...card, image_uris: undefined, card_faces: [{ image_uris: { normal: "face" } }] }), { normal: "face", small: "face" });
});

test("gameplay hashes ignore presentation-only fields", () => {
  assert.equal(scryfallGameplayHash({ ...card, set: "one" }), scryfallGameplayHash({ ...card, set: "two" }));
});
