export const TCG_SITE_CONFIG_KEY = "tcgrec.site-config";

export const TCG_HOMEPAGE_HERO_CARD_SLOTS = 3;

export const TCG_AD_SLOTS = Object.freeze([
  Object.freeze({
    key: "tcgrec_homepage_banner",
    label: "Homepage banner",
    description: "Wide banner immediately below the TCGRec homepage hero.",
  }),
]);

export const TCG_SHOP_AD_TEMPLATES = Object.freeze([
  Object.freeze({
    key: "single-spotlight",
    label: "Single-card spotlight",
    description: "One oversized card with a bold shop message.",
    mediaKind: "cards",
    minItems: 1,
    maxItems: 1,
  }),
  Object.freeze({
    key: "two-card-duo",
    label: "Two-card duo",
    description: "Two featured cards share the stage side by side.",
    mediaKind: "cards",
    minItems: 2,
    maxItems: 2,
  }),
  Object.freeze({
    key: "three-card-fan",
    label: "Three-card fan",
    description: "Three overlapping cards for a high-energy feature.",
    mediaKind: "cards",
    minItems: 3,
    maxItems: 3,
  }),
  Object.freeze({
    key: "featured-trio",
    label: "Featured trio",
    description: "One hero card leads two supporting picks.",
    mediaKind: "cards",
    minItems: 3,
    maxItems: 3,
  }),
  Object.freeze({
    key: "four-card-stack",
    label: "Four-card stack",
    description: "A layered stack with a collectible, tactile feel.",
    mediaKind: "cards",
    minItems: 4,
    maxItems: 4,
  }),
  Object.freeze({
    key: "four-card-shelf",
    label: "Four-card shelf",
    description: "Four clean card slots for a broader shop assortment.",
    mediaKind: "cards",
    minItems: 4,
    maxItems: 4,
  }),
  Object.freeze({
    key: "five-card-arc",
    label: "Five-card arc",
    description: "Five cards sweep across the banner in a gentle arc.",
    mediaKind: "cards",
    minItems: 5,
    maxItems: 5,
  }),
  Object.freeze({
    key: "six-card-grid",
    label: "Six-card grid",
    description: "A compact two-row wall for a wide selection.",
    mediaKind: "cards",
    minItems: 6,
    maxItems: 6,
  }),
  Object.freeze({
    key: "product-gallery",
    label: "Product gallery",
    description: "Show one to three sealed products, accessories, or supplies.",
    mediaKind: "products",
    minItems: 1,
    maxItems: 3,
  }),
  Object.freeze({
    key: "product-spotlight",
    label: "Product spotlight",
    description: "Give one sealed product, accessory, or supply center stage.",
    mediaKind: "products",
    minItems: 1,
    maxItems: 1,
  }),
  Object.freeze({
    key: "product-mosaic",
    label: "Product mosaic",
    description: "Pair one hero product with two supporting products.",
    mediaKind: "products",
    minItems: 3,
    maxItems: 3,
  }),
]);

const tcgAdSlotKeys = new Set(TCG_AD_SLOTS.map((slot) => slot.key));

export function isTcgAdSlotKey(value) {
  return typeof value === "string" && tcgAdSlotKeys.has(value);
}

function safeAdUrl(value, allowInternal) {
  if (typeof value !== "string") return "";
  const candidate = value.trim();
  if (!candidate) return "";
  if (
    allowInternal &&
    candidate.startsWith("/") &&
    !candidate.startsWith("//")
  ) {
    return candidate;
  }
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export function normalizeTcgImageAd(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (value.isActive !== true) return null;
  const id = typeof value.id === "string" ? value.id.trim() : "";
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (!id || !name) return null;
  const rawLinkUrl =
    typeof value.linkUrl === "string" ? value.linkUrl.trim() : "";
  const linkUrl = safeAdUrl(rawLinkUrl, true);
  if (rawLinkUrl && !linkUrl) return null;
  const altText =
    typeof value.altText === "string" && value.altText.trim()
      ? value.altText.trim().slice(0, 240)
      : name;

  if (value.adType === "custom_image") {
    const imageUrl = safeAdUrl(value.imageUrl, true);
    if (!imageUrl) return null;
    return { id, name, imageUrl, linkUrl, altText, creative: null };
  }

  if (value.adType !== "shop_cards" || !linkUrl) return null;
  const rawCreative = value.creativeData;
  if (
    !rawCreative ||
    typeof rawCreative !== "object" ||
    Array.isArray(rawCreative) ||
    !["shop-card-showcase", "shop-showcase"].includes(rawCreative.kind)
  ) {
    return null;
  }
  const template = TCG_SHOP_AD_TEMPLATES.find(
    (candidate) => candidate.key === rawCreative.template,
  );
  const shopName =
    typeof rawCreative.shopName === "string" ? rawCreative.shopName.trim() : "";
  const logoUrl = safeAdUrl(rawCreative.logoUrl, true);
  const headline =
    typeof rawCreative.headline === "string"
      ? rawCreative.headline.trim().slice(0, 100)
      : "";
  if (!template || !shopName || shopName.length > 80 || !logoUrl || !headline) {
    return null;
  }
  const rawItems = Array.isArray(rawCreative.items)
    ? rawCreative.items
    : rawCreative.cards;
  const items = Array.isArray(rawItems)
    ? rawItems.flatMap((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return [];
        const itemId = typeof item.id === "string" ? item.id.trim() : "";
        const itemName = typeof item.name === "string" ? item.name.trim() : "";
        const itemImageUrl = safeAdUrl(item.imageUrl, true);
        return itemId && itemName && itemName.length <= 120 && itemImageUrl
          ? [{ id: itemId, name: itemName, imageUrl: itemImageUrl }]
          : [];
      })
    : [];
  if (
    items.length < template.minItems ||
    items.length > template.maxItems ||
    new Set(items.map((item) => item.id)).size !== items.length
  ) {
    return null;
  }
  return {
    id,
    name,
    imageUrl: "",
    linkUrl,
    altText,
    creative: {
      kind: "shop-showcase",
      template: template.key,
      mediaKind: template.mediaKind,
      shopName,
      logoUrl,
      headline,
      items,
    },
  };
}

export function normalizeTcgHeroCards(value) {
  if (!Array.isArray(value)) return [];
  const cards = value.slice(0, TCG_HOMEPAGE_HERO_CARD_SLOTS).flatMap((card) => {
    if (!card || typeof card !== "object" || Array.isArray(card)) return [];
    const id = typeof card.id === "string" ? card.id.trim() : "";
    const name = typeof card.name === "string" ? card.name.trim() : "";
    const imageUrl = safeAdUrl(card.imageUrl, true);
    return id && id.length <= 128 && name && name.length <= 120 && imageUrl
      ? [{ id, name, imageUrl }]
      : [];
  });
  return new Set(cards.map((card) => card.id)).size === cards.length
    ? cards
    : [];
}

const tones = new Set(["info", "success", "warning"]);
const menuScopes = new Set(["game", "neutral", "always"]);
const groupKinds = new Set(["links", "actions", "promo"]);
const itemKinds = new Set(["link", "button", "text", "divider"]);
const identifierPattern = /^[a-z0-9][a-z0-9-]{0,47}$/;

function boundedText(value, label, maximum, required = false) {
  const result = typeof value === "string" ? value.trim() : "";
  if (required && !result) throw new TypeError(`${label} is required.`);
  if (result.length > maximum)
    throw new TypeError(`${label} must be ${maximum} characters or fewer.`);
  return result;
}

function safeAnnouncementLink(value) {
  if (typeof value !== "string" || !value) return "";
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function internalLink(value, label, required = false, allowGameToken = true) {
  const result = boundedText(value, label, 240, required);
  if (!result) return "";
  const withoutGameToken = allowGameToken
    ? result.replaceAll("{game}", "")
    : result;
  if (
    !result.startsWith("/") ||
    result.startsWith("//") ||
    /[\\\n\r"'()]/.test(result) ||
    /[{}]/.test(withoutGameToken)
  ) {
    throw new TypeError(`${label} must be an internal TCGRec path.`);
  }
  return result;
}

function imagePath(value, label) {
  const result = internalLink(value, label, false, false);
  if (result && !/\.(avif|gif|jpe?g|png|webp)(?:\?.*)?$/i.test(result)) {
    throw new TypeError(`${label} must point to an image.`);
  }
  return result;
}

function identifier(value, label) {
  const result = boundedText(value, label, 48, true);
  if (!identifierPattern.test(result)) {
    throw new TypeError(
      `${label} must contain only lowercase letters, numbers, and hyphens.`,
    );
  }
  return result;
}

function uniqueIdentifiers(values, label) {
  const seen = new Set();
  for (const value of values) {
    if (seen.has(value.id)) throw new TypeError(`${label} IDs must be unique.`);
    seen.add(value.id);
  }
  return values;
}

function parseItem(value, path, depth = 0) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${path} must be an object.`);
  }
  const kind = itemKinds.has(value.kind) ? value.kind : "link";
  const label = boundedText(
    value.label,
    `${path} label`,
    80,
    kind !== "divider",
  );
  const href =
    kind === "link" || kind === "button"
      ? internalLink(value.href, `${path} link`, true)
      : "";
  const description = boundedText(
    value.description,
    `${path} description`,
    180,
  );
  const rawChildren = Array.isArray(value.children) ? value.children : [];
  if (rawChildren.length > 8)
    throw new TypeError(`${path} may have at most 8 child items.`);
  if (depth >= 2 && rawChildren.length)
    throw new TypeError(`${path} exceeds the maximum menu depth.`);
  const children = uniqueIdentifiers(
    rawChildren.map((child, index) =>
      parseItem(child, `${path} child ${index + 1}`, depth + 1),
    ),
    `${path} child`,
  );
  return {
    id: identifier(value.id, `${path} ID`),
    kind,
    label,
    href,
    description,
    children,
  };
}

function parseGroup(value, path) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${path} must be an object.`);
  }
  const kind = groupKinds.has(value.kind) ? value.kind : "links";
  const title = boundedText(value.title, `${path} title`, 80, true);
  const description = boundedText(
    value.description,
    `${path} description`,
    180,
  );
  const href = internalLink(value.href, `${path} link`, kind === "promo");
  const ctaLabel = boundedText(
    value.ctaLabel,
    `${path} call-to-action label`,
    60,
    kind === "promo",
  );
  const imageUrl = imagePath(value.imageUrl, `${path} image`);
  const rawItems = Array.isArray(value.items) ? value.items : [];
  if (rawItems.length > 12)
    throw new TypeError(`${path} may have at most 12 items.`);
  const items = uniqueIdentifiers(
    rawItems.map((item, index) => parseItem(item, `${path} item ${index + 1}`)),
    `${path} item`,
  );
  return {
    id: identifier(value.id, `${path} ID`),
    kind,
    title,
    description,
    href,
    ctaLabel,
    imageUrl,
    items,
  };
}

function parseMenu(value, index) {
  const path = `Menu ${index + 1}`;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${path} must be an object.`);
  }
  const scope = menuScopes.has(value.scope) ? value.scope : "game";
  const rawGameSlugs = Array.isArray(value.gameSlugs) ? value.gameSlugs : [];
  if (rawGameSlugs.length > 12)
    throw new TypeError(`${path} may target at most 12 games.`);
  const gameSlugs = [
    ...new Set(
      rawGameSlugs.map((slug, gameIndex) =>
        identifier(slug, `${path} game ${gameIndex + 1}`),
      ),
    ),
  ];
  const rawGroups = Array.isArray(value.groups) ? value.groups : [];
  if (rawGroups.length > 8)
    throw new TypeError(`${path} may have at most 8 sections.`);
  const groups = uniqueIdentifiers(
    rawGroups.map((group, groupIndex) =>
      parseGroup(group, `${path} section ${groupIndex + 1}`),
    ),
    `${path} section`,
  );
  return {
    id: identifier(value.id, `${path} ID`),
    label: boundedText(value.label, `${path} label`, 60, true),
    href: internalLink(value.href, `${path} link`),
    scope,
    gameSlugs,
    groups,
  };
}

export function parseTcgNavigationMenus(value) {
  if (!Array.isArray(value))
    throw new TypeError("Navigation menus must be an array.");
  if (value.length > 8)
    throw new TypeError("Navigation may have at most 8 menus.");
  return uniqueIdentifiers(value.map(parseMenu), "Menu");
}

export const DEFAULT_TCG_NAVIGATION_MENUS = Object.freeze(
  parseTcgNavigationMenus([
    {
      id: "discover",
      label: "Discover",
      href: "/{game}",
      scope: "game",
      gameSlugs: [
        "pokemon-tcg",
        "one-piece-card-game",
        "dragon-ball-super",
        "lorcana",
        "star-wars-unlimited",
      ],
      groups: [
        {
          id: "game-start",
          kind: "links",
          title: "Start with {shortGame}",
          description:
            "Move from the game overview into the tools you use most.",
          items: [
            {
              id: "game-overview",
              kind: "link",
              label: "{gameName} overview",
              href: "/{game}",
              description: "Formats, features, and a quick introduction.",
            },
            {
              id: "card-search",
              kind: "link",
              label: "Card search",
              href: "/{game}/cards",
              description: "Find cards by name and game-specific details.",
              children: [
                {
                  id: "advanced-search",
                  kind: "link",
                  label: "Advanced search",
                  href: "/{game}/cards/advanced",
                },
              ],
            },
            {
              id: "recommendations",
              kind: "link",
              label: "Recommendations",
              href: "/{game}/recommendations",
              description: "Discover upgrades and alternatives for your list.",
            },
          ],
        },
        {
          id: "game-discovery-actions",
          kind: "actions",
          title: "Keep exploring",
          items: [
            {
              id: "browse-articles",
              kind: "button",
              label: "Read {shortGame} articles",
              href: "/{game}/articles",
            },
            {
              id: "browse-shop",
              kind: "button",
              label: "Browse the shop",
              href: "/{game}/shop",
            },
          ],
        },
      ],
    },
    {
      id: "discover-magic",
      label: "Discover",
      href: "/magic-the-gathering",
      scope: "game",
      gameSlugs: ["magic-the-gathering"],
      groups: [
        {
          id: "magic-cards",
          kind: "links",
          title: "Magic cards",
          description: "Search the catalog or browse Magic by release.",
          items: [
            {
              id: "magic-overview",
              kind: "link",
              label: "Magic overview",
              href: "/magic-the-gathering",
            },
            {
              id: "magic-card-search",
              kind: "link",
              label: "Search Magic cards",
              href: "/magic-the-gathering/cards",
              children: [
                {
                  id: "magic-advanced-search",
                  kind: "link",
                  label: "Advanced search",
                  href: "/magic-the-gathering/cards/advanced",
                },
              ],
            },
            {
              id: "magic-sets",
              kind: "link",
              label: "Browse sets",
              href: "/magic-the-gathering/sets",
              children: [
                {
                  id: "magic-new-releases",
                  kind: "link",
                  label: "New releases",
                  href: "/magic-the-gathering/releases/new",
                },
                {
                  id: "magic-upcoming-releases",
                  kind: "link",
                  label: "Upcoming releases",
                  href: "/magic-the-gathering/releases/upcoming",
                },
              ],
            },
          ],
        },
        {
          id: "magic-discovery-actions",
          kind: "actions",
          title: "Find your next card",
          items: [
            {
              id: "magic-recommendations",
              kind: "button",
              label: "Get recommendations",
              href: "/magic-the-gathering/recommendations",
            },
            {
              id: "magic-shop",
              kind: "button",
              label: "Shop Magic",
              href: "/magic-the-gathering/shop",
            },
          ],
        },
      ],
    },
    {
      id: "build",
      label: "Build",
      href: "/{game}/deck-builder",
      scope: "game",
      groups: [
        {
          id: "build-tools",
          kind: "links",
          title: "Deck tools",
          description: "Turn a card list into a focused plan.",
          items: [
            {
              id: "deck-builder",
              kind: "link",
              label: "Deck builder",
              href: "/{game}/deck-builder",
              description: "Paste or import a list and keep your work locally.",
            },
            {
              id: "deck-recommendations",
              kind: "link",
              label: "Deck recommendations",
              href: "/{game}/recommendations",
              description: "Compare upgrades that fit your strategy.",
            },
            {
              id: "build-card-search",
              kind: "link",
              label: "Find cards",
              href: "/{game}/cards",
            },
            {
              id: "build-shopping-list",
              kind: "link",
              label: "Shopping list",
              href: "/{game}/shopping-list",
              description: "Collect wants and compare estimated totals.",
            },
          ],
        },
        {
          id: "build-promo",
          kind: "promo",
          title: "Build with a plan",
          description:
            "Start with a deck list, then find cards that support how you want to play.",
          href: "/{game}/deck-builder",
          ctaLabel: "Open deck builder",
        },
      ],
    },
    {
      id: "shop-sell",
      label: "Shop & sell",
      href: "/{game}/shop",
      scope: "game",
      groups: [
        {
          id: "shop-game",
          kind: "links",
          title: "Shop {shortGame}",
          items: [
            {
              id: "shop-cards",
              kind: "link",
              label: "Browse the shop",
              href: "/{game}/shop",
              description: "Find cards and accessories for {gameName}.",
            },
            {
              id: "mass-entry",
              kind: "link",
              label: "Mass entry",
              href: "/{game}/shop/mass-entry",
              description: "Search a longer want list in one pass.",
            },
            {
              id: "seller-directory",
              kind: "link",
              label: "Seller directory",
              href: "/shop/sellers",
            },
            {
              id: "gift-cards",
              kind: "link",
              label: "Gift cards",
              href: "/gift-cards",
            },
          ],
        },
        {
          id: "sell-cards",
          kind: "links",
          title: "Sell cards",
          items: [
            {
              id: "start-selling",
              kind: "link",
              label: "Start selling",
              href: "/sell",
              children: [
                {
                  id: "seller-guide",
                  kind: "link",
                  label: "Seller guide",
                  href: "/sell/guide",
                },
              ],
            },
            {
              id: "seller-inventory",
              kind: "link",
              label: "Inventory",
              href: "/sell/inventory",
              children: [
                {
                  id: "add-card-inventory",
                  kind: "link",
                  label: "Add cards",
                  href: "/sell/inventory/add",
                },
                {
                  id: "import-inventory",
                  kind: "link",
                  label: "Import inventory",
                  href: "/sell/import",
                },
              ],
            },
            {
              id: "seller-orders",
              kind: "link",
              label: "Orders",
              href: "/sell/orders",
            },
            {
              id: "seller-listings",
              kind: "link",
              label: "Listings",
              href: "/sell/listings",
            },
            {
              id: "seller-analytics",
              kind: "link",
              label: "Seller insights",
              href: "/sell/analytics",
            },
            {
              id: "seller-coupons",
              kind: "link",
              label: "Coupons",
              href: "/sell/coupons",
            },
          ],
        },
        {
          id: "shop-actions",
          kind: "actions",
          title: "Quick actions",
          items: [
            {
              id: "open-shopping-list",
              kind: "button",
              label: "Shopping list",
              href: "/{game}/shopping-list",
            },
            {
              id: "open-seller-workspace",
              kind: "button",
              label: "Seller workspace",
              href: "/sell",
            },
          ],
        },
      ],
    },
    {
      id: "learn-community",
      label: "Learn & community",
      href: "/{game}/articles",
      scope: "game",
      groups: [
        {
          id: "learn-game",
          kind: "links",
          title: "Learn {shortGame}",
          items: [
            {
              id: "strategy-articles",
              kind: "link",
              label: "Articles and guides",
              href: "/{game}/articles",
            },
            {
              id: "learn-deck-building",
              kind: "link",
              label: "Deck building",
              href: "/{game}/deck-builder",
            },
            {
              id: "learn-recommendations",
              kind: "link",
              label: "Card recommendations",
              href: "/{game}/recommendations",
            },
          ],
        },
        {
          id: "community-support",
          kind: "links",
          title: "Community and support",
          items: [
            {
              id: "community",
              kind: "link",
              label: "Community",
              href: "/community",
            },
            {
              id: "help-center",
              kind: "link",
              label: "Help center",
              href: "/help",
            },
            {
              id: "contact-us",
              kind: "link",
              label: "Contact us",
              href: "/contact",
            },
          ],
        },
        {
          id: "learn-promo",
          kind: "promo",
          title: "Play smarter",
          description:
            "Find cards that fit your deck and the way you want to play.",
          href: "/{game}/recommendations",
          ctaLabel: "Get recommendations",
        },
      ],
    },
    {
      id: "explore-neutral",
      label: "Explore",
      href: "/discover",
      scope: "neutral",
      groups: [
        {
          id: "choose-game",
          kind: "links",
          title: "Find your game",
          items: [
            {
              id: "game-directory",
              kind: "link",
              label: "All supported games",
              href: "/games",
            },
            {
              id: "discovery-feed",
              kind: "link",
              label: "Discovery feed",
              href: "/discover",
            },
            {
              id: "neutral-articles",
              kind: "link",
              label: "Latest articles",
              href: "/articles",
            },
          ],
        },
        {
          id: "popular-games",
          kind: "links",
          title: "Popular games",
          items: [
            {
              id: "explore-magic",
              kind: "link",
              label: "Magic: The Gathering",
              href: "/magic-the-gathering",
            },
            {
              id: "explore-pokemon",
              kind: "link",
              label: "Pokémon TCG",
              href: "/pokemon-tcg",
            },
            {
              id: "explore-one-piece",
              kind: "link",
              label: "One Piece Card Game",
              href: "/one-piece-card-game",
            },
            {
              id: "explore-lorcana",
              kind: "link",
              label: "Disney Lorcana",
              href: "/lorcana",
            },
          ],
        },
      ],
    },
    {
      id: "tools-neutral",
      label: "Cards & decks",
      href: "/cards",
      scope: "neutral",
      groups: [
        {
          id: "neutral-card-tools",
          kind: "links",
          title: "Card tools",
          items: [
            {
              id: "neutral-card-search",
              kind: "link",
              label: "Card search",
              href: "/cards",
              children: [
                {
                  id: "neutral-advanced-search",
                  kind: "link",
                  label: "Advanced search",
                  href: "/cards/advanced",
                },
              ],
            },
            {
              id: "neutral-recommendations",
              kind: "link",
              label: "Recommendations",
              href: "/recommendations",
            },
          ],
        },
        {
          id: "neutral-deck-tools",
          kind: "links",
          title: "Deck tools",
          items: [
            {
              id: "neutral-deck-builder",
              kind: "link",
              label: "Deck builder",
              href: "/deck-builder",
            },
            {
              id: "neutral-shopping-list",
              kind: "link",
              label: "Shopping list",
              href: "/shopping-list",
            },
          ],
        },
        {
          id: "choose-game-promo",
          kind: "promo",
          title: "Get game-specific results",
          description:
            "Choose a game to keep every search, deck, article, and shop link in context.",
          href: "/games",
          ctaLabel: "Choose a game",
        },
      ],
    },
    {
      id: "marketplace-neutral",
      label: "Shop & sell",
      href: "/shop",
      scope: "neutral",
      groups: [
        {
          id: "neutral-shop",
          kind: "links",
          title: "Shop",
          items: [
            {
              id: "neutral-shop-cards",
              kind: "link",
              label: "Browse the shop",
              href: "/shop",
            },
            {
              id: "neutral-mass-entry",
              kind: "link",
              label: "Mass entry",
              href: "/shop/mass-entry",
            },
            {
              id: "neutral-sellers",
              kind: "link",
              label: "Seller directory",
              href: "/shop/sellers",
            },
            {
              id: "neutral-gift-cards",
              kind: "link",
              label: "Gift cards",
              href: "/gift-cards",
            },
          ],
        },
        {
          id: "neutral-sell",
          kind: "links",
          title: "Sell",
          items: [
            {
              id: "neutral-start-selling",
              kind: "link",
              label: "Start selling",
              href: "/sell",
            },
            {
              id: "neutral-seller-guide",
              kind: "link",
              label: "Seller guide",
              href: "/sell/guide",
            },
            {
              id: "neutral-inventory",
              kind: "link",
              label: "Manage inventory",
              href: "/sell/inventory",
            },
            {
              id: "neutral-listings",
              kind: "link",
              label: "Manage listings",
              href: "/sell/listings",
            },
            {
              id: "neutral-coupons",
              kind: "link",
              label: "Manage coupons",
              href: "/sell/coupons",
            },
          ],
        },
        {
          id: "neutral-shop-actions",
          kind: "actions",
          title: "Quick actions",
          items: [
            {
              id: "neutral-open-list",
              kind: "button",
              label: "Shopping list",
              href: "/shopping-list",
            },
            {
              id: "neutral-seller-workspace",
              kind: "button",
              label: "Seller workspace",
              href: "/sell",
            },
          ],
        },
      ],
    },
  ]),
);

export const DEFAULT_TCG_SITE_CONFIG = Object.freeze({
  announcementEnabled: false,
  announcementMessage: "",
  announcementTone: "info",
  announcementLinkLabel: "",
  announcementLinkUrl: "",
  homepageHeroCards: Object.freeze([]),
  navigationMenus: DEFAULT_TCG_NAVIGATION_MENUS,
});

export function normalizeTcgSiteConfig(value) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return DEFAULT_TCG_SITE_CONFIG;
  let navigationMenus = DEFAULT_TCG_NAVIGATION_MENUS;
  if (Array.isArray(value.navigationMenus)) {
    try {
      navigationMenus = parseTcgNavigationMenus(value.navigationMenus);
    } catch {
      navigationMenus = DEFAULT_TCG_NAVIGATION_MENUS;
    }
  }

  const announcementMessage =
    typeof value.announcementMessage === "string"
      ? value.announcementMessage.trim().slice(0, 240)
      : "";
  const announcementTone = tones.has(value.announcementTone)
    ? value.announcementTone
    : "info";
  const announcementLinkLabel =
    typeof value.announcementLinkLabel === "string"
      ? value.announcementLinkLabel.trim().slice(0, 60)
      : "";
  const announcementLinkUrl = safeAnnouncementLink(value.announcementLinkUrl);
  const announcementEnabled =
    value.announcementEnabled === true && announcementMessage.length >= 3;
  const homepageHeroCards = normalizeTcgHeroCards(value.homepageHeroCards);
  const safeConfig = {
    ...DEFAULT_TCG_SITE_CONFIG,
    homepageHeroCards,
    navigationMenus,
  };
  if (
    !announcementEnabled ||
    Boolean(announcementLinkLabel) !== Boolean(announcementLinkUrl)
  ) {
    return safeConfig;
  }
  return {
    ...safeConfig,
    announcementEnabled: true,
    announcementMessage,
    announcementTone,
    announcementLinkLabel,
    announcementLinkUrl,
  };
}
