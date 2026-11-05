import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const data = readFileSync(
  new URL("../lib/persona-landings.ts", import.meta.url),
  "utf8",
);
const page = readFileSync(
  new URL("../app/for/[persona]/page.tsx", import.meta.url),
  "utf8",
);
const nextConfig = readFileSync(
  new URL("../next.config.js", import.meta.url),
  "utf8",
);

test("ships ad-ready landing pages for supported user personas", () => {
  for (const slug of ["collectors", "deck-builders"])
    assert.match(data, new RegExp(`slug: "${slug}"`));
  for (const destination of ["/magic-the-gathering/cards", "/deck-builder"])
    assert.match(data, new RegExp(destination.replaceAll("/", "\\/")));
  assert.match(page, /generateStaticParams/);
  assert.match(page, /canonical/);
  assert.match(page, /notFound\(\)/);
  assert.doesNotMatch(
    data,
    /TCGplayer|Card Kingdom|guaranteed returns|real-money payouts/i,
  );
  assert.match(nextConfig, /source: "\/for\/sellers"/);
  assert.match(nextConfig, /destination: "\/sellers"/);
});
