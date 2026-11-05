import assert from "node:assert/strict";
import test from "node:test";
import {
  exclusiveMenuState,
  navigationMenusForContext,
  resolveNavigationHref,
  resolveNavigationLabel,
} from "../lib/navigation-menu.ts";

const game = { slug: "magic-the-gathering", name: "Magic: The Gathering", shortName: "MTG" };
const menu = (id, scope, gameSlugs = []) => ({ id, scope, gameSlugs });

test("selects game, neutral, and always navigation by context", () => {
  const menus = [
    menu("game", "game"),
    menu("mtg-only", "game", ["magic-the-gathering"]),
    menu("pokemon-only", "game", ["pokemon-tcg"]),
    menu("neutral", "neutral"),
    menu("always", "always"),
  ];
  assert.deepEqual(navigationMenusForContext(menus, game).map(({ id }) => id), ["game", "mtg-only", "always"]);
  assert.deepEqual(navigationMenusForContext(menus, null).map(({ id }) => id), ["neutral", "always"]);
});

test("resolves game-aware paths and labels", () => {
  assert.equal(resolveNavigationHref("/{game}/cards", game), "/magic-the-gathering/cards");
  assert.equal(resolveNavigationHref("/{game}/cards", null), "");
  assert.equal(resolveNavigationLabel("Browse {shortGame}", game), "Browse MTG");
});

test("keeps only one header menu open at a time", () => {
  let openMenu = exclusiveMenuState(null, "desktop:magic", true);
  assert.equal(openMenu, "desktop:magic");

  openMenu = exclusiveMenuState(openMenu, "desktop:supplies", true);
  assert.equal(openMenu, "desktop:supplies");

  // A delayed close event from the prior details element must not close the new one.
  openMenu = exclusiveMenuState(openMenu, "desktop:magic", false);
  assert.equal(openMenu, "desktop:supplies");

  openMenu = exclusiveMenuState(openMenu, "desktop:supplies", false);
  assert.equal(openMenu, null);
});
