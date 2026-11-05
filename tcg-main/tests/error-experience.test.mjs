import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("the shared error boundary uses the branded TCGRec recovery experience", () => {
  const boundary = read("app/error.tsx");
  const experience = read("components/site-error.tsx");

  assert.match(boundary, /<SiteError error=\{error\} reset=\{reset\}/);
  assert.match(experience, /We hit a snag in the shuffle/);
  assert.match(experience, /Your cart and account data stay put/);
  assert.match(experience, /onClick=\{reset\}/);
  assert.match(experience, /href="\/help"/);
  assert.match(experience, /aria-labelledby="error-page-title"/);
});

test("seller routes explain that interrupted workspace loads do not mutate listings", () => {
  const sellerBoundary = read("app/sell/error.tsx");

  assert.match(sellerBoundary, /Seller workspace paused/);
  assert.match(sellerBoundary, /Nothing was listed, repriced, or removed/);
  assert.match(sellerBoundary, /secondaryHref="\/sell\/guide"/);
});
