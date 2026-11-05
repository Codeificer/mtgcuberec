import assert from "node:assert/strict";
import test from "node:test";
import { filterGlobalSearchResults, normalizeGlobalSearchQuery, normalizeGlobalSearchType } from "../lib/global-search.ts";

test("normalizes bounded search state stored in the URL", () => {
  assert.equal(normalizeGlobalSearchQuery("  Sol   Ring  "), "Sol Ring");
  assert.equal(normalizeGlobalSearchQuery("x".repeat(150)).length, 100);
  assert.equal(normalizeGlobalSearchType("articles"), "articles");
  assert.equal(normalizeGlobalSearchType("unknown"), "all");
});

test("filters heterogeneous results without changing the source set", () => {
  const results = {
    query: "magic",
    unavailable: [],
    items: [
      { id: "card:1", kind: "cards", title: "Magic card", detail: "Set", href: "/card" },
      { id: "article:1", kind: "articles", title: "Magic article", detail: "Guide", href: "/article" },
    ],
  };
  assert.equal(filterGlobalSearchResults(results, "all").length, 2);
  assert.deepEqual(filterGlobalSearchResults(results, "articles").map((item) => item.id), ["article:1"]);
  assert.equal(results.items.length, 2);
});
