import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../components/card-results-view.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../app/globals.css", import.meta.url),
  "utf8",
);
const crossGamePage = readFileSync(
  new URL("../components/cross-game-card-search-page.tsx", import.meta.url),
  "utf8",
);
const magicPage = readFileSync(
  new URL("../components/mtg-card-search-page.tsx", import.meta.url),
  "utf8",
);

test("card searches default to the shared image view with an accessible text alternative", () => {
  assert.match(component, /useState<CardResultsViewMode>\("image"\)/);
  assert.match(component, /aria-label="Card result view"/);
  assert.match(component, /aria-pressed=\{viewMode === "image"\}/);
  assert.match(component, />\s*Image\s*<\/button>/);
  assert.match(component, />\s*Text\s*<\/button>/);
  assert.match(crossGamePage, /<CardResultsView/);
  assert.match(magicPage, /<CardResultsView/);
});

test("image results show at least four cards per row on desktop and remain responsive", () => {
  assert.match(
    styles,
    /\.search-results--image\s*\{\s*grid-template-columns:\s*repeat\(5,/,
  );
  assert.match(
    styles,
    /@media \(max-width: 1040px\)[\s\S]*?\.search-results--image\s*\{\s*grid-template-columns:\s*repeat\(4,/,
  );
  assert.match(
    styles,
    /@media \(max-width: 767px\)[\s\S]*?\.search-results--image\s*\{\s*grid-template-columns:\s*repeat\(3,/,
  );
  assert.match(
    styles,
    /@media \(max-width: 560px\)[\s\S]*?\.search-results--image\s*\{\s*grid-template-columns:\s*repeat\(2,/,
  );
  assert.match(styles, /aspect-ratio: 5 \/ 7/);
});
