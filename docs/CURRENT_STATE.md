# Current State

> Snapshot of what is currently implemented and verified in the codebase.
> Update when significant features are completed, removed, or materially changed.
> Do not use this file as a development log or conversation transcript.

---

## Implemented Systems

### Commerce Backend (`apps/medusa-backend`)

- Medusa v2 development server on port 9000 with its CLI/compiler prerequisites managed by the root npm workspace
- Dedicated local PostgreSQL service on port 5434, created and started by the root `dev`, `dev:all`, and `dev:shop` workflows
- Root development commands perform fixed-port and HTTP identity/health checks before migrations or Turbo startup, reusing only a fully healthy existing stack and reporting partial or unhealthy conflicts without starting duplicate workers
- Optional Stripe payment provider and an order notification subscriber for the MTGCubeRec application
- Idempotent seed (`npm run seed`) creating the US region, USD currency, Standard/Express shipping, seven explicit non-card categories (Playmats, Card Sleeves, Deck Boxes, Life Counters, Storage Binders, Protective Pages, and Dice), nine stocked products (17 variants), a fixed-value digital gift-card product, and a sales-channel-linked publishable API key (created if missing). Reruns recategorize seeded products and deactivate the obsolete combined category filters. Prices are major units (9.99 = $9.99)
- Coordinated development marketplace seed (`npm run seed:marketplace-samples` at the repository root) creates ten deterministic Gmail-alias test users alongside Joseph's existing account, then idempotently provisions 11 active sandbox sellers, account-owned addresses, shipping profiles, exact-printing inventory, active offers, and two seller orders per account spanning paid, processing, shipped, and delivered states. Five seller portfolios share the Unhinged printing of `Ach! Hans, Run!` for canonical multi-seller card-page testing. The seller 09/10 fixtures deliberately cover equivalent abbreviated addresses plus a nearby prior address for linkage review. Each order has a reviewable sandbox payout, with the fixture set covering pending, held, ready, paid, failed, and reversed states plus representative eligibility, settlement, transfer-reference, fee, adjustment, and failure fields. Eight customer cases cover every workflow status and priority with participant threads, resolutions, assignments, and sample risk summaries. Shared fixtures live in `@repo/marketplace-sample-data`; reruns do not duplicate inventory ledger quantities, orders, payouts, cases, or messages
- The root `dev` / `dev:all` / `dev:shop` runner calls `scripts/bootstrap-medusa.mjs` after migrations: it re-runs the seed, creates the admin user from `apps/medusa-backend/.env`, and syncs `MEDUSA_PUBLISHABLE_KEY` into `tcg-main/.env.local`, so `npm run dev` alone yields a working gear shop
- Custom marketplace module with seller profiles, shipping settings, typed card/accessory sale inventory, immutable adjustments, offers, grouped cart lines, expiring reservations, buyer/seller orders, seller-funded coupons, one-per-order verified seller feedback, one buyer unpacking video per shipped seller order, one immutable seller packing-evidence video per order, held payouts, reports, participant-visible customer cases, explainable case-risk review, and audit events. Coupons can cover an entire shop or selected listings and support percentage/fixed discounts, activation windows, minimum spend, maximum discount, and global/per-buyer redemption limits; checkout revalidates and records each redemption transactionally, allocates the discount to order lines, and calculates seller fees/payouts from discounted merchandise. Card rows preserve exact-printing identity; accessory rows use the shared seven-category taxonomy with seller-authored titles, descriptions, condition, quantity, and owned photos. Atomic database transactions lock and revalidate the final available unit during reservation and checkout; self-purchases and self-feedback are rejected; feedback submission confirms receipt and transactionally recalculates seller rating aggregates; unpacking-video registration rechecks buyer ownership and shipment state; packing-video registration rechecks seller ownership and defaults to private evidence; scheduled cleanup releases expired holds
- Signed short-lived TCGRec identity assertions protect internal marketplace routes. Public reads use strict DTOs, and production real-money checkout is blocked unless sandbox mode is deliberately disabled with a non-system marketplace payment provider
- Custom digital gift-card module with encrypted redemption codes and private print tokens, idempotent post-capture activation, SMTP delivery, printable bearer-token views, balance reservations backed by Medusa cart credit lines, scheduled hold expiry, and paid-order consumption. Gift-card value is never activated from order placement alone

### TCGRec Website (`tcg-main`)

- Standalone Next.js 14 multi-game website on port 3003, isolated from `mtg-main` and included in root `npm run dev` through the `apps/tcg-main` workspace link. Root `dev:https`, `dev:all:https`, and `dev:shop:https` modes generate a locally trusted localhost/LAN certificate, select or accept a private `TCGREC_DEV_HOST`, bind TCGRec for phone access, and automatically give scan QR codes the matching HTTPS origin
- Site-specific bottom cookie banner and `/privacy` preference center backed by the shared headless `@repo/cookie-consent/react` manager and separate TCGRec catalog/plain-CSS presentation. Strictly necessary storage remains active; functional, analytics, and marketing categories default off, choices expire after six months or a policy change, reject and accept have equal prominence, footer and signed-in account settings permit withdrawal, and GPC forces marketing off. Choices remain browser-scoped rather than becoming account data. Functional withdrawal removes deck drafts and the shopping list; TCGRec currently loads no analytics or marketing provider
- Responsive homepage based on the TCGRec visual brief, using a custom seven-card SVG wordmark, a lightweight vector trading-card hero in the product's mint/teal palette, attributed local Scryfall/Wizards card imagery for MTG, and original CSS artwork for the other game placeholders. Administrators can select up to three exact catalog printings for the hero's existing right, center, and lower front-card slots; safe card images overlay the unchanged SVG transforms and empty slots retain their vector faces. A reusable, labeled `tcgrec_homepage_banner` slot below the hero renders the selected safe uploaded image or responsive shop/card creative, with a first-party Shop house fallback; raw HTML and script ads are excluded
- Game-first global navigation with configurable desktop/mobile mega menus. Reviewed defaults now cover card and advanced search, deck tools, recommendations, shopping lists, marketplace and seller workflows, editorial/community/support destinations, neutral discovery, and Magic set/release browsing. Administrators can reload that complete set, compose or duplicate ordered link lists, action groups, promotional callouts, and nested items, choose suggested internal paths and supported games, target menus by game/context, and use `{game}` in internal routes. The header uses one exclusive top-level menu state across configured menus and the game switcher, so opening a menu closes the prior one on desktop and mobile. A validated browser-persisted game selection remains active across neutral pages and reloads until another game is chosen. Readable root-level game URLs include a native TCGRec `/magic-the-gathering` landing that stays on port 3003 and a `/magic` rewrite to the same implementation. Every contextual tool uses a hierarchical game route such as `/magic-the-gathering/shop` or `/pokemon-tcg/deck-builder`; generic routes reuse the same components without a game filter, and legacy `?game=...` selectors permanently redirect while retaining only valid search/filter parameters
- Neutral `/cards` and non-Magic game card routes use a server-only TCG API adapter only for current searchable card identity, printing metadata, and images across all six supported games; provider price and listing fields are discarded and curated placeholders are no longer returned as catalog results. Any displayed cost comes exclusively from active internal TCGRec seller offers. Advanced live MTG CardCache search stays under `/magic-the-gathering/cards` (also available through the `/mtg/*` short rewrite) and includes image/text result views plus color, type-line, rarity, rules, legality, stat, price, printing, and variant facets
- Discovery feed, article directory and detail routes, and a unified paginated Shop with descriptive card/product links, live internal seller card and accessory offers, and cached reference prices. The Shop's All, Cards, Accessories, and Sellers selectors sit directly above its result listings; Mass Entry remains a separate workflow rather than a result category. `/shop/sellers` provides a searchable, location-filtered directory of active sellers with live inventory, ratings, fulfillment, and starting-total comparisons before opening a storefront. TCGRec displays no external card sellers or marketplace handoffs. Shopping lists retain privacy-gated exact printings and exports; available offers and buyer-confirmed add-to-cart actions appear in Shop, MTG card details, shopping lists, and canonical recommendations. Neutral `/shop/mass-entry` and contextual `/magic-the-gathering/shop/mass-entry` reuse the shared deck-list input/parser, accept printing and condition preferences, resolve the lowest landed internal offers, add selected quantities sequentially to the TCGRec cart, and preserve unavailable catalog cards through the shopping list
- Public seller-acquisition path with persistent header, homepage, Shop, account, and footer entry points; the indexable `/sellers` landing focuses new sellers on passwordless account creation, the three setup steps, supported inventory-intake methods, and the first listing before returning them to the `/sell` workspace. The former `/for/sellers` campaign URL permanently redirects to `/sellers`. `/sell` explains requirements and built-in digital seller tools before authenticated profile setup, while `/sell/guide` provides a public seller handbook with readiness milestones, first-listing steps, condition standards, full-cost pricing guidance, packing supplies, tracked fulfillment, customer service, and explicit sandbox/payout boundaries; inventory, orders, and settings link back to the relevant guidance. The seller workspace supports terms/eligibility onboarding, shop-wide and selected-listing coupon management at `/sell/coupons`, faceted catalog search that returns every matching exact printing, and mobile card scanning with client-side image resizing, optional server-side recognition, explicit candidate confirmation, temporary private photos, and an opt-in to retain confirmed scans as listing photos. Desktop sellers can pair an unauthenticated phone through a rate-limited opaque 10-minute QR link; its rear camera opens immediately in secure contexts, captures steady card-shaped frames automatically, and queues up to 12 recognized cards while requiring a scene change between captures. The authenticated desktop receives the live queue through SSE with polling fallback and can confirm each printing and add inventory inline. Manual capture/upload remains available when live camera access is unavailable. Sellers can also add non-card inventory through `/sell/inventory/add/accessory` in the Playmats, Card Sleeves, Deck Boxes, Life Counters, Storage Binders, Protective Pages, and Dice categories, with a bounded description, condition, quantity, and optional authenticated photo. Card and accessory rows share quantity adjustments, draft listing creation, exact and percentage bulk pricing, publish/pause/remove actions, seller-private order pick lists, cart/checkout, tracking, and operational insights. Listing management defaults to a compact table, can switch to a dense card view, and shows seller-uploaded imagery before catalog artwork in both layouts. Card-only CSV/list imports remain catalog-authoritative. Public `/shop/sellers/{seller-slug}` landing pages expose only active available offers from the unified Shop and add seller identity, rating, location, return and fulfillment guidance, share controls, item-aware imagery, direct cart actions, card/accessory/category facets, sorting, and paginated inventory URLs for seller-led promotion
- Competitive discovery and support coverage now includes unified `/search` and game-context search with accessible debounced header suggestions across live cards, connected gear, articles, games, and deck tools; advanced Magic search adds set, collector-number, and finish facets. `/magic-the-gathering/sets` provides a catalog-backed searchable set directory, `/{code}` set pages link exact printings, and `/magic-the-gathering/releases/new` plus `/releases/upcoming` separate released and verified future-dated catalog entries. Upcoming releases expose account waitlists and active exact-printing preorder inventory from verified sellers. Canonical Magic card pages treat the card-name URL as an all-printings marketplace, group its live offers by printing, filter them by condition, and link every printing to a durable provider-printing route; exact routes scope the marketplace to that one printing. They distinguish catalog reference prices from internal seller offers and include product structured data. `/help` supplies searchable category and article templates for shipping, order status, returns, buyer safeguards, condition standards, seller operations, passwordless access, and privacy. Branded not-found and recoverable error views keep search, Shop, and Help Center paths available.
- One cart badge and `/cart` read model for Medusa platform products and seller fulfillment groups. The versioned httpOnly cart cookie remains backward-compatible with the legacy platform cart ID; sandbox checkout processes one group at a time and revalidates authoritative totals, versions, availability, shipping, fees, and address before conversion
- Neutral `/gift-cards` purchase flow with $25/$50/$100 values, recipient/sender/message personalization, recipient email or purchaser print-link delivery, digital-only billing checkout, post-capture activation, private print certificates, and checkout redemption. Gift cards use their own platform order and cannot purchase another gift card
- Seller onboarding requires a complete private ship-from/return address stored in the seller's operational record. `/sell/settings` can replace the saved default through an audited update that omits full address details from the audit payload. Seller fulfillment at `/sell/orders` prefills that address, permits a one-label override, compares live EasyPost carrier rates from a platform account, buys printable 4 × 6 PDF labels without requiring seller carrier credentials, verifies quote ownership, persists provider/cost/service/tracking/label metadata, and retains manual tracking as a fallback. Sellers may attach one signature-checked 100 MB packing video as immutable order evidence, keep it private to themselves and administrators, or explicitly share/revoke buyer access through an audited toggle. Buyer marketplace order history exposes a placed/in-transit/delivered tracker, seller groups, exact purchased cards, tracking, any shared packing video, receipt confirmation, one verified 1–5 rating with a public comment, and one optional unpacking video per shipped seller order. MP4/WebM/MOV/M4V uploads are participant-authorized before storage, content-signature checked, registered immutably with Medusa, and removed from object storage if registration fails. A durable case thread covers item, delivery, refund, counterfeit, payment, or scam concerns. Sellers answer the same thread from fulfillment; buyer, seller, and moderator messages and the eventual resolution remain visible to both participants. Seller storefronts show recent verified feedback without buyer identity. Cancellation remains pre-shipment, refund review remains available after delivery, and requests preserve order history; offer reporting enters the same administrator exception queue
- `/shop` and contextual Shop routes are the only storefronts. Legacy Gear URLs permanently redirect to local Shop product/category routes and Gear is absent from primary navigation. Real-money card payments and payouts remain disabled pending provider/compliance completion
- Public announcement rendering from a validated shared `@repo/tcg-config` contract and durable contact submissions in the existing application database; SMTP delivery status is retained without coupling form acceptance to external mail availability
- Account-focused `/sponsored-users` and `/feedback` experiences with passwordless signup return paths and one guided form for bug reports or feature ideas. The same-origin TCGRec endpoint rechecks account/site access and submits through shared `@repo/feedback` contracts into the existing cross-site product-feedback queues with source-site attribution. TCGRec Admin can retain an optional AI-polished issue draft, create one linked GitHub issue from either the reviewed draft or original submission, and audit both actions; reporter contact details stay out of the GitHub payload. For signed-in TCGRec bug reports, global administrators can open the reported page in an audited, read-only 15-minute support session as the reporter without replacing their console login; a persistent banner identifies the mode and all public-site mutations are blocked until exit or expiry
- Member referral loop with one permanent `/refer/{code}` invite per signed-in account, a conversion-focused public landing, native copy/share controls, and a private `/referrals` dashboard for total visits, unique visitors, new-account conversions, and conversion rate. Attribution uses a hashed opaque first-party browser token for up to 30 days; only accounts created after the visit count, self/existing/duplicate conversions are rejected, and referred-user identity is never shown to the referrer
- CMS-driven game feature pages at `/{game-slug}/features/{slug}` with release, affiliate, editorial, collection, campaign, event, guide, and deck templates. Ordered copy, profile, quote, timeline, FAQ, internal-link, feature, callout, and exact-printing card blocks are normalized server-side; card blocks resolve live catalog details and internal TCGRec seller offers into the existing cart flow without storing price or offer data in Strapi. Affiliate pages require a disclosed first-party code, which is preserved from cart line to marketplace order line without changing offer rank or sending buyers to external sellers
- Ad-ready persona pages at `/for/collectors` and `/for/deck-builders` provide focused, indexable campaign destinations with internal conversion paths and explicit boundaries around browser-local decks and reference pricing
- The indexable `/buyers` landing guides players from deck import through explained recommendations to exact-printing shopping lists and available internal seller offers, while keeping reference prices and unavailable cards clearly distinguished from purchasable inventory
- The labeled `tcgrec_homepage_banner` slot resolves one active custom-image placement from the shared core database on each request, rejects unsafe/incompatible creative data, and falls back to the local TCGRec Gear house ad
- The indexable `/creators` landing page gives video, stream, podcast, and article creators a realistic path through public card search, discovery, deck-building, and recommendation tools; it sets expectations around creator-owned editorial judgment, fact-checking, sourcing, and disclosures, and provides direct discovery and collaboration paths
- Local route/content regression checks plus strict TypeScript and production build commands; development and production Next.js artifacts use separate output directories so build verification cannot corrupt either public dev server or interrupt TCGRec's MTGCubeRec-backed OTP sign-in
- Signed-in `/marketplace` tools persist card/exact-printing watchlists, saved searches, restock alerts, seller follows, printing preference profiles, preorder waitlists, rewards, trade-in credit, and seller-created buylist/bundle/announcement extensions in the shared core database. Purchases, reviews, referrals, and promotions award points; accepted trade-ins become checkout credit. Mass Entry minimizes combined card, quoted shipping, and seller-group cost across bounded seller subsets
- `/sell/operations` provides cost/profit/margin accounting, bulk condition/quantity/price/listing edits, saved or immediately applied internal-competition/reference/minimum-margin repricing, printable barcode/location labels, rate comparison and carrier-label purchase, batch fulfillment, vacation mode, CSV tax summaries, and return-label/inspection/partial-resolution records. `/sell/coupons` also supports seller sales, minimum-order rules and free-shipping thresholds. Medusa owns every commerce mutation and audit event; paused sellers retain their storefront and inventory while new offers are unavailable
- `/auth/account` provides per-trigger in-app/email/SMS/push cadence preferences, multiple normalized defaultable shipping addresses, passkey enrollment, recent-device revocation, self-service JSON export/deletion, persisted reduced-motion/type/contrast/image-description preferences, optional seller/buyer/judge/creator badges, and verified backup email/phone recovery channels. Seller and established-buyer badges are derived from account state; administrators assign or revoke judge and approved-creator badges from user detail. Sensitive account changes require a fresh ten-minute OTP or passkey step-up proof. Passkey assertions are verified by the shared `mtg-main` authority and issue the existing shared session
- No separate TCGRec database; marketplace inventory, reservations, orders, and payouts live in Medusa, while account-owned TCGRec preferences and extensions live in the shared core database and catalog access remains behind server-only adapters

### TCGRec Admin (`apps/tcg-admin`)

- Separate Next.js 14 operations console on loopback port 3004, included in the root development preflight and quick-launch panel but absent from public navigation
- Dashboard, field-selectable user search (including administrator-only lookup against active HMAC-protected TCGRec sign-in IP, IP-network, and device/fingerprint signals), and a user-detail view with encrypted-at-rest exact sign-in infrastructure, marketplace inventory/listing/sales/purchase totals, and inline side-by-side related-account comparison. The comparison shows exact currently-purchasable inventory shared by both sellers with quantities and prices, plus account-saved and historical buyer addresses with formatting-tolerant similarity, postal/city/region proximity, and distance when stored coordinates are available. Explainable matching combines exact security signals, normalized names and addresses, locality, and weighted sell-list overlap. User moderation includes global controls, per-site bans, and separate revocable/expiring restrictions for buying, selling, and posting articles; a TCGRec site ban remains the “everything” option. Buying and selling restrictions are enforced at the corresponding public mutation boundaries, and selling restrictions suspend active marketplace sellers. Risk review is limited to moderators with user-ban authority, records an audit event, requires acknowledgement before any restriction, and never automatically sanctions a linked account. The console also provides delegated moderation grants, contact triage with internal notes and delivery state, bug and feature-request workflows, public announcement, homepage hero-card, and structured mega-menu management, audited image-ad selection for registered TCGRec slots, registry-driven notification policy controls, immutable audit browsing, and bounded service-health checks
- Administrator-only visual site map covering every public TCGRec and admin page template plus compatibility redirects and rewrites. Enumerable dynamic routes retain a compact launch icon that opens a modal for choosing a concrete page or slug instead of placing selectors in the route list or opening literal bracketed links; private token and database-ID routes stay non-navigable. The page also reads the latest ignored local admin-test report, shows pass/fail counts, and links each count to its filtered case list. Route-discovery regression coverage still requires the maintained inventory to change whenever page files change
- Shared OTP/session authority with TCGRec and MTGCubeRec, including a site-neutral identity endpoint and fresh database role, grant, and site-ban checks for every protected operation
- Deny-by-default access for platform `ADMIN` accounts or actively granted site `MODERATOR` accounts. The `VIEWER`, `CONTENT_MODERATOR`, `USER_MODERATOR`, and `SITE_ADMIN` hierarchy limits capabilities and delegation per site; administrators retain cross-site authority and optional `TCG_ADMIN_EMAILS` allowlisting
- Independent revocable/expiring bans for MTGCubeRec and TCGRec, plus TCGRec buying, selling, and article-publishing restrictions, while the existing global ban remains platform-wide; delegated moderators see only assigned sites and site-specific MTGCubeRec activity
- Same-origin validated mutations, strict superior-authority and self-action protections, audit logging, no-store/no-index responses, restrictive browser headers, and loopback binding
- Marketplace command center with separate, durable Support, Cases, Sellers, Listings, Orders, Payouts, Reports, and Audit workspaces; each high-volume queue uses server-side free-text search, status filters, and 50-row pagination, while one bounded support lookup searches connected case, seller, listing, order, and report records. Customer-case detail combines participant messages, linked order and account context, related case history, assignment/request/resolution workflows, and explainable risk signals that assist—but never automate—moderator decisions. Seller/listing suspension, order and case resolution, report handling, payout holds, and Medusa audit history remain capability-gated; financial changes remain restricted to platform administrators and every mutation is audited
- A discovery-enforced test suite covering every current admin source module,
  named function, page feature, component interaction, route/auth boundary,
  server action, input/config parser, and marketplace workspace, followed by
  strict type checking and a verified production build through the root
  `npm run test:tcg-admin` completion gate

### core-rec (apps/core-rec)

**Public landing experience**

- Dedicated, database-independent Magic: The Gathering landing page at `/magic-the-gathering` with cube creation, discovery, drafting, auditing, format, learning, and community entry points
- `/magic` rewrites to that single canonical implementation without creating a duplicate page; the former `/games/magic-the-gathering` path permanently redirects to the canonical URL
- Site-specific bottom cookie banner and `/privacy` storage catalog backed by the shared headless `@repo/cookie-consent/react` manager and separate MTGCubeRec catalog/Tailwind presentation, with opt-in optional categories, six-month/versioned browser-scoped choices, equal accept/reject actions, persistent footer plus signed-in profile/settings controls, GPC enforcement, and cleanup of declared optional browser storage. Umami and browser-side Sentry performance/replay monitoring are absent until analytics consent; changing analytics permission reloads the browser lifecycle

**Authentication**

- Shared `@repo/mtg-auth` OTP contracts, storage/delivery lifecycle, and server-side account client used by MTGCubeRec and TCGRec
- Email OTP sign-in (Redis-backed, 6-digit, 10-minute TTL)
- SMS OTP sign-in via Twilio
- Passwordless, no OAuth providers
- Roles: USER, ADMIN, MODERATOR
- Role-based middleware and tRPC procedure guards

**Quality and Regression Protection**

- Jest and Testing Library coverage for unit, integration, component, contract, security, and regression tests
- Playwright coverage for end-to-end, accessibility, performance, security-header, and Storybook visual-regression tests
- Automatic static-route, API-route, tRPC-router, and Storybook-story discovery so new surfaces enter the baseline suite
- Bounded local load testing for `localhost:3001`
- GitHub Actions quality gate with PostgreSQL and Redis services, retained failure artifacts, and path-based triggering

**Cube Management**

- Cube CRUD (create, edit, archive, delete, fork/clone)
- Card management (add, remove, move, tag, notes, key card designation)
- Categories (custom groups with color/icon)
- Maybeboard (cards under consideration)
- Tokens board
- Custom cube lists (watchlists, sideboard ideas, etc.)
- Cube collaborators (editor/viewer roles)
- Cube templates (admin-created blueprints)
- Password-protected cubes
- Cube status lifecycle (WIP → Testing → Stable → Retired)
- Cube primer (long-form description with sections)

**Draft System**

- Synchronous and asynchronous draft modes
- Human + AI player support (configurable mix)
- Multiple AI draft strategies
- Auto-pick timer support
- Invite tokens (shareable links)
- Password-protected drafts
- Pack passing with stale-pack detection (version counter + idempotency key)
- Post-draft deck building

**Community Features**

- User follow/unblock/mute
- Cube follows, ratings, and reviews
- Leagues (seasons, matches, standings, championships)
- Tournaments
- Inspiration boards
- Blog posts per cube
- Community game log (CubeGame)
- P1P1 voting
- NodeBB forum integration

**Analytics & Reporting**

- Cube analytics (color distribution, mana curve, type/rarity distribution)
- Draft analytics, archetype heatmap, card performance
- Instant cube audit
- Set release impact reports
- Cube snapshots

**Content & Discovery**

- Card search and browsing
- Card cache (Scryfall data with oracle/art tags, rulings)
- Learn section (Strapi CMS integration with AI-assisted article review)
- Discover page
- Featured cubes

**Gamification**

- Achievements, XP, challenge progress

**Admin Features**

- User moderation (ban, hide, flag)
- Cube moderation (hide from listings)
- Strategy A/B testing UI (StrategyConfig, StrategyTest)
- Ad management (AdSense, custom image, custom HTML)
- Feature flags
- Bug report management

**Advertising**

- AdUnit and AdPlacement models
- Named slot system for UI placement
- AdSense, custom image, structured shop/card showcase, and custom HTML ad types
- TCGRec admin shop-ad builder with catalog-backed exact-printing selection, shop branding and click-through validation, live previews, eight responsive card arrangements, and three non-card merchandise arrangements: a flexible one-to-three-item gallery, a single-product spotlight, and a three-item hero mosaic

**Collection & Shopping**

- User card collection
- Wishlist management
- TCGPlayer buy button integration (affiliate program)
- Price drop alerts

**Notifications**

- In-app notification system
- Shared `@repo/notifications` trigger registry and reviewed per-channel defaults
- Registry-driven global-admin controls for in-app, email, SMS, and daily cadence
- Durable event/delivery outbox with verified-recipient SMTP and Twilio dispatch,
  daily recipient grouping, bounded retries, and CRON-secret protection

**Short-Form Video**

- VideoComposition creation UI (`/shorts`, `/p1p1`)
- Multiple video strategies (P1P1, upgrade-this-card, three-cards-one-cut, etc.)
- `video-render-worker` polls DB for pending renders and processes via FFmpeg

**External Integrations (verified in env/code)**

- Scryfall (card data import, bulk download scripts)
- Cloudflare R2 (image/video storage)
- Sentry (error monitoring)
- Google Analytics, Umami Analytics
- NodeBB forum
- Strapi CMS
- OpenAI (article review, feature request AI)
- Twilio (SMS OTP)
- Plunk (transactional + broadcast email)
- TCGPlayer (affiliate buy buttons)

### MTG Analysis Service

**mtg-api (apps/mtg-api)**

- Hono HTTP API on port 4001
- API key authentication
- Routes: cards, sets, replacements, analyses, jobs, evaluations, output-versions, admin, ontology, keyword-synergies
- Full OpenAPI spec stub (paths not yet generated at build time)

**mtg-analysis-worker (workers/mtg-analysis-worker)**

- Pipeline for card pair analysis
- Database job queue processing
- Scryfall bulk ingestion

**mtg-admin (apps/mtg-admin)**

- Internal Next.js admin UI for analysis pipeline
- Routes: cards, evaluation, keyword-synergies, mechanics, review, scoring, sets, validation
- Validation suite groups support nested benchmark collections. The Core Taxonomy v1 modifier fixtures include dedicated Synergy, Effect Coverage, Role Preservation, and Archetype Fit groups with ten focused suites in addition to each original fixture. Automatic Deck Changes keeps its original fixtures under a `Core Taxonomy v1` child group and mirrors the modifier benchmark hierarchy with deck-only tests that do not preselect outgoing or incoming cards. The `Precon Upgrades` collection imports every locally resolvable Commander precon list in DeckCheck's four-page catalog and nests three runnable automatic tests under each precon. Each test receives only the unchanged deck and an upgrade goal, discovers both sides of up to ten swaps, preserves the commander, requires unique candidates outside the original deck, and validates a `DECK_IMPROVED` result; catalog placeholders or decks awaiting local card-catalog updates are reported instead of becoming incomplete benchmarks. Evaluation submissions reuse identical active runs, and the worker reserves evaluation capacity so test jobs cannot be starved by bulk analysis work. Reruns retain every prior run; the admin exposes timestamped per-suite history in a right-side drawer, leaves an open completed result visible while its replacement runs in the background, and recursively reruns all suites in descendant groups. Large group reruns submit at most four queue requests concurrently and show accepted/failed progress before the worker applies its two-run execution cap. Evaluation runs are handled by both the source-mode and compiled analysis-worker entry points.

**Shared packages**

- `@repo/web-utils` — Safe local return paths, route helpers, and slugs
- `@repo/cms-client` — Shared Strapi transport and entry normalization
- `@repo/commerce-links` — Marketplace links, TCGPlayer mass-entry payloads, normalized shopping-list math/export contracts, and the canonical non-card accessory taxonomy
- `@repo/email` — Shared SMTP delivery with a browser-safe HTML helper subpath
- `@repo/gift-cards` — Shared purchase validation, order-line metadata, code normalization, and server-only encrypted credential helpers
- `@repo/notifications` — Cross-site trigger registry, channel policy, immediate/daily scheduling, and digest rendering
- `@repo/feedback` — Shared bug/feature request validation, site attribution, and the server-side feedback-service client used by both public sites
- `@repo/object-storage` — Shared S3-compatible/R2 uploads and public URLs
- `@repo/core-db` — Singleton client for the MTGCubeRec application database
- `@repo/moderation-policy` — Framework-neutral site, capability, hierarchy, delegation, and active-ban rules
- `@repo/account-risk` — Privacy-preserving HMAC signal hashing plus deterministic name, address, and weighted inventory similarity for explainable manual fraud review
- `@repo/mtg-catalog-client` — Read-only card catalog bridge used by TCGRec
- `@repo/mtg-deck-import` — Deck-list format detection and parsing
- `@repo/tcg-config` — Validated framework-neutral contract for public TCGRec site configuration, homepage hero cards, advertising slot registration, and safe image normalization
- `@repo/mtg-scryfall` — Shared raw-card contract, image resolution, and gameplay hashing
- `@repo/mtg-types` — Stable type contracts (ReplacementClassification, ColorRelationship, EffectType, etc.)
- `@repo/mtg-scoring` — Composable replacement/change-vector strategies plus the transparent `deck-strength-v1` Commander estimate. Deck strength reports a 0–100 score, 1–10 EDH estimate, Commander bracket estimate, component scores, detected power signals, and deterministic before/after deltas. Bracket 5 is not inferred without explicit competitive intent.
- `@repo/mtg-domain` — Zod schemas, domain logic
- `@repo/mtg-db` — Prisma client for MTG analysis database (pgvector)
- `@repo/mtg-api-client` — Typed HTTP client for mtg-api
- `@repo/mtg-ui` — Shared React components (Radix UI + Tailwind)
- `@repo/mtg-video` — Video composition types and templates
- `@repo/mtg-video-renderer` — Shared FFmpeg render processor consumed by both workers
- `@repo/typescript-config` — Base TypeScript configuration for apps and workers

---

## Active Development / In-Progress

> Items visible from recent git changes and new files but not fully verified:

- **`core-rec/components/deck-replacer.tsx`** — Deck-level replacement UI component (new file)
- **`core-rec/app/shorts/`** — Short-form video browsing/creation pages
- **`core-rec/lib/strategies/replacement-strategies/auto-select.ts`** — Auto-select strategy (new file)
- **Validation API routes** (`core-rec/app/api/validation/`) — Status unknown
- **Admin strategy A/B testing** (`core-rec/app/admin/strategies/`) — Active development per git status

---

## Known Limitations

- The OpenAPI spec for `apps/mtg-api` is a stub (`paths: {}`) — not yet auto-generated at build time
- `MODERATOR` role is defined in the schema and JWT but is not currently differentiated from `USER` in middleware logic
- The `video-render-worker` uses DB polling (not a message queue) — may have latency under high render volume
- `apps/mtg-admin` has no authentication layer in code — intended for internal network access only; must not be exposed publicly without additional auth
- FFmpeg must be manually installed on any host running `video-render-worker`
- The `mtg-postgres-anon` Docker volume is marked as external and must be created manually before first run

---

## Next Steps

> Only items that are explicitly documented or evidenced in the codebase:

- Complete the `auto-select` replacement strategy (`lib/strategies/replacement-strategies/auto-select.ts`)
- Complete the deck-replacer feature (`components/deck-replacer.tsx`)
- Generate full OpenAPI spec for `apps/mtg-api`
- Clarify and enforce the `MODERATOR` role in middleware
