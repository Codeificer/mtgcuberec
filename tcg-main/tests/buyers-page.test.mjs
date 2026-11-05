import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(
  new URL("../app/buyers/page.tsx", import.meta.url),
  "utf8",
);
const footer = readFileSync(
  new URL("../components/site-footer.tsx", import.meta.url),
  "utf8",
);

test("buyer landing connects deck improvement to exact-card purchasing", () => {
  for (const step of [
    "Bring the deck",
    "Find the upgrade",
    "Buy the right copy",
  ]) {
    assert.match(page, new RegExp(step));
  }

  for (const destination of [
    'href: "/deck-builder"',
    'href: "/recommendations"',
    'href: "/shop"',
    'href="/shopping-list"',
  ]) {
    assert.match(page, new RegExp(destination));
  }

  assert.match(page, /canonical: "\/buyers"/);
  assert.match(page, /Catalog reference prices remain separate/);
  assert.match(page, /including cards without an available internal offer/);
  assert.match(page, /Illustrative preview/);
  assert.doesNotMatch(page, /guaranteed|lowest price|best price/i);
  assert.match(footer, /\["For buyers", "\/buyers"\]/);
});
