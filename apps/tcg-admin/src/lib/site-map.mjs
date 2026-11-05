/**
 * Human-maintained route inventory for the TCGRec public and administration
 * applications. tests/site-map.test.mjs keeps this catalog in lockstep with
 * every App Router page file.
 */

export const PUBLIC_SITE_MAP = [
  {
    title: "Discover TCGRec",
    description:
      "Top-level discovery, game selection, and audience landing pages.",
    routes: [
      { path: "/", label: "Home", access: "Public" },
      { path: "/discover", label: "Discovery feed", access: "Public" },
      { path: "/games", label: "Game directory", access: "Public" },
      {
        path: "/[page]",
        label: "Game or managed landing page",
        access: "Public",
        dynamic: true,
      },
      {
        path: "/games/[slug]",
        label: "Legacy game route",
        access: "Redirect",
        dynamic: true,
      },
      { path: "/buyers", label: "Buyer landing page", access: "Public" },
      { path: "/sellers", label: "Seller acquisition", access: "Public" },
      { path: "/creators", label: "Creator landing page", access: "Public" },
      {
        path: "/sponsored-users",
        label: "Sponsored user program",
        access: "Public",
      },
      {
        path: "/for/[persona]",
        label: "Persona campaign landing",
        access: "Public",
        dynamic: true,
      },
      {
        path: "/[page]/features/[slug]",
        label: "Game feature landing",
        access: "Public",
        dynamic: true,
      },
    ],
  },
  {
    title: "Cards, decks & recommendations",
    description: "Neutral and game-context research and deck-building tools.",
    routes: [
      { path: "/cards", label: "Card search", access: "Public" },
      {
        path: "/cards/advanced",
        label: "Advanced card search",
        access: "Public",
      },
      { path: "/search", label: "Site search", access: "Public" },
      { path: "/deck-builder", label: "Deck builder", access: "Public" },
      { path: "/recommendations", label: "Recommendations", access: "Public" },
      {
        path: "/[page]/[tool]",
        label: "Game-context tool",
        access: "Public",
        dynamic: true,
      },
      {
        path: "/[page]/search",
        label: "Game-context search",
        access: "Public",
        dynamic: true,
      },
      {
        path: "/[page]/cards/advanced",
        label: "Game-context advanced search",
        access: "Public",
        dynamic: true,
      },
      {
        path: "/[page]/cards/[slug]",
        label: "All-printing card detail",
        access: "Public",
        dynamic: true,
      },
      {
        path: "/[page]/cards/[slug]/[printing]",
        label: "Exact printing detail",
        access: "Public",
        dynamic: true,
      },
      { path: "/shopping-list", label: "Shopping list", access: "Public" },
      {
        path: "/[page]/shopping-list",
        label: "Game-context shopping list",
        access: "Public",
        dynamic: true,
      },
    ],
  },
  {
    title: "Magic catalog",
    description: "Magic-specific set, release, and exact-printing discovery.",
    routes: [
      {
        path: "/magic-the-gathering/sets",
        label: "Magic set directory",
        access: "Public",
      },
      {
        path: "/magic-the-gathering/sets/[code]",
        label: "Magic set detail",
        access: "Public",
        dynamic: true,
      },
      {
        path: "/magic-the-gathering/releases/new",
        label: "New Magic releases",
        access: "Public",
      },
      {
        path: "/magic-the-gathering/releases/upcoming",
        label: "Upcoming Magic releases",
        access: "Public",
      },
    ],
  },
  {
    title: "Learn, community & support",
    description:
      "Editorial content, community entry points, support, and policy pages.",
    routes: [
      { path: "/articles", label: "Article directory", access: "Public" },
      {
        path: "/articles/[slug]",
        label: "Article detail",
        access: "Public",
        dynamic: true,
      },
      {
        path: "/[page]/articles/[slug]",
        label: "Game-context article",
        access: "Public",
        dynamic: true,
      },
      { path: "/community", label: "Community", access: "Public" },
      { path: "/help", label: "Help center", access: "Public" },
      {
        path: "/help/[category]",
        label: "Help category",
        access: "Public",
        dynamic: true,
      },
      {
        path: "/help/[category]/[slug]",
        label: "Help article",
        access: "Public",
        dynamic: true,
      },
      { path: "/contact", label: "Contact", access: "Public" },
      { path: "/feedback", label: "Product feedback", access: "Signed in" },
      { path: "/privacy", label: "Privacy policy", access: "Public" },
      { path: "/terms", label: "Terms of use", access: "Public" },
    ],
  },
  {
    title: "Shop & checkout",
    description:
      "Product browsing, seller storefronts, cart, checkout, and gift cards.",
    routes: [
      { path: "/shop", label: "Shop", access: "Public" },
      {
        path: "/shop/products/[handle]",
        label: "Product detail",
        access: "Public",
        dynamic: true,
      },
      { path: "/shop/mass-entry", label: "Mass entry", access: "Public" },
      { path: "/shop/sellers", label: "Seller directory", access: "Public" },
      {
        path: "/shop/sellers/[slug]",
        label: "Seller storefront",
        access: "Public",
        dynamic: true,
      },
      {
        path: "/[page]/shop/products/[handle]",
        label: "Game-context product detail",
        access: "Public",
        dynamic: true,
      },
      {
        path: "/[page]/shop/mass-entry",
        label: "Game-context mass entry",
        access: "Public",
        dynamic: true,
      },
      { path: "/gear", label: "Legacy gear catalog", access: "Redirect" },
      {
        path: "/gear/[handle]",
        label: "Legacy gear detail",
        access: "Redirect",
        dynamic: true,
      },
      {
        path: "/[page]/gear",
        label: "Legacy game gear catalog",
        access: "Redirect",
        dynamic: true,
      },
      {
        path: "/[page]/gear/[handle]",
        label: "Legacy game gear detail",
        access: "Redirect",
        dynamic: true,
      },
      { path: "/cart", label: "Cart", access: "Browser session" },
      { path: "/checkout", label: "Checkout", access: "Browser session" },
      {
        path: "/checkout/confirmation",
        label: "Order confirmation",
        access: "Browser session",
      },
      { path: "/gift-cards", label: "Digital gift cards", access: "Public" },
      {
        path: "/gift-cards/[token]/print",
        label: "Private gift-card print view",
        access: "Bearer token",
        dynamic: true,
      },
    ],
  },
  {
    title: "Accounts & purchases",
    description:
      "Passwordless account entry points and authenticated buyer history.",
    routes: [
      { path: "/auth/signin", label: "Sign in", access: "Public" },
      { path: "/auth/signup", label: "Sign up", access: "Public" },
      { path: "/auth/account", label: "Account settings", access: "Signed in" },
      {
        path: "/marketplace",
        label: "Marketplace watchlists, alerts, rewards, and seller programs",
        access: "Signed in",
      },
      { path: "/referrals", label: "Referral dashboard", access: "Signed in" },
      {
        path: "/refer/[code]",
        label: "Referral invitation",
        access: "Public",
        dynamic: true,
      },
      { path: "/orders", label: "Buyer orders", access: "Signed in" },
    ],
  },
  {
    title: "Seller workspace",
    description:
      "Seller onboarding, inventory, listings, fulfillment, and reporting.",
    routes: [
      { path: "/sell", label: "Seller onboarding", access: "Public" },
      { path: "/sell/guide", label: "Seller guide", access: "Public" },
      { path: "/sell/inventory", label: "Inventory", access: "Seller" },
      {
        path: "/sell/inventory/add",
        label: "Add card inventory",
        access: "Seller",
      },
      {
        path: "/sell/inventory/add/accessory",
        label: "Add accessory inventory",
        access: "Seller",
      },
      { path: "/sell/import", label: "Import inventory", access: "Seller" },
      {
        path: "/sell/scan/[token]",
        label: "Phone card scanner",
        access: "Pairing token",
        dynamic: true,
      },
      { path: "/sell/listings", label: "Listings", access: "Seller" },
      { path: "/sell/coupons", label: "Coupons", access: "Seller" },
      {
        path: "/sell/listings/[slug]",
        label: "Listing detail",
        access: "Seller",
        dynamic: true,
      },
      { path: "/sell/orders", label: "Seller orders", access: "Seller" },
      {
        path: "/sell/operations",
        label: "Seller operations, shipping, tax, and returns",
        access: "Seller",
      },
      {
        path: "/sell/orders/[orderNumber]",
        label: "Seller order detail",
        access: "Seller",
        dynamic: true,
      },
      { path: "/sell/analytics", label: "Seller insights", access: "Seller" },
      { path: "/sell/settings", label: "Seller settings", access: "Seller" },
    ],
  },
];

export const ADMIN_SITE_MAP = [
  {
    title: "Console",
    description: "Platform administration and operational controls.",
    routes: [
      { path: "/", label: "Overview", access: "Administrator" },
      {
        path: "/users",
        label: "Users",
        access: "Administrator or assigned moderator",
      },
      {
        path: "/users/[id]",
        label: "User detail",
        access: "Administrator or assigned moderator",
        dynamic: true,
      },
      { path: "/contacts", label: "Contact inbox", access: "Administrator" },
      { path: "/feedback", label: "Product feedback", access: "Administrator" },
      { path: "/content", label: "Site controls", access: "Administrator" },
      { path: "/advertising", label: "Advertising", access: "Administrator" },
      {
        path: "/notifications",
        label: "Notifications",
        access: "Administrator",
      },
      { path: "/audit", label: "Audit trail", access: "Administrator" },
      { path: "/system", label: "System health", access: "Administrator" },
      { path: "/site-map", label: "Site map", access: "Administrator" },
    ],
  },
  {
    title: "Marketplace operations",
    description:
      "Moderation and exception handling for the connected marketplace.",
    routes: [
      {
        path: "/marketplace",
        label: "Marketplace overview",
        access: "Marketplace moderator",
      },
      {
        path: "/marketplace/support",
        label: "Support lookup",
        access: "Marketplace moderator",
      },
      {
        path: "/marketplace/cases",
        label: "Customer cases",
        access: "Marketplace moderator",
      },
      {
        path: "/marketplace/cases/[id]",
        label: "Customer case detail",
        access: "Marketplace moderator",
        dynamic: true,
      },
      {
        path: "/marketplace/sellers",
        label: "Sellers",
        access: "Marketplace moderator",
      },
      {
        path: "/marketplace/listings",
        label: "Listings",
        access: "Marketplace moderator",
      },
      {
        path: "/marketplace/orders",
        label: "Orders",
        access: "Marketplace moderator",
      },
      {
        path: "/marketplace/payouts",
        label: "Payouts",
        access: "Administrator",
      },
      {
        path: "/marketplace/reports",
        label: "Reports",
        access: "Marketplace moderator",
      },
      {
        path: "/marketplace/audit",
        label: "Marketplace audit",
        access: "Marketplace moderator",
      },
    ],
  },
  {
    title: "Access screens",
    description:
      "Authentication and denied-access routes outside the protected shell.",
    routes: [
      {
        path: "/auth/signin",
        label: "Administrator sign in",
        access: "Public",
      },
      { path: "/forbidden", label: "Access denied", access: "Public" },
    ],
  },
];

export const ROUTE_ALIASES = [
  {
    source: "/magic",
    destination: "/magic-the-gathering",
    behavior: "Rewrite",
  },
  {
    source: "/mtg/[...path]",
    destination: "/magic-the-gathering/[...path]",
    behavior: "Rewrite",
  },
  {
    source: "/games/[slug]",
    destination: "/[slug]",
    behavior: "Permanent redirect",
  },
  {
    source: "/magtic-the-gathering/[...path]",
    destination: "/magic-the-gathering/[...path]",
    behavior: "Permanent redirect",
  },
  {
    source: "/for/sellers",
    destination: "/sellers",
    behavior: "Permanent redirect",
  },
  {
    source: "/[game]/cart",
    destination: "/cart",
    behavior: "Permanent redirect",
  },
  {
    source: "/[game]/checkout",
    destination: "/checkout",
    behavior: "Permanent redirect",
  },
  {
    source: "/[game]/checkout/confirmation",
    destination: "/checkout/confirmation",
    behavior: "Permanent redirect",
  },
];

const GAME_PREVIEWS = [
  { label: "Magic: The Gathering", path: "magic-the-gathering" },
  { label: "Pokémon TCG", path: "pokemon-tcg" },
  { label: "One Piece Card Game", path: "one-piece-card-game" },
  { label: "Dragon Ball Super", path: "dragon-ball-super" },
  { label: "Disney Lorcana", path: "lorcana" },
  { label: "Star Wars: Unlimited", path: "star-wars-unlimited" },
];

const ROUTE_PREVIEWS = {
  "/[page]": [
    ...GAME_PREVIEWS.map((game) => ({
      label: game.label,
      path: `/${game.path}`,
    })),
    { label: "About TCGRec", path: "/about" },
  ],
  "/games/[slug]": GAME_PREVIEWS.map((game) => ({
    label: `${game.label} (legacy redirect)`,
    path: `/games/${game.path}`,
  })),
  "/for/[persona]": [
    { label: "Collectors", path: "/for/collectors" },
    { label: "Deck builders", path: "/for/deck-builders" },
  ],
  "/[page]/[tool]": GAME_PREVIEWS.flatMap((game) =>
    ["cards", "deck-builder", "recommendations", "articles", "shop"].map(
      (tool) => ({
        label: `${game.label} · ${tool.replaceAll("-", " ")}`,
        path: `/${game.path}/${tool}`,
      }),
    ),
  ),
  "/[page]/cards/[slug]": [
    {
      label: "Magic: The Gathering · Sol Ring",
      path: "/magic-the-gathering/cards/sol-ring",
    },
  ],
  "/magic-the-gathering/sets/[code]": [
    {
      label: "Limited Edition Alpha (LEA)",
      path: "/magic-the-gathering/sets/lea",
    },
  ],
  "/articles/[slug]": [
    {
      label: "Ten Cards to Upgrade Your Cube",
      path: "/articles/ten-cards-to-upgrade-your-cube",
    },
    {
      label: "Underrated Cards from Stellar Crown",
      path: "/articles/underrated-cards-stellar-crown",
    },
    {
      label: "Best Budget Deck Upgrades Under Ten",
      path: "/articles/best-budget-deck-upgrades-under-ten",
    },
    {
      label: "Five Cards Dominating the Meta",
      path: "/articles/five-cards-dominating-the-meta",
    },
    {
      label: "Ink Curve Fundamentals",
      path: "/articles/ink-curve-fundamentals",
    },
    {
      label: "Winning Both Arenas",
      path: "/articles/winning-both-arenas",
    },
  ],
  "/[page]/articles/[slug]": [
    {
      label: "Magic · Ten Cards to Upgrade Your Cube",
      path: "/magic-the-gathering/articles/ten-cards-to-upgrade-your-cube",
    },
    {
      label: "Pokémon · Underrated Cards from Stellar Crown",
      path: "/pokemon-tcg/articles/underrated-cards-stellar-crown",
    },
    {
      label: "Lorcana · Ink Curve Fundamentals",
      path: "/lorcana/articles/ink-curve-fundamentals",
    },
  ],
  "/help/[category]": [
    { label: "Orders and shipping", path: "/help/orders-shipping" },
    { label: "Returns and buyer protection", path: "/help/returns-protection" },
    { label: "Buying cards", path: "/help/buying" },
    { label: "Selling on TCGRec", path: "/help/selling" },
    { label: "Account and privacy", path: "/help/account-privacy" },
  ],
  "/help/[category]/[slug]": [
    {
      label: "Shipping rates and destinations",
      path: "/help/orders-shipping/shipping-rates-and-destinations",
    },
    {
      label: "Order status and tracking",
      path: "/help/orders-shipping/order-status-and-tracking",
    },
    {
      label: "Returns, cancellations, and refunds",
      path: "/help/returns-protection/returns-cancellations-and-refunds",
    },
    {
      label: "Card condition guide",
      path: "/help/buying/card-condition-guide",
    },
    {
      label: "Create an accurate card listing",
      path: "/help/selling/create-an-accurate-card-listing",
    },
    {
      label: "Passwordless sign-in",
      path: "/help/account-privacy/passwordless-sign-in",
    },
  ],
};

export function flattenSiteMap(sections) {
  return sections.flatMap((section) => section.routes);
}

export function routePreviewOptions(path) {
  return ROUTE_PREVIEWS[path] ?? [];
}
