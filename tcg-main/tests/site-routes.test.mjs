import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";

const requiredRoutes = [
  "app/page.tsx",
  "app/games/page.tsx",
  "app/games/[slug]/page.tsx",
  "app/[page]/[tool]/page.tsx",
  "app/[page]/articles/[slug]/page.tsx",
  "app/[page]/cards/[slug]/page.tsx",
  "app/[page]/cards/[slug]/[printing]/page.tsx",
  "app/cards/advanced/page.tsx",
  "app/[page]/cards/advanced/page.tsx",
  "app/cards/page.tsx",
  "app/magic-the-gathering/sets/page.tsx",
  "app/magic-the-gathering/sets/[code]/page.tsx",
  "app/magic-the-gathering/releases/new/page.tsx",
  "app/magic-the-gathering/releases/upcoming/page.tsx",
  "app/deck-builder/page.tsx",
  "app/recommendations/page.tsx",
  "app/discover/page.tsx",
  "app/articles/page.tsx",
  "app/articles/[slug]/page.tsx",
  "app/shop/page.tsx",
  "app/shop/mass-entry/page.tsx",
  "app/[page]/shop/mass-entry/page.tsx",
  "app/api/marketplace/mass-entry/route.ts",
  "app/search/page.tsx",
  "app/[page]/search/page.tsx",
  "app/api/search/suggestions/route.ts",
  "app/help/page.tsx",
  "app/help/[category]/page.tsx",
  "app/help/[category]/[slug]/page.tsx",
  "app/not-found.tsx",
  "app/error.tsx",
  "app/global-error.tsx",
  "app/shopping-list/page.tsx",
  "app/[page]/shopping-list/page.tsx",
  "app/gear/page.tsx",
  "app/gear/[handle]/page.tsx",
  "app/shop/products/[handle]/page.tsx",
  "app/cart/page.tsx",
  "app/checkout/page.tsx",
  "app/checkout/confirmation/page.tsx",
  "app/[page]/gear/[handle]/page.tsx",
  "app/[page]/shop/products/[handle]/page.tsx",
  "app/api/cart/route.ts",
  "app/api/cart/items/route.ts",
  "app/api/cart/items/[lineId]/route.ts",
  "app/api/checkout/route.ts",
  "app/sell/page.tsx",
  "app/sell/error.tsx",
  "app/sell/guide/page.tsx",
  "app/sell/inventory/page.tsx",
  "app/sell/inventory/add/page.tsx",
  "app/sell/inventory/add/accessory/page.tsx",
  "app/sell/scan/[token]/page.tsx",
  "app/sell/import/page.tsx",
  "app/sell/listings/page.tsx",
  "app/sell/orders/page.tsx",
  "app/sell/analytics/page.tsx",
  "app/sell/settings/page.tsx",
  "app/orders/page.tsx",
  "app/shop/sellers/page.tsx",
  "app/shop/sellers/[slug]/page.tsx",
  "app/api/marketplace/images/route.ts",
  "app/api/card-scan/sessions/route.ts",
  "app/api/card-scan/sessions/[id]/route.ts",
  "app/api/card-scan/sessions/[id]/events/route.ts",
  "app/api/card-scan/sessions/[id]/identify/route.ts",
  "app/api/card-scan/sessions/[id]/confirm/route.ts",
  "app/api/card-scan/capture/[token]/photos/route.ts",
  "app/api/card-scan/capture/[token]/next/route.ts",
  "app/api/marketplace/reports/route.ts",
  "app/api/marketplace/orders/route.ts",
  "app/api/marketplace/orders/request/route.ts",
  "app/api/marketplace/cases/route.ts",
  "app/api/marketplace/cases/[id]/messages/route.ts",
  "app/auth/signin/page.tsx",
  "app/auth/signup/page.tsx",
  "app/auth/account/page.tsx",
  "app/contact/page.tsx",
  "app/api/contact/route.ts",
  "app/feedback/page.tsx",
  "app/api/feedback/route.ts",
  "app/api/auth/impersonation/start/route.ts",
  "app/api/auth/impersonation/stop/route.ts",
  "app/sponsored-users/page.tsx",
  "app/referrals/page.tsx",
  "app/refer/[code]/page.tsx",
  "app/api/referrals/route.ts",
  "app/api/referrals/capture/route.ts",
  "app/community/page.tsx",
  "app/buyers/page.tsx",
  "app/creators/page.tsx",
  "app/sellers/page.tsx",
  "app/for/[persona]/page.tsx",
  "app/[page]/page.tsx",
];

test("ships every linked product route", () => {
  for (const route of requiredRoutes)
    assert.ok(
      statSync(new URL(`../${route}`, import.meta.url)).isFile(),
      route,
    );
});

test("provides a clear public path from discovery to seller onboarding", () => {
  const sellPage = readFileSync(
    new URL("../app/sell/page.tsx", import.meta.url),
    "utf8",
  );
  const header = readFileSync(
    new URL("../components/site-header.tsx", import.meta.url),
    "utf8",
  );
  const home = readFileSync(
    new URL("../app/page.tsx", import.meta.url),
    "utf8",
  );
  const shop = readFileSync(
    new URL("../app/shop/page.tsx", import.meta.url),
    "utf8",
  );
  const signup = readFileSync(
    new URL("../app/auth/signup/page.tsx", import.meta.url),
    "utf8",
  );
  const otpForm = readFileSync(
    new URL("../components/otp-form.tsx", import.meta.url),
    "utf8",
  );
  const account = readFileSync(
    new URL("../app/auth/account/page.tsx", import.meta.url),
    "utf8",
  );
  const guide = readFileSync(
    new URL("../app/sell/guide/page.tsx", import.meta.url),
    "utf8",
  );
  const sellerProgram = readFileSync(
    new URL("../lib/seller-program.ts", import.meta.url),
    "utf8",
  );
  const sellerWorkspace = readFileSync(
    new URL("../components/seller-workspace.tsx", import.meta.url),
    "utf8",
  );

  assert.match(sellPage, /Start selling/);
  assert.match(sellPage, /Open your seller workspace in three steps/);
  assert.match(sellPage, /Catalog listing and imports/);
  assert.match(sellPage, /Bulk pricing controls/);
  assert.match(sellPage, /Performance insights/);
  assert.match(sellPage, /Read the seller guide/);
  assert.match(sellPage, /auth\/signup\?returnTo=%2Fsell/);
  assert.match(sellPage, /getSellerPageState/);
  assert.doesNotMatch(sellPage, /requireSellerPage/);
  assert.match(header, /Sell cards/);
  assert.match(home, /Sell Your Cards/);
  assert.match(shop, /Have cards or accessories to sell/);
  assert.match(account, /Sell cards on TCGRec/);
  assert.match(signup, /Create your seller account/);
  assert.match(signup, /emailOnly=\{isSellerSignup\}/);
  assert.match(
    otpForm,
    /Enter a valid email address to create a seller account/,
  );
  assert.match(guide, /Five readiness milestones/);
  assert.match(guide, /Grade conservatively and explain defects/);
  assert.match(guide, /Build your price from every cost/);
  assert.match(guide, /Have supplies ready before publishing/);
  assert.match(guide, /Tracked fulfillment is the current standard/);
  assert.match(guide, /Customer service is part of fulfillment/);
  assert.match(sellerWorkspace, /Pick and verify/);
  assert.match(sellerWorkspace, /Ship to/);
  assert.match(sellerWorkspace, /tracking_number/);
  for (const condition of [
    "Near mint",
    "Lightly played",
    "Moderately played",
    "Heavily played",
    "Damaged",
  ])
    assert.match(sellerProgram, new RegExp(condition));
  for (const source of [sellPage, header, home, shop, signup, account]) {
    assert.doesNotMatch(source, /TCGplayer|Cardmarket|Card Kingdom/);
  }
});

test("seller inventory searches and adds exact printings across catalog facets", () => {
  const inventoryPage = readFileSync(
    new URL("../app/sell/inventory/page.tsx", import.meta.url),
    "utf8",
  );
  const addPage = readFileSync(
    new URL("../app/sell/inventory/add/page.tsx", import.meta.url),
    "utf8",
  );
  const search = readFileSync(
    new URL("../components/seller-inventory-search.tsx", import.meta.url),
    "utf8",
  );
  const workspace = readFileSync(
    new URL("../components/seller-workspace.tsx", import.meta.url),
    "utf8",
  );
  const inventoryResolver = readFileSync(
    new URL("../lib/marketplace-inventory.ts", import.meta.url),
    "utf8",
  );

  assert.match(inventoryPage, /SellerInventorySearch/);
  assert.match(addPage, /SellerInventorySearch/);
  assert.match(search, /includePrintings: true/);
  for (const facet of [
    "q",
    "set",
    "collectorNumber",
    "finish",
    "colors",
    "types",
    "rarities",
    "oracleText",
    "cmcMin",
    "cmcMax",
  ])
    assert.match(search, new RegExp(`name=\\"${facet}\\"`));
  assert.match(search, /every matching printing/);
  assert.match(search, /result\.items\.map/);
  assert.match(workspace, /Add this printing/);
  assert.match(inventoryResolver, /includePrintings: true/);
  assert.match(
    inventoryResolver,
    /collectorNumber: input\.catalog\.collectorNumber/,
  );
  assert.match(inventoryResolver, /providerPrintingId/);
});

test("seller inventory supports manually described hobby accessories", () => {
  const accessoryPage = readFileSync(
    new URL("../app/sell/inventory/add/accessory/page.tsx", import.meta.url),
    "utf8",
  );
  const workspace = readFileSync(
    new URL("../components/seller-workspace.tsx", import.meta.url),
    "utf8",
  );
  const resolver = readFileSync(
    new URL("../lib/marketplace-inventory.ts", import.meta.url),
    "utf8",
  );

  assert.match(accessoryPage, /AccessoryInventoryAddForm/);
  for (const field of [
    "category",
    "title",
    "description",
    "condition",
    "quantity",
    "photo",
  ])
    assert.match(workspace, new RegExp(`name=\\"${field}\\"`));
  assert.match(workspace, /ACCESSORY_CATEGORIES\.map/);
  assert.match(workspace, /itemType: "ACCESSORY"/);
  assert.match(resolver, /input\.itemType === "ACCESSORY"/);
});

test("card discovery supports advanced filters and durable exact-printing routes", () => {
  const magicCardSearch = readFileSync(
    new URL("../components/mtg-card-search-page.tsx", import.meta.url),
    "utf8",
  );
  const filters = readFileSync(
    new URL("../app/cards/filters.tsx", import.meta.url),
    "utf8",
  );
  const detail = readFileSync(
    new URL("../components/card-detail-page.tsx", import.meta.url),
    "utf8",
  );
  const routes = readFileSync(
    new URL("../lib/game-routes.ts", import.meta.url),
    "utf8",
  );

  for (const facet of [
    "set",
    "collectorNumber",
    "finish",
    "oracleText",
    "cmcMin",
    "cmcMax",
  ])
    assert.match(filters, new RegExp(`name=\\"${facet}\\"`));
  assert.match(magicCardSearch, /includePrintings/);
  assert.match(magicCardSearch, /cardPrintingPath/);
  assert.match(routes, /cardPrintingPath/);
  assert.match(detail, /cardName: selected\.name/);
  assert.match(detail, /All printings/);
  assert.match(detail, /Choose another printing/);
  assert.match(detail, /AggregateOffer/);
  assert.match(detail, /OfferPicker/);
  assert.match(detail, /groupByPrinting=\{!printingId\}/);
});

test("Magic set discovery uses catalog metadata and honest release states", () => {
  const pages = readFileSync(
    new URL("../components/catalog-set-pages.tsx", import.meta.url),
    "utf8",
  );
  const client = readFileSync(
    new URL("../lib/card-search-client.ts", import.meta.url),
    "utf8",
  );
  const routes = readFileSync(
    new URL("../lib/game-routes.ts", import.meta.url),
    "utf8",
  );
  const setPage = readFileSync(
    new URL("../app/magic-the-gathering/sets/[code]/page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(client, /catalogClient\(\)\.sets\(params\)/);
  assert.match(routes, /setDirectoryPath/);
  assert.match(routes, /setPath/);
  assert.match(pages, /searchSets/);
  assert.match(pages, /sort: "release"/);
  assert.match(pages, /release: upcoming \? "upcoming" : "released"/);
  assert.match(pages, /verified exact-printing preorder inventory/);
  assert.match(pages, /ReleaseWaitlistButton/);
  assert.match(pages, /listPublicOffers/);
  assert.match(pages, /cardPrintingPath/);
  assert.match(setPage, /notFound\(\)/);
  assert.doesNotMatch(pages, /guaranteed allocation/i);
});

test("seller card search includes secure mobile scanning and explicit confirmation", () => {
  const search = readFileSync(
    new URL("../components/seller-inventory-search.tsx", import.meta.url),
    "utf8",
  );
  const scanner = readFileSync(
    new URL("../components/card-scan-panel.tsx", import.meta.url),
    "utf8",
  );
  const capture = readFileSync(
    new URL("../components/card-scan-capture.tsx", import.meta.url),
    "utf8",
  );
  const continuousCamera = readFileSync(
    new URL("../components/continuous-card-camera.tsx", import.meta.url),
    "utf8",
  );
  const sessionStore = readFileSync(
    new URL("../lib/card-scan.ts", import.meta.url),
    "utf8",
  );
  const recognition = readFileSync(
    new URL("../lib/card-scan-recognition.ts", import.meta.url),
    "utf8",
  );
  const inventoryForm = readFileSync(
    new URL("../components/seller-workspace.tsx", import.meta.url),
    "utf8",
  );

  assert.match(search, /CardScanPanel/);
  for (const label of [
    "Scan Card",
    "Use Phone Camera",
    "Upload Photo",
    "Find My Card",
    "Search manually",
    "Select this printing",
  ])
    assert.match(scanner, new RegExp(label));
  assert.match(scanner, /EventSource/);
  assert.match(scanner, /setInterval/);
  assert.match(scanner, /name="scanSession"/);
  assert.match(scanner, /resumeSessionId/);
  assert.match(continuousCamera, /capture="environment"/);
  assert.match(capture, /ContinuousCardCamera/);
  assert.match(capture, /Scan cards hands-free/);
  assert.match(capture, /Finish scanning/);
  assert.match(continuousCamera, /getUserMedia/);
  assert.match(continuousCamera, /analyzeCardFrame/);
  assert.match(continuousCamera, /captureCurrentFrame/);
  assert.match(scanner, /Continuous scan queue/);
  assert.match(scanner, /scanResultId/);
  assert.match(sessionStore, /randomBytes\(32\)/);
  assert.match(sessionStore, /CARD_SCAN_SESSION_TTL_SECONDS/);
  assert.match(sessionStore, /cardScanImageError/);
  assert.match(recognition, /CARD_RECOGNITION_API_KEY/);
  assert.match(recognition, /searchCards/);
  assert.match(inventoryForm, /useScanPhotos/);
  assert.match(inventoryForm, /manualCard/);
  assert.match(
    inventoryForm,
    /Identification\s+photos remain temporary unless I select this/,
  );
});

test("keeps development output separate from production builds", () => {
  const nextConfig = readFileSync(
    new URL("../next.config.js", import.meta.url),
    "utf8",
  );
  const tsconfig = readFileSync(
    new URL("../tsconfig.json", import.meta.url),
    "utf8",
  );

  assert.match(nextConfig, /distDir:.*\.next-dev/);
  assert.match(tsconfig, /\.next-dev\/types\/\*\*\/\*\.ts/);
});

test("keeps the six supported game hubs in shared data", () => {
  const data = readFileSync(
    new URL("../lib/site-data.ts", import.meta.url),
    "utf8",
  );
  for (const slug of [
    "magic-the-gathering",
    "pokemon-tcg",
    "one-piece-card-game",
    "dragon-ball-super",
    "lorcana",
    "star-wars-unlimited",
  ])
    assert.match(data, new RegExp(`slug: '${slug}'`));
});

test("ships unified search, searchable help, and branded recovery pages", () => {
  const header = readFileSync(
    new URL("../components/site-header.tsx", import.meta.url),
    "utf8",
  );
  const searchBox = readFileSync(
    new URL("../components/global-search-box.tsx", import.meta.url),
    "utf8",
  );
  const searchPage = readFileSync(
    new URL("../components/global-search-page.tsx", import.meta.url),
    "utf8",
  );
  const help = readFileSync(
    new URL("../app/help/page.tsx", import.meta.url),
    "utf8",
  );
  const helpArticle = readFileSync(
    new URL("../app/help/[category]/[slug]/page.tsx", import.meta.url),
    "utf8",
  );
  const notFound = readFileSync(
    new URL("../app/not-found.tsx", import.meta.url),
    "utf8",
  );

  assert.match(header, /GlobalSearchBox/);
  assert.match(header, /\$\{activeGame\.slug\}\/search/);
  assert.match(searchBox, /role="combobox"/);
  assert.match(searchBox, /ArrowDown/);
  assert.match(searchBox, /api\/search\/suggestions/);
  for (const type of ["Cards", "Gear", "Articles", "Games", "Deck tools"])
    assert.match(searchPage, new RegExp(type));
  assert.match(help, /Search help articles/);
  assert.match(helpArticle, /Related help/);
  assert.match(notFound, /That page isn’t in this deck/);
});

test("uses canonical root-level game routes without games-path keys", () => {
  const routeHelper = readFileSync(
    new URL("../lib/game-routes.ts", import.meta.url),
    "utf8",
  );
  const legacyRoute = readFileSync(
    new URL("../app/games/[slug]/page.tsx", import.meta.url),
    "utf8",
  );
  const dynamicPage = readFileSync(
    new URL("../app/[page]/page.tsx", import.meta.url),
    "utf8",
  );
  const layout = readFileSync(
    new URL("../app/layout.tsx", import.meta.url),
    "utf8",
  );
  const nextConfig = readFileSync(
    new URL("../next.config.js", import.meta.url),
    "utf8",
  );
  const header = readFileSync(
    new URL("../components/site-header.tsx", import.meta.url),
    "utf8",
  );
  const gameLanding = readFileSync(
    new URL("../components/game-landing-page.tsx", import.meta.url),
    "utf8",
  );
  const gamePreference = readFileSync(
    new URL("../lib/game-preference.ts", import.meta.url),
    "utf8",
  );
  const legacyMiddleware = readFileSync(
    new URL("../middleware.ts", import.meta.url),
    "utf8",
  );
  const account = readFileSync(
    new URL("../app/auth/account/page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(routeHelper, /return `\/\$\{game\.slug\}`/);
  assert.match(routeHelper, /gameToolPath/);
  assert.doesNotMatch(routeHelper, /`\/games\//);
  assert.doesNotMatch(header, /\?game=/);
  assert.doesNotMatch(gameLanding, /\?game=/);
  assert.match(header, /gameToolPath\(game, "shop"\)/);
  assert.match(gameLanding, /gameToolPath\(game, "deck-builder"\)/);
  assert.match(legacyMiddleware, /searchParams\.delete\("game"\)/);
  assert.match(legacyMiddleware, /NextResponse\.redirect\(destination, 308\)/);
  assert.match(routeHelper, /cardPath/);
  assert.doesNotMatch(routeHelper, /DEFAULT_MTGCUBEREC_ORIGIN/);
  assert.doesNotMatch(layout, /MTGCUBEREC_URL|localhost:3001/);
  assert.doesNotMatch(header, /MTGCUBEREC_URL|localhost:3001/);
  assert.doesNotMatch(account, /NEXT_PUBLIC_MTGCUBEREC_URL|localhost:3001/);
  assert.doesNotMatch(nextConfig, /localhost:3001|MTGCUBEREC_URL/);
  assert.match(nextConfig, /source: ["']\/games\/:slug["']/);
  assert.match(nextConfig, /permanent: true/);
  assert.match(nextConfig, /source: ["']\/magtic-the-gathering\/:path\*["']/);
  assert.match(
    nextConfig,
    /destination: ["']\/magic-the-gathering\/:path\*["']/,
  );
  assert.match(nextConfig, /source: ["']\/magic["']/);
  assert.match(nextConfig, /destination: ["']\/magic-the-gathering["']/);
  assert.match(legacyRoute, /redirect\(gameHref/);
  assert.match(dynamicPage, /GameLandingPage/);
  assert.doesNotMatch(dynamicPage, /redirect\(/);
  assert.doesNotMatch(dynamicPage, /MTGCUBEREC_URL|localhost:3001/);
  assert.match(gamePreference, /tcgrec:selected-game/);
  assert.match(gamePreference, /games\.find/);
  assert.match(header, /routeGame \?\? selectedGame/);
  assert.match(header, /persistSelectedGame\(routeGame\)/);
  assert.match(header, /readSelectedGame\(\)/);
});

test("uses native OTP auth pages that stay within tcg-main", () => {
  const signIn = readFileSync(
    new URL("../app/auth/signin/page.tsx", import.meta.url),
    "utf8",
  );
  const signUp = readFileSync(
    new URL("../app/auth/signup/page.tsx", import.meta.url),
    "utf8",
  );
  const otpForm = readFileSync(
    new URL("../components/otp-form.tsx", import.meta.url),
    "utf8",
  );
  const sendRoute = readFileSync(
    new URL("../app/api/auth/otp/send/route.ts", import.meta.url),
    "utf8",
  );
  const verifyRoute = readFileSync(
    new URL("../app/api/auth/otp/verify/route.ts", import.meta.url),
    "utf8",
  );
  const sharedAuth = readFileSync(
    new URL("../lib/shared-auth.ts", import.meta.url),
    "utf8",
  );
  const header = readFileSync(
    new URL("../components/site-header.tsx", import.meta.url),
    "utf8",
  );
  const sessionBridge = readFileSync(
    new URL("../app/api/auth/session/route.ts", import.meta.url),
    "utf8",
  );

  // Sign-in and sign-up render native OtpForm — no redirect to mtg-main
  assert.match(signIn, /OtpForm/);
  assert.match(signUp, /OtpForm/);
  assert.doesNotMatch(signIn, /buildSharedAuthUrl/);
  assert.doesNotMatch(signUp, /buildSharedAuthUrl/);

  // OtpForm proxies through tcg-main's own API routes — stays on :3003
  assert.match(otpForm, /\/api\/auth\/otp\/send/);
  assert.match(otpForm, /\/api\/auth\/otp\/verify/);

  // Proxy routes use the shared package and the server-only account-service URL.
  assert.match(sendRoute, /MTGCUBEREC_URL/);
  assert.match(verifyRoute, /MTGCUBEREC_URL/);
  assert.match(sendRoute, /@repo\/mtg-auth/);
  assert.match(sendRoute, /authClient\.sendOtp/);
  assert.doesNotMatch(sendRoute, /api\/trpc/);
  assert.match(verifyRoute, /@repo\/mtg-auth/);
  assert.match(verifyRoute, /authClient\.verifyOtp/);
  assert.match(verifyRoute, /setCookies/);

  // Shared path validation is re-exported from the auth package.
  assert.match(sharedAuth, /normalizeReturnPath/);
  assert.match(sharedAuth, /@repo\/mtg-auth/);

  // Header still links to /auth/signin with returnTo= and reads /api/auth/session
  assert.match(header, /returnTo=/);
  assert.match(header, /\/api\/auth\/session/);

  // Session bridge still proxies cookies from mtg-main
  assert.match(sessionBridge, /MTGCUBEREC_URL/);
  assert.match(sessionBridge, /request\.headers\.get\("cookie"\)/);
  assert.match(sessionBridge, /authClient\.getSession/);
});

test("ships local attributed MTG artwork instead of runtime hotlinks", () => {
  const images = [
    "sol-ring-art.webp",
    "sol-ring-card.webp",
    "swords-to-plowshares-art.webp",
    "swords-to-plowshares-card.webp",
    "arcane-signet-art.webp",
    "arcane-signet-card.webp",
  ];
  for (const image of images) {
    const asset = statSync(
      new URL(`../public/images/mtg/${image}`, import.meta.url),
    );
    assert.ok(asset.isFile(), image);
    assert.ok(
      asset.size > 20_000,
      `${image} should contain a real image asset`,
    );
  }
  const data = readFileSync(
    new URL("../lib/site-data.ts", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(data, /https:\/\/cards\.scryfall\.io/);
  assert.match(data, /imageCredit: 'Sol Ring · Titus Lunter'/);
});

test("uses the four-card SVG and preserves the seven-card logo backup", () => {
  const logoComponent = readFileSync(
    new URL("../components/logo.tsx", import.meta.url),
    "utf8",
  );
  const logoAssetUrl = new URL(
    "../public/images/tcgrec_logo_4_cards_diamond_NE_stretched.svg",
    import.meta.url,
  );
  const logoBackupUrl = new URL(
    "../public/images/tcgrec_logo_7_cards_diamond_NE_stretched.svg",
    import.meta.url,
  );
  const logoAsset = readFileSync(logoAssetUrl, "utf8");
  const logoBackup = readFileSync(logoBackupUrl, "utf8");

  assert.ok(statSync(logoAssetUrl).isFile());
  assert.ok(statSync(logoBackupUrl).isFile());
  assert.match(logoComponent, /tcgrec_logo_4_cards_diamond_NE_stretched\.svg/);
  assert.doesNotMatch(logoComponent, /logo__mark/);
  assert.equal((logoAsset.match(/<use href="#deck-card"/g) ?? []).length, 4);
  assert.equal((logoBackup.match(/<use href="#deck-card"/g) ?? []).length, 7);
  for (const color of ["#75e5cb", "#43c8ae", "#129d88"]) {
    assert.match(logoAsset, new RegExp(color));
  }
  assert.match(logoBackup, /#0a7867/);
  assert.doesNotMatch(logoAsset, /#08aff6|#078ef6|#0874ed|#0759c7/);
});

test("uses the vector card hero without changing the homepage content", () => {
  const homepage = readFileSync(
    new URL("../app/page.tsx", import.meta.url),
    "utf8",
  );
  const styles = readFileSync(
    new URL("../app/globals.css", import.meta.url),
    "utf8",
  );
  const heroAssetUrl = new URL(
    "../public/images/tcgrec-hero-cards.svg",
    import.meta.url,
  );
  const heroAsset = readFileSync(heroAssetUrl, "utf8");
  const heroOverlay = readFileSync(
    new URL("../components/homepage-hero-art.tsx", import.meta.url),
    "utf8",
  );

  assert.ok(statSync(heroAssetUrl).isFile());
  assert.match(heroAsset, /viewBox="0 0 1440 680"/);
  assert.match(heroAsset, /<g id="card">/);
  assert.match(heroAsset, /<g id="back">/);
  assert.doesNotMatch(heroAsset, /<image\b/);

  assert.match(styles, /url\(["']\/images\/tcgrec-hero-cards\.svg["']\)/);
  assert.match(
    homepage,
    /<HomepageHeroArt cards=\{siteConfig\.homepageHeroCards\}/,
  );
  assert.match(homepage, /getTcgSiteConfig\(\)/);
  assert.match(heroOverlay, /translate\(1150 150\) rotate\(20 95 137\)/);
  assert.match(heroOverlay, /translate\(1020 175\) rotate\(-2 95 137\)/);
  assert.match(
    heroOverlay,
    /translate\(870 465\) rotate\(-17 48 69\) scale\(\.48\)/,
  );
  assert.match(heroOverlay, /clipPath="url\(#homepage-hero-card-clip\)"/);
  assert.match(
    styles,
    /\.hero__card-overlays \{[^}]*width: max\(100cqw, 211\.7647cqh\);/,
  );
  assert.match(styles, /\.hero \{[^}]*background-size: cover;/);
  assert.match(
    styles,
    /@media \(max-width: 1023px\)[\s\S]*background-position: 60% center;/,
  );
  assert.match(
    styles,
    /@media \(max-width: 767px\)[\s\S]*background-position: 68% center;/,
  );
  assert.doesNotMatch(
    styles,
    /\.hero__(?:scene|moon|city|cards|figure|slogan)/,
  );
  assert.doesNotMatch(
    homepage,
    /hero__(?:scene|moon|city|cards|figure|slogan)/,
  );

  const normalizedHomepage = homepage.replace(/\s+/g, " ");
  for (const text of [
    "✦ For every TCG. A better deck.",
    "Discover.",
    "Build.",
    "Play Smarter.",
    "Card recommendations, deck optimization, card discovery, and the best places to buy—all in one place for every TCG you love.",
    "Search cards, decks, or games…",
    "Find Card Upgrades",
    "Optimize a Deck",
    "Discover New Cards",
    "Compare Prices",
  ]) {
    assert.match(
      normalizedHomepage,
      new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    );
  }
});

test("fetches real card data from live catalog APIs instead of static samples", () => {
  const cardsPage = readFileSync(
    new URL("../app/cards/page.tsx", import.meta.url),
    "utf8",
  );
  const crossGameSearch = readFileSync(
    new URL("../components/cross-game-card-search-page.tsx", import.meta.url),
    "utf8",
  );
  const multiGameCatalog = readFileSync(
    new URL("../lib/multi-game-catalog.ts", import.meta.url),
    "utf8",
  );

  // The neutral route delegates to the cross-game search, which owns the unified live request.
  assert.doesNotMatch(
    cardsPage,
    /from ['"]@\/lib\/site-data['"]/,
    "cards/page.tsx must not import from lib/site-data",
  );
  assert.match(cardsPage, /CrossGameCardSearchPage/);
  assert.match(
    crossGameSearch,
    /multi-game-catalog/,
    "cross-game card search must import from the unified catalog adapter",
  );

  // The provider key is server-only and curated placeholders are not catalog results.
  assert.match(
    multiGameCatalog,
    /TCGAPI_KEY/,
    "multi-game catalog must use its server-only provider key",
  );
  assert.doesNotMatch(crossGameSearch, /searchCuratedCards/);
  // The catalog adapter must never be a client component.
  assert.doesNotMatch(
    multiGameCatalog,
    /^["']use client["']/m,
    "multi-game catalog must not be a client component",
  );
});

test("builds the MTG shop from live cards and internal TCGRec offers only", () => {
  const shopPage = readFileSync(
    new URL("../app/shop/page.tsx", import.meta.url),
    "utf8",
  );
  const cardPage = readFileSync(
    new URL("../app/[page]/cards/[slug]/page.tsx", import.meta.url),
    "utf8",
  );
  const cardDetailPage = readFileSync(
    new URL("../components/card-detail-page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(shopPage, /searchCards\(/);
  assert.match(shopPage, /card\.scryfallId/);
  assert.match(shopPage, /cardPath\(game, card\.name\)/);
  assert.match(shopPage, /BestOfferAction/);
  assert.doesNotMatch(
    shopPage,
    /marketplaceLinks|TCGplayer|Cardmarket|Card Kingdom/,
  );
  assert.doesNotMatch(shopPage, /localhost:3001|MTGCUBEREC_URL/);
  assert.match(cardPage, /CardDetailPage/);
  assert.match(cardDetailPage, /cardSlug\(item\.name\) === slug/);
  assert.match(cardDetailPage, /OfferPicker/);
  assert.match(cardDetailPage, /listPublicOffers/);
  assert.doesNotMatch(
    cardDetailPage,
    /marketplaceLinks|TCGplayer|Cardmarket|Card Kingdom/,
  );
  assert.doesNotMatch(cardDetailPage, /localhost:3001/);
  assert.match(
    shopPage,
    /Reference prices come from the MTGCubeRec card cache/,
  );
  assert.match(
    shopPage,
    /card\.name\.toLocaleLowerCase\(\)\.includes\(normalizedQuery\)/,
  );
  assert.doesNotMatch(shopPage, /Demonstration prices only/);
  assert.match(shopPage, /page:\s*currentPage/);
  assert.match(shopPage, /pageSize:\s*12/);
});

test("ships a privacy-aware, contextual shopping-list workflow", () => {
  const layout = readFileSync(
    new URL("../app/layout.tsx", import.meta.url),
    "utf8",
  );
  const provider = readFileSync(
    new URL("../components/shopping-list-provider.tsx", import.meta.url),
    "utf8",
  );
  const addButton = readFileSync(
    new URL("../components/add-to-shopping-list-button.tsx", import.meta.url),
    "utf8",
  );
  const listPage = readFileSync(
    new URL("../components/shopping-list-page.tsx", import.meta.url),
    "utf8",
  );
  const shopPage = readFileSync(
    new URL("../app/shop/page.tsx", import.meta.url),
    "utf8",
  );
  const cardPage = readFileSync(
    new URL("../app/[page]/cards/[slug]/page.tsx", import.meta.url),
    "utf8",
  );
  const cardDetailPage = readFileSync(
    new URL("../components/card-detail-page.tsx", import.meta.url),
    "utf8",
  );
  const routes = readFileSync(
    new URL("../lib/game-routes.ts", import.meta.url),
    "utf8",
  );

  assert.match(layout, /ShoppingListProvider/);
  assert.match(provider, /readPrivacyPreferences/);
  assert.match(provider, /PRIVACY_EVENT/);
  assert.match(provider, /persistShoppingList/);
  assert.match(addButton, /addItem/);
  assert.match(shopPage, /AddToShoppingListButton/);
  assert.match(cardPage, /CardDetailPage/);
  assert.match(cardDetailPage, /AddToShoppingListButton/);
  assert.match(listPage, /setQuantity/);
  assert.match(listPage, /setFinish/);
  assert.match(listPage, /setCondition/);
  assert.match(listPage, /removeItem/);
  assert.match(listPage, /shoppingListCsv/);
  assert.match(listPage, /shoppingListText/);
  assert.match(listPage, /LiveBestOfferAction/);
  assert.doesNotMatch(
    listPage,
    /tcgPlayerMassEntryUrl|marketplaceLinks|TCGplayer|Cardmarket|Card Kingdom/,
  );
  assert.match(routes, /shoppingListPath/);
  assert.doesNotMatch(routes, /shopping-list\?game=/);
});

test("ships contextual Shop mass entry using the shared card-list input", () => {
  const neutralRoute = readFileSync(
    new URL("../app/shop/mass-entry/page.tsx", import.meta.url),
    "utf8",
  );
  const contextualRoute = readFileSync(
    new URL("../app/[page]/shop/mass-entry/page.tsx", import.meta.url),
    "utf8",
  );
  const massEntry = readFileSync(
    new URL("../components/shop-mass-entry.tsx", import.meta.url),
    "utf8",
  );
  const deckBuilder = readFileSync(
    new URL("../components/deck-builder.tsx", import.meta.url),
    "utf8",
  );
  const sharedInput = readFileSync(
    new URL("../components/card-list-input.tsx", import.meta.url),
    "utf8",
  );
  const shopPage = readFileSync(
    new URL("../app/shop/page.tsx", import.meta.url),
    "utf8",
  );
  const routes = readFileSync(
    new URL("../lib/game-routes.ts", import.meta.url),
    "utf8",
  );

  assert.match(neutralRoute, /ShopMassEntryPage/);
  assert.match(contextualRoute, /magic-the-gathering/);
  assert.match(massEntry, /CardListInput/);
  assert.match(massEntry, /\/api\/marketplace\/mass-entry/);
  assert.match(massEntry, /\/api\/cart\/marketplace-items/);
  assert.match(massEntry, /auth\/signin\?returnTo=/);
  assert.doesNotMatch(massEntry, /auth\/signin\?returnPath=/);
  assert.match(deckBuilder, /CardListInput/);
  assert.match(sharedInput, /parseDeckList/);
  assert.match(shopPage, /shopMassEntryPath/);
  assert.match(shopPage, /Open Shop Bulk\s+Search/);
  assert.doesNotMatch(shopPage, /Open Shop mass\s+entry/i);
  assert.match(routes, /shopMassEntryPath/);
  assert.doesNotMatch(massEntry, /TCGplayer|Cardmarket|Card Kingdom/);
});

test("places Shop category selectors above results without Mass entry", () => {
  const shopPage = readFileSync(
    new URL("../app/shop/page.tsx", import.meta.url),
    "utf8",
  );
  const selectorStart = shopPage.indexOf(
    '<section className="shop-category-strip">',
  );
  const resultsStart = shopPage.indexOf(
    '<section className="content-section content-section--tint shop-results-section">',
  );
  const selectorNav = shopPage.match(
    /<nav className="gear-filters" aria-label="Shop categories">([\s\S]*?)<\/nav>/,
  );

  assert.ok(
    selectorStart > shopPage.indexOf('className="page-hero shop-hero"'),
  );
  assert.ok(resultsStart > selectorStart);
  assert.ok(selectorNav);
  assert.match(selectorNav[1], />\s*All\s*</);
  assert.match(selectorNav[1], />\s*Cards\s*</);
  assert.match(selectorNav[1], />\s*Accessories\s*</);
  assert.match(selectorNav[1], />\s*Sellers\s*</);
  assert.doesNotMatch(selectorNav[1], /Mass entry|shopMassEntryPath/);
});

test("documents path-based identity and query-only search state for agents", () => {
  const rootAgents = readFileSync(
    new URL("../../AGENTS.md", import.meta.url),
    "utf8",
  );
  const tcgAgents = readFileSync(
    new URL("../AGENTS.md", import.meta.url),
    "utf8",
  );

  for (const instructions of [rootAgents, tcgAgents]) {
    assert.match(instructions, /route segments|hierarchical routes/i);
    assert.match(instructions, /search text,[\s\S]{0,100}pagination/i);
    assert.match(instructions, /\?game=/);
    assert.match(instructions, /game-neutral[\s\S]{0,250}\/cards/i);
    assert.match(instructions, /server-to-server/i);
    assert.match(instructions, /port 3003/i);
    assert.match(instructions, /reloads[\s\S]{0,100}(different|another)/i);
  }
});

test("ships a unified Medusa-backed Shop that keeps secrets and browsers on tcg-main", () => {
  const read = (path) =>
    readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const store = read("lib/medusa-store.ts");
  const session = read("lib/cart-session.ts");
  const routes = read("lib/game-routes.ts");
  const middleware = read("middleware.ts");
  const addRoute = read("app/api/cart/items/route.ts");
  const lineRoute = read("app/api/cart/items/[lineId]/route.ts");
  const checkoutRoute = read("app/api/checkout/route.ts");
  const checkoutForm = read("components/checkout-form.tsx");
  const addToCart = read("components/add-to-cart-form.tsx");
  const cartView = read("components/cart-view.tsx");
  const header = read("components/site-header.tsx");
  const shopPage = read("app/shop/page.tsx");
  const env = read(".env.example");
  const toolPage = read("app/[page]/[tool]/page.tsx");

  // Server-only configuration: never exposed to the browser bundle.
  assert.match(store, /MEDUSA_PUBLISHABLE_KEY/);
  assert.match(store, /MEDUSA_BACKEND_URL/);
  assert.match(store, /x-publishable-api-key/);
  assert.match(store, /AbortSignal\.timeout/);
  assert.doesNotMatch(store, /NEXT_PUBLIC_/);
  assert.doesNotMatch(store, /^["']use client["']/m);
  assert.match(env, /MEDUSA_PUBLISHABLE_KEY/);
  assert.doesNotMatch(env, /NEXT_PUBLIC_MEDUSA/);
  for (const client of [checkoutForm, addToCart, cartView, header]) {
    assert.doesNotMatch(client, /MEDUSA_|localhost:9000/);
  }

  // Medusa v2 prices are major units: no cents conversion anywhere in the storefront.
  for (const source of [store, checkoutForm, addToCart, cartView]) {
    assert.doesNotMatch(source, /\/ ?100\b/);
  }

  // Cart cookie is httpOnly and every mutation is origin-checked and validated.
  assert.match(session, /cartCookieOptions/);
  for (const route of [addRoute, lineRoute, checkoutRoute]) {
    assert.match(route, /rejectCrossOrigin/);
    assert.match(route, /storeErrorResponse|NextResponse\.json/);
  }
  assert.match(addRoute, /parseQuantity/);
  assert.match(addRoute, /isStoreId\("variant"/);
  assert.match(lineRoute, /isStoreId\("line"/);
  assert.match(checkoutRoute, /validateCheckoutPayload/);
  assert.doesNotMatch(session, /error\.stack|error\.message/);

  // Game context stays in the path; Shop is the only primary storefront.
  assert.match(routes, /"shop"/);
  assert.doesNotMatch(
    routes.match(/GAME_TOOLS = \[[\s\S]*?\]/)?.[0] ?? "",
    /"gear"/,
  );
  assert.match(routes, /export function cartPath/);
  assert.match(routes, /export function checkoutPath/);
  assert.doesNotMatch(routes, /(?:cart|checkout|gear)[^\n]*\?game=/);
  assert.match(toolPage, /case "shop"/);
  assert.doesNotMatch(header, />Gear</);
  assert.match(header, /\/api\/cart/);
  assert.match(middleware, /_next\/static\|_next\/image\|favicon\.ico/);

  // Browser-visible navigation never leaves port 3003.
  for (const source of [addToCart, cartView, checkoutForm]) {
    assert.doesNotMatch(source, /localhost:(3001|9000)|MTGCUBEREC_URL/);
  }

  // The shop landing keeps MTG card search and adds gear for every game.
  assert.match(shopPage, /FeaturedGear/);
  assert.match(shopPage, /Cards, sellers, and table gear in one shop\./);
  assert.match(shopPage, /BestOfferAction/);
  assert.match(shopPage, /searchCards\(/);
});
