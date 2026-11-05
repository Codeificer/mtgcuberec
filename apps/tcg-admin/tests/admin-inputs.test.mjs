import assert from "node:assert/strict";
import test from "node:test";

import {
  parseContactUpdate,
  parseModerationGrantUpdate,
  parsePageNumber,
  parseSiteConfig,
  parseSiteBanUpdate,
  parseFeatureBanUpdate,
  parseTcgAdSelection,
  parseTcgShopAd,
  parseUserSearchField,
  parseUserUpdate,
} from "../src/lib/admin-inputs.mjs";

test("bounds pagination to safe positive integers", () => {
  assert.equal(parsePageNumber("2"), 2);
  assert.equal(parsePageNumber("0"), 1);
  assert.equal(parsePageNumber("999999"), 500);
  assert.equal(parsePageNumber("nope"), 1);
});

test("allows only supported user search fields", () => {
  assert.equal(parseUserSearchField("email"), "email");
  assert.equal(parseUserSearchField("ip"), "ip");
  assert.equal(parseUserSearchField("network"), "network");
  assert.equal(parseUserSearchField("device"), "device");
  assert.equal(parseUserSearchField("password"), "all");
  assert.equal(parseUserSearchField(undefined), "all");
});

test("validates structured shop ads and their exact card slots", () => {
  const parsed = parseTcgShopAd({
    name: "  October partner feature  ",
    shopName: " Example Cards ",
    shopUrl: "https://shop.example.com/featured",
    logoUrl: "https://shop.example.com/logo.png",
    headline: " Find the card your deck needs. ",
    template: "three-card-fan",
    itemsJson: JSON.stringify(
      Array.from({ length: 3 }, (_, index) => ({
        id: `card_${index}`,
        name: `Card ${index}`,
        imageUrl: `https://cards.example.com/${index}.jpg`,
      })),
    ),
  });
  assert.equal(parsed.name, "October partner feature");
  assert.equal(parsed.creative.items.length, 3);
  assert.equal(parsed.creative.template, "three-card-fan");
  assert.equal(parsed.creative.mediaKind, "cards");
  assert.equal(parsed.altText, "Example Cards: Find the card your deck needs.");
  assert.throws(
    () =>
      parseTcgShopAd({
        name: "Bad creative",
        shopName: "Example Cards",
        shopUrl: "javascript:alert(1)",
        logoUrl: "https://shop.example.com/logo.png",
        headline: "Find a card.",
        template: "single-spotlight",
        itemsJson: JSON.stringify([
          {
            id: "card_1",
            name: "Card",
            imageUrl: "https://cards.example.com/1.jpg",
          },
        ]),
      }),
    /Shop link must be a secure browser URL/,
  );
});

test("validates a flexible non-card product gallery", () => {
  const parsed = parseTcgShopAd({
    name: "Accessory spotlight",
    shopName: "Example Cards",
    shopUrl: "https://shop.example.com/accessories",
    logoUrl: "https://shop.example.com/logo.png",
    headline: "Protect your favorite deck.",
    template: "product-gallery",
    itemsJson: JSON.stringify([
      {
        id: "product-1",
        name: "Premium deck box",
        imageUrl: "https://shop.example.com/deck-box.webp",
      },
      {
        id: "product-2",
        name: "Matte sleeves",
        imageUrl: "https://shop.example.com/sleeves.webp",
      },
    ]),
  });

  assert.equal(parsed.creative.mediaKind, "products");
  assert.equal(parsed.creative.items.length, 2);
});

test("validates the product spotlight and mosaic layouts", () => {
  const product = (index) => ({
    id: `product-${index}`,
    name: `Product ${index}`,
    imageUrl: `https://shop.example.com/product-${index}.webp`,
  });
  const common = {
    name: "Accessory feature",
    shopName: "Example Cards",
    shopUrl: "https://shop.example.com/accessories",
    logoUrl: "https://shop.example.com/logo.png",
    headline: "Upgrade your game night.",
  };

  const spotlight = parseTcgShopAd({
    ...common,
    template: "product-spotlight",
    itemsJson: JSON.stringify([product(1)]),
  });
  const mosaic = parseTcgShopAd({
    ...common,
    template: "product-mosaic",
    itemsJson: JSON.stringify([product(1), product(2), product(3)]),
  });

  assert.equal(spotlight.creative.items.length, 1);
  assert.equal(mosaic.creative.items.length, 3);
  assert.throws(
    () =>
      parseTcgShopAd({
        ...common,
        template: "product-mosaic",
        itemsJson: JSON.stringify([product(1), product(2)]),
      }),
    /Select 3 products for this layout/,
  );
});

test("validates TCGRec ad placement selections and the built-in fallback", () => {
  assert.deepEqual(
    parseTcgAdSelection({
      slotKey: "tcgrec_homepage_banner",
      adUnitId: "ad_123",
    }),
    { slotKey: "tcgrec_homepage_banner", adUnitId: "ad_123" },
  );
  assert.deepEqual(
    parseTcgAdSelection({ slotKey: "tcgrec_homepage_banner", adUnitId: "" }),
    { slotKey: "tcgrec_homepage_banner", adUnitId: null },
  );
  assert.throws(
    () =>
      parseTcgAdSelection({
        slotKey: "mtgcuberec_homepage_banner",
        adUnitId: "ad_123",
      }),
    /Invalid TCGRec advertising selection/,
  );
});

test("validates site-scoped bans and delegated moderation grants", () => {
  assert.deepEqual(
    parseSiteBanUpdate({
      userId: "user_123",
      site: "TCGREC",
      action: "BAN",
      reason: " Spam links ",
      expiresAt: "2026-12-01T00:00:00.000Z",
    }),
    {
      userId: "user_123",
      site: "TCGREC",
      action: "BAN",
      reason: "Spam links",
      expiresAt: new Date("2026-12-01T00:00:00.000Z"),
    },
  );
  assert.deepEqual(
    parseModerationGrantUpdate({
      userId: "user_123",
      site: "MTGCUBEREC",
      action: "SET",
      level: "CONTENT_MODERATOR",
    }),
    {
      userId: "user_123",
      site: "MTGCUBEREC",
      action: "SET",
      level: "CONTENT_MODERATOR",
    },
  );
  assert.throws(
    () =>
      parseSiteBanUpdate({
        userId: "user_123",
        site: "UNKNOWN",
        action: "BAN",
        reason: "Reason",
      }),
    /Invalid site ban/,
  );
  assert.throws(
    () =>
      parseModerationGrantUpdate({
        userId: "user_123",
        site: "TCGREC",
        action: "SET",
        level: "OWNER",
      }),
    /Invalid moderation grant/,
  );
});

test("validates capability-specific TCGRec bans", () => {
  assert.deepEqual(
    parseFeatureBanUpdate({
      userId: "user_123",
      feature: "SELL_MARKETPLACE",
      action: "BAN",
      reason: " Fraud review ",
      expiresAt: "2026-12-01T00:00:00.000Z",
    }),
    {
      userId: "user_123",
      feature: "SELL_MARKETPLACE",
      action: "BAN",
      reason: "Fraud review",
      expiresAt: new Date("2026-12-01T00:00:00.000Z"),
    },
  );
  assert.throws(
    () =>
      parseFeatureBanUpdate({
        userId: "user_123",
        feature: "UNKNOWN",
        action: "BAN",
        reason: "Reason",
      }),
    /Invalid feature ban/,
  );
});

test("validates user administration changes", () => {
  assert.deepEqual(
    parseUserUpdate({
      userId: "user_123",
      operation: "set-role",
      value: "MODERATOR",
    }),
    { userId: "user_123", operation: "set-role", value: "MODERATOR" },
  );
  assert.deepEqual(
    parseUserUpdate({
      userId: "user_123",
      operation: "set-badges",
      value: "VERIFIED_JUDGE,APPROVED_CREATOR",
    }),
    {
      userId: "user_123",
      operation: "set-badges",
      value: "VERIFIED_JUDGE,APPROVED_CREATOR",
    },
  );
  assert.throws(
    () =>
      parseUserUpdate({
        userId: "user_123",
        operation: "set-role",
        value: "OWNER",
      }),
    /Invalid user administration request/,
  );
});

test("validates contact workflow updates and trims internal notes", () => {
  assert.deepEqual(
    parseContactUpdate({
      id: "contact_123",
      status: "RESOLVED",
      note: "  Handled by email. ",
    }),
    { id: "contact_123", status: "RESOLVED", note: "Handled by email." },
  );
  assert.throws(
    () => parseContactUpdate({ id: "contact_123", status: "DELETED" }),
    /Invalid contact update/,
  );
});

test("sanitizes editable public site configuration", () => {
  assert.deepEqual(
    parseSiteConfig({
      announcementEnabled: "on",
      announcementMessage: "  Scheduled maintenance at 10 PM. ",
      announcementTone: "warning",
      announcementLinkLabel: "Status page",
      announcementLinkUrl: "https://status.tcgrec.app",
      navigationMenus: JSON.stringify([
        {
          id: "browse",
          label: "Browse",
          href: "/{game}/cards",
          scope: "game",
          groups: [
            {
              id: "cards",
              kind: "links",
              title: "Cards",
              items: [
                {
                  id: "search",
                  kind: "link",
                  label: "Search",
                  href: "/{game}/cards",
                },
              ],
            },
          ],
        },
      ]),
    }),
    {
      announcementEnabled: true,
      announcementMessage: "Scheduled maintenance at 10 PM.",
      announcementTone: "warning",
      announcementLinkLabel: "Status page",
      announcementLinkUrl: "https://status.tcgrec.app/",
      homepageHeroCards: [],
      navigationMenus: [
        {
          id: "browse",
          label: "Browse",
          href: "/{game}/cards",
          scope: "game",
          gameSlugs: [],
          groups: [
            {
              id: "cards",
              kind: "links",
              title: "Cards",
              description: "",
              href: "",
              ctaLabel: "",
              imageUrl: "",
              items: [
                {
                  id: "search",
                  kind: "link",
                  label: "Search",
                  href: "/{game}/cards",
                  description: "",
                  children: [],
                },
              ],
            },
          ],
        },
      ],
    },
  );

  assert.deepEqual(
    parseSiteConfig({
      announcementTone: "info",
      navigationMenus: "[]",
      homepageHeroCards: JSON.stringify([
        {
          id: "card_1",
          name: "Sol Ring",
          imageUrl: "https://cards.example.com/sol-ring.jpg",
        },
      ]),
    }).homepageHeroCards,
    [
      {
        id: "card_1",
        name: "Sol Ring",
        imageUrl: "https://cards.example.com/sol-ring.jpg",
      },
    ],
  );

  assert.throws(
    () =>
      parseSiteConfig({
        announcementTone: "info",
        navigationMenus: "[]",
        homepageHeroCards: JSON.stringify([
          {
            id: "card_1",
            name: "Unsafe",
            imageUrl: "javascript:alert(1)",
          },
        ]),
      }),
    /Hero card image must be a secure browser URL/,
  );

  assert.throws(
    () =>
      parseSiteConfig({
        announcementEnabled: "on",
        announcementMessage: "Unsafe link",
        announcementTone: "info",
        announcementLinkUrl: "javascript:alert(1)",
        navigationMenus: "[]",
      }),
    /Invalid site configuration/,
  );

  assert.throws(
    () =>
      parseSiteConfig({
        announcementTone: "info",
        navigationMenus: JSON.stringify([
          {
            id: "external",
            label: "External",
            scope: "always",
            groups: [
              {
                id: "links",
                kind: "links",
                title: "Links",
                items: [
                  {
                    id: "seller",
                    kind: "link",
                    label: "Seller",
                    href: "https://seller.example.com",
                  },
                ],
              },
            ],
          },
        ]),
      }),
    /Invalid navigation configuration/,
  );
});
