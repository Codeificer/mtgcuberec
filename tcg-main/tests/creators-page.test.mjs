import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(
  new URL("../app/creators/page.tsx", import.meta.url),
  "utf8",
);
const footer = readFileSync(
  new URL("../components/site-footer.tsx", import.meta.url),
  "utf8",
);

test("creator landing explains the real research workflow and its limits", () => {
  for (const capability of [
    "Find the proof",
    "Surface the hook",
    "Test the list",
    "Explain the why",
  ]) {
    assert.match(page, new RegExp(capability));
  }

  for (const route of [
    'href: "/cards"',
    'href: "/discover"',
    'href: "/deck-builder"',
    'href: "/recommendations"',
  ]) {
    assert.match(page, new RegExp(route));
  }

  assert.match(page, /A useful starting point, not a substitute/);
  assert.match(
    page,
    /Final checks on legality, pricing, and time-sensitive facts/,
  );
  assert.match(page, /canonical: "\/creators"/);
  assert.match(footer, /\["For creators", "\/creators"\]/);
});
