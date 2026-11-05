import assert from "node:assert/strict";
import test from "node:test";
import { normalizeLocalPath, routeWithReturnPath, slugify } from "../src/index";

test("slugifies public names consistently", () => {
  assert.equal(slugify("  Pokémon: The Game! "), "pokemon-the-game");
  assert.equal(slugify("***", { fallback: "item" }), "item");
});

test("local paths cannot escape the current origin", () => {
  assert.equal(normalizeLocalPath("/cards?q=bolt#results"), "/cards?q=bolt#results");
  assert.equal(normalizeLocalPath("//evil.example"), "/");
  assert.equal(normalizeLocalPath("https://evil.example"), "/");
  assert.equal(
    routeWithReturnPath("/auth/signin", "returnTo", "/cards?q=bolt"),
    "/auth/signin?returnTo=%2Fcards%3Fq%3Dbolt",
  );
});
