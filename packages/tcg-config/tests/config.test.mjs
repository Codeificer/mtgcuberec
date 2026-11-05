import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_TCG_SITE_CONFIG,
  DEFAULT_TCG_NAVIGATION_MENUS,
  TCG_AD_SLOTS,
  TCG_HOMEPAGE_HERO_CARD_SLOTS,
  TCG_SHOP_AD_TEMPLATES,
  TCG_SITE_CONFIG_KEY,
  isTcgAdSlotKey,
  normalizeTcgImageAd,
  normalizeTcgHeroCards,
  normalizeTcgSiteConfig,
  parseTcgNavigationMenus,
} from "../src/index.mjs";

test("exports the stable TCGRec setting key and safe disabled defaults", () => {
  assert.equal(TCG_SITE_CONFIG_KEY, "tcgrec.site-config");
  assert.equal(DEFAULT_TCG_SITE_CONFIG.announcementEnabled, false);
  assert.deepEqual(DEFAULT_TCG_SITE_CONFIG.homepageHeroCards, []);
});

test("normalizes browser-safe homepage hero card overlays", () => {
  assert.equal(TCG_HOMEPAGE_HERO_CARD_SLOTS, 3);
  assert.deepEqual(
    normalizeTcgHeroCards([
      {
        id: "card_1",
        name: " Sol Ring ",
        imageUrl: "https://cards.example.com/sol-ring.jpg",
      },
      {
        id: "card_2",
        name: "Black Lotus",
        imageUrl: "/images/cards/black-lotus.webp",
      },
    ]),
    [
      {
        id: "card_1",
        name: "Sol Ring",
        imageUrl: "https://cards.example.com/sol-ring.jpg",
      },
      {
        id: "card_2",
        name: "Black Lotus",
        imageUrl: "/images/cards/black-lotus.webp",
      },
    ],
  );
  assert.deepEqual(
    normalizeTcgHeroCards([
      { id: "same", name: "One", imageUrl: "https://cards.example.com/1.jpg" },
      { id: "same", name: "Two", imageUrl: "https://cards.example.com/2.jpg" },
    ]),
    [],
  );
});

test("keeps homepage hero cards when the announcement is disabled", () => {
  const homepageHeroCards = [
    {
      id: "card_1",
      name: "Sol Ring",
      imageUrl: "https://cards.example.com/sol-ring.jpg",
    },
  ];
  assert.deepEqual(normalizeTcgSiteConfig({ homepageHeroCards }), {
    ...DEFAULT_TCG_SITE_CONFIG,
    homepageHeroCards,
  });
});

test("registers stable advertising slot keys shared by the public and admin apps", () => {
  assert.deepEqual(
    TCG_AD_SLOTS.map((slot) => slot.key),
    ["tcgrec_homepage_banner"],
  );
  assert.equal(isTcgAdSlotKey("tcgrec_homepage_banner"), true);
  assert.equal(isTcgAdSlotKey("homepage_banner"), false);
});

test("normalizes only active, browser-safe TCGRec image ads", () => {
  assert.deepEqual(
    normalizeTcgImageAd({
      id: "ad_123",
      name: "Sponsor",
      adType: "custom_image",
      imageUrl: "https://cdn.example.com/banner.png",
      linkUrl: "/shop",
      altText: "Sponsor banner",
      creative: null,
      isActive: true,
    }),
    {
      id: "ad_123",
      name: "Sponsor",
      imageUrl: "https://cdn.example.com/banner.png",
      linkUrl: "/shop",
      altText: "Sponsor banner",
      creative: null,
    },
  );
  assert.equal(
    normalizeTcgImageAd({
      id: "bad",
      name: "Unsafe",
      adType: "custom_image",
      imageUrl: "javascript:alert(1)",
      isActive: true,
    }),
    null,
  );
  assert.equal(
    normalizeTcgImageAd({
      id: "paused",
      name: "Paused",
      adType: "custom_image",
      imageUrl: "/ads/paused.webp",
      isActive: false,
    }),
    null,
  );
});

test("normalizes every registered shop-card ad template", () => {
  assert.deepEqual(
    TCG_SHOP_AD_TEMPLATES.map(({ key, mediaKind, minItems, maxItems }) => ({
      key,
      mediaKind,
      minItems,
      maxItems,
    })),
    [
      {
        key: "single-spotlight",
        mediaKind: "cards",
        minItems: 1,
        maxItems: 1,
      },
      {
        key: "two-card-duo",
        mediaKind: "cards",
        minItems: 2,
        maxItems: 2,
      },
      {
        key: "three-card-fan",
        mediaKind: "cards",
        minItems: 3,
        maxItems: 3,
      },
      {
        key: "featured-trio",
        mediaKind: "cards",
        minItems: 3,
        maxItems: 3,
      },
      {
        key: "four-card-stack",
        mediaKind: "cards",
        minItems: 4,
        maxItems: 4,
      },
      {
        key: "four-card-shelf",
        mediaKind: "cards",
        minItems: 4,
        maxItems: 4,
      },
      {
        key: "five-card-arc",
        mediaKind: "cards",
        minItems: 5,
        maxItems: 5,
      },
      {
        key: "six-card-grid",
        mediaKind: "cards",
        minItems: 6,
        maxItems: 6,
      },
      {
        key: "product-gallery",
        mediaKind: "products",
        minItems: 1,
        maxItems: 3,
      },
      {
        key: "product-spotlight",
        mediaKind: "products",
        minItems: 1,
        maxItems: 1,
      },
      {
        key: "product-mosaic",
        mediaKind: "products",
        minItems: 3,
        maxItems: 3,
      },
    ],
  );
  for (const template of TCG_SHOP_AD_TEMPLATES) {
    const ad = normalizeTcgImageAd({
      id: `ad_${template.key}`,
      name: template.label,
      adType: "shop_cards",
      linkUrl: "https://shop.example.com/singles",
      altText: `Shop ${template.label}`,
      isActive: true,
      creativeData: {
        kind: "shop-showcase",
        template: template.key,
        shopName: "Example Cards",
        logoUrl: "https://shop.example.com/logo.png",
        headline: "Find the card your deck needs.",
        items: Array.from({ length: template.minItems }, (_, index) => ({
          id: `card_${index}`,
          name: `Card ${index}`,
          imageUrl: `https://cards.example.com/${index}.jpg`,
        })),
      },
    });
    assert.equal(ad?.creative?.template, template.key);
    assert.equal(ad?.creative?.mediaKind, template.mediaKind);
    assert.equal(ad?.creative?.items.length, template.minItems);
  }
});

test("keeps legacy saved card showcases compatible", () => {
  const ad = normalizeTcgImageAd({
    id: "ad_legacy",
    name: "Legacy card ad",
    adType: "shop_cards",
    linkUrl: "https://shop.example.com/singles",
    isActive: true,
    creativeData: {
      kind: "shop-card-showcase",
      template: "single-spotlight",
      shopName: "Example Cards",
      logoUrl: "https://shop.example.com/logo.png",
      headline: "A classic saved creative.",
      cards: [
        {
          id: "card_legacy",
          name: "Legacy Card",
          imageUrl: "https://cards.example.com/legacy.jpg",
        },
      ],
    },
  });

  assert.equal(ad?.creative?.kind, "shop-showcase");
  assert.equal(ad?.creative?.items[0]?.id, "card_legacy");
});

test("rejects incomplete shop-card ads", () => {
  assert.equal(
    normalizeTcgImageAd({
      id: "ad_bad",
      name: "Missing cards",
      adType: "shop_cards",
      linkUrl: "https://shop.example.com",
      isActive: true,
      creativeData: {
        kind: "shop-card-showcase",
        template: "three-card-fan",
        shopName: "Example Cards",
        logoUrl: "https://shop.example.com/logo.png",
        headline: "Find your next card.",
        cards: [],
      },
    }),
    null,
  );
});

test("normalizes a complete public announcement", () => {
  assert.deepEqual(
    normalizeTcgSiteConfig({
      announcementEnabled: true,
      announcementMessage: " Planned maintenance tonight. ",
      announcementTone: "warning",
      announcementLinkLabel: "Status",
      announcementLinkUrl: "/status",
    }),
    {
      announcementEnabled: true,
      announcementMessage: "Planned maintenance tonight.",
      announcementTone: "warning",
      announcementLinkLabel: "Status",
      announcementLinkUrl: "/status",
      homepageHeroCards: [],
      navigationMenus: DEFAULT_TCG_NAVIGATION_MENUS,
    },
  );
});

test("ships complete game-aware and neutral navigation defaults", () => {
  assert.deepEqual(
    DEFAULT_TCG_NAVIGATION_MENUS.map(({ id }) => id),
    [
      "discover",
      "discover-magic",
      "build",
      "shop-sell",
      "learn-community",
      "explore-neutral",
      "tools-neutral",
      "marketplace-neutral",
    ],
  );

  const hrefs = [];
  const collectItems = (items) => {
    for (const item of items) {
      if (item.href) hrefs.push(item.href);
      collectItems(item.children);
    }
  };
  for (const menu of DEFAULT_TCG_NAVIGATION_MENUS) {
    if (menu.href) hrefs.push(menu.href);
    for (const group of menu.groups) {
      if (group.href) hrefs.push(group.href);
      collectItems(group.items);
    }
  }

  for (const expected of [
    "/{game}/cards/advanced",
    "/{game}/deck-builder",
    "/{game}/shop/mass-entry",
    "/magic-the-gathering/sets",
    "/magic-the-gathering/releases/upcoming",
    "/shop/sellers",
    "/sell/inventory",
    "/sell/coupons",
    "/help",
  ]) {
    assert.ok(
      hrefs.includes(expected),
      `missing reviewed navigation path ${expected}`,
    );
  }
  assert.equal(
    hrefs.some((href) => href.includes("/gear")),
    false,
  );
  assert.equal(
    hrefs.some((href) => href.includes(":3001")),
    false,
  );
});

test("rejects unsafe and incomplete announcement links", () => {
  assert.deepEqual(
    normalizeTcgSiteConfig({
      announcementEnabled: true,
      announcementMessage: "This message is long enough.",
      announcementTone: "info",
      announcementLinkLabel: "Open",
      announcementLinkUrl: "javascript:alert(1)",
    }),
    DEFAULT_TCG_SITE_CONFIG,
  );
});

test("accepts typed, nested, internal-only navigation menus", () => {
  const menus = parseTcgNavigationMenus([
    {
      id: "cards",
      label: "Cards",
      href: "/{game}/cards",
      scope: "game",
      gameSlugs: ["magic-the-gathering"],
      groups: [
        {
          id: "find-cards",
          kind: "links",
          title: "Find cards",
          items: [
            {
              id: "search",
              kind: "link",
              label: "Search",
              href: "/{game}/cards",
              children: [
                {
                  id: "sets",
                  kind: "link",
                  label: "Browse sets",
                  href: "/{game}/cards/sets",
                },
              ],
            },
          ],
        },
      ],
    },
  ]);

  assert.equal(
    menus[0].groups[0].items[0].children[0].href,
    "/{game}/cards/sets",
  );
  assert.equal(menus[0].groups[0].items[0].description, "");
});

test("rejects external navigation destinations and excessive depth", () => {
  assert.throws(
    () =>
      parseTcgNavigationMenus([
        {
          id: "cards",
          label: "Cards",
          scope: "always",
          groups: [
            {
              id: "links",
              kind: "links",
              title: "Links",
              items: [
                {
                  id: "bad",
                  kind: "link",
                  label: "Bad",
                  href: "https://example.com/cards",
                },
              ],
            },
          ],
        },
      ]),
    /internal TCGRec path/,
  );

  assert.throws(
    () =>
      parseTcgNavigationMenus([
        {
          id: "cards",
          label: "Cards",
          scope: "always",
          groups: [
            {
              id: "links",
              kind: "links",
              title: "Links",
              items: [
                {
                  id: "one",
                  kind: "text",
                  label: "One",
                  children: [
                    {
                      id: "two",
                      kind: "text",
                      label: "Two",
                      children: [
                        {
                          id: "three",
                          kind: "text",
                          label: "Three",
                          children: [
                            { id: "four", kind: "text", label: "Four" },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]),
    /maximum menu depth/,
  );

  assert.throws(
    () =>
      parseTcgNavigationMenus([
        {
          id: "promo",
          label: "Promo",
          scope: "always",
          groups: [
            {
              id: "promo-art",
              kind: "promo",
              title: "Promo",
              href: "/cards",
              ctaLabel: "Browse",
              imageUrl:
                '/image.png");background:url(https://example.com/image.png',
            },
          ],
        },
      ]),
    /internal TCGRec path/,
  );
});
