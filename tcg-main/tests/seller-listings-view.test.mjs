import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const workspace = readFileSync(
  new URL("../components/seller-workspace.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../app/globals.css", import.meta.url),
  "utf8",
);

test("seller listings provide compact table and card views", () => {
  assert.match(workspace, /useState<"table" \| "cards">\("table"\)/);
  assert.match(workspace, /aria-pressed=\{view === "table"\}/);
  assert.match(workspace, /aria-pressed=\{view === "cards"\}/);
  assert.match(workspace, /view === "table" && offers\.length > 0/);
  assert.match(workspace, /view === "cards"/);
  assert.match(
    styles,
    /\.listing-table th,\s*\.listing-table td\s*\{\s*padding:\s*8px 10px/,
  );
  assert.match(styles, /\.listing-grid--cards[^}]*repeat\(3/);
});

test("both listing views render seller or catalog card imagery", () => {
  assert.match(workspace, /selectListingImage\(/);
  assert.match(workspace, /offer\.inventory\?\.photo_urls/);
  assert.match(
    workspace,
    /offer\.inventory\?\.image_url \?\? offer\.catalog_snapshot\?\.imageUrl/,
  );
  assert.equal(workspace.match(/src=\{image\.src\}/g)?.length, 2);
  assert.match(styles, /\.listing-thumbnail img/);
});
