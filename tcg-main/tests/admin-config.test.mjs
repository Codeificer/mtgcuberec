import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_TCG_NAVIGATION_MENUS,
  DEFAULT_TCG_SITE_CONFIG,
  normalizeTcgSiteConfig,
} from "../lib/admin-config.mjs";

test("normalizes persisted TCGRec announcement settings", () => {
  const homepageHeroCards = [
    {
      id: "card_1",
      name: "Sol Ring",
      imageUrl: "https://cards.example.com/sol-ring.jpg",
    },
  ];
  assert.deepEqual(
    normalizeTcgSiteConfig({
      announcementEnabled: true,
      announcementMessage: "New sets are live.",
      announcementTone: "success",
      announcementLinkLabel: "Browse cards",
      announcementLinkUrl: "/cards",
      homepageHeroCards,
      navigationMenus: DEFAULT_TCG_NAVIGATION_MENUS,
    }),
    {
      announcementEnabled: true,
      announcementMessage: "New sets are live.",
      announcementTone: "success",
      announcementLinkLabel: "Browse cards",
      announcementLinkUrl: "/cards",
      homepageHeroCards,
      navigationMenus: DEFAULT_TCG_NAVIGATION_MENUS,
    },
  );
});

test("falls back safely for missing or malformed persisted settings", () => {
  assert.deepEqual(normalizeTcgSiteConfig(null), DEFAULT_TCG_SITE_CONFIG);
  assert.deepEqual(
    normalizeTcgSiteConfig({
      announcementEnabled: true,
      announcementMessage: "",
      announcementTone: "danger",
      announcementLinkUrl: "javascript:alert(1)",
    }),
    DEFAULT_TCG_SITE_CONFIG,
  );
});
