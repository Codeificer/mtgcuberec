# Architectural Decision Records

> Significant architectural decisions. Update when new decisions are made.
> Do not record trivial implementation details.

---

## ADR-001: Two Separate PostgreSQL Databases

**Decision:** Use two independent PostgreSQL databases — one for core-rec app data (`DATABASE_URL`), one for MTG analysis data (`MTG_DATABASE_URL`).

**Reason:** The MTG analysis pipeline operates independently of the consumer application. Separating concerns allows the analysis service to evolve its schema independently (e.g., adding pgvector) without risking core-rec data. The analysis DB uses the pgvector extension for embedding similarity search, which requires a separate Docker image (`pgvector/pgvector:pg15`).

**Constraint:** `apps/core-rec` must never import `@repo/mtg-db` or access the analysis database directly. Access is mediated exclusively by the `mtg-api` HTTP service.

**Date:** Established with initial monorepo structure.

---

## ADR-002: OTP-Only Authentication (No Passwords, No OAuth)

**Decision:** core-rec uses custom OTP providers (Email OTP and SMS OTP) via NextAuth.js Credentials — no password fields, no third-party OAuth providers.

**Reason:** OTP authentication reduces password management complexity and eliminates common attack vectors (credential stuffing, password reuse). The Credentials provider with custom Redis-backed OTP gives full control over the flow without exposing OAuth tokens or requiring external OAuth app registrations.

**Constraint:** OTPs expire after 10 minutes and are deleted from Redis on first use.

**Date:** Established in initial auth design.

---

## ADR-003: tRPC for core-rec API Layer

**Decision:** core-rec uses tRPC 10 as its API layer rather than REST or GraphQL.

**Reason:** Full end-to-end TypeScript type safety between server and client without manual API contract maintenance. Works seamlessly with React Query for caching and invalidation. The Next.js App Router fetch adapter is used (no req/res objects).

**Consequence:** Adding a new route requires registering it in `server/root.ts`. All inputs must be validated with Zod schemas.

**Date:** Established with initial T3-style project structure.

---

## ADR-004: Hono for mtg-api HTTP Service

**Decision:** The standalone MTG analysis API uses Hono rather than Express or Fastify.

**Reason:** Hono provides a lightweight, edge-compatible HTTP framework with excellent TypeScript support. Its middleware model is simple and the `@hono/zod-validator` integration provides clean request validation.

**Date:** Established when separating the analysis service into its own app.

---

## ADR-005: Turborepo Monorepo

**Decision:** All apps, packages, and workers are managed in a single Turborepo monorepo with npm workspaces.

**Reason:** Shared packages (`@repo/mtg-types`, `@repo/mtg-domain`, etc.) can be developed alongside consuming apps. Turborepo's build caching and dependency graph ensure packages are built in the correct order. A single `npm install` from the root installs all dependencies.

**Consequence:** All packages must have a `build` script. Apps must list shared packages as workspace dependencies (`"@repo/mtg-types": "*"`).

**Date:** Established when the project grew beyond a single app.

---

## ADR-006: Scoring Vectors Derived from Stored PairAnalysis Dimensions

**Decision:** `@repo/mtg-scoring` computes replacement scores from atomic dimensions stored in `PairAnalysis` records. Scoring vectors are not baked into the stored data.

**Reason:** This decoupling allows new scoring vectors to be added (or existing ones reweighted) without re-running the full analysis pipeline. Each vector is an independent module. The stored dimensions are the ground truth; scoring is computed on read.

**Consequence:** Adding a new scoring vector requires only a code change in `@repo/mtg-scoring`. However, changing what gets stored in `PairAnalysis` requires a pipeline rerun.

**Date:** Established in scoring engine design.

---

## ADR-007: Draft Pack Snapshot at Creation Time

**Decision:** `DraftPackCard` stores a full snapshot of card data (name, imageUrl, oracleText, etc.) at draft creation time rather than referencing `CubeCard` records.

**Reason:** Cube owners can add or remove cards while a draft is in progress. Without snapshotting, card changes would affect in-progress drafts, causing display inconsistencies and potential errors. The `removedFromCube` flag marks cards that no longer exist in the cube for historical transparency.

**Date:** Established in draft system design.

---

## ADR-008: core-rec Falls Back to Local Strategies When mtg-api Is Unavailable

**Decision:** When `MTG_API_URL` is not set, `lib/mtg-analysis-client.ts` returns `null` and core-rec uses its local strategy system in `lib/strategies/replacement-strategies/`.

**Reason:** Enables local development and testing without running the full analysis service stack. The local strategies provide a usable fallback; the analysis service provides higher quality recommendations.

**Date:** Established when the analysis service was extracted from core-rec.

---

## ADR-009: DraftTurnAction Uses Client-Generated Idempotency Keys

**Decision:** `DraftTurnAction.actionId` is a `@unique` client-generated idempotency key.

**Reason:** Prevents duplicate turn submissions in real-time drafts where network conditions may cause clients to retry. A second submission of the same `actionId` is rejected at the database level, making the operation safe to retry.

**Date:** Established in draft system design.

---

## ADR-010: VideoRender Jobs Polled from core-rec Database

**Decision:** The `video-render-worker` polls the core-rec PostgreSQL database for pending `VideoRender` jobs rather than using a message queue.

**Reason:** Simplifies infrastructure — no additional queue service (Redis queues, SQS, etc.) required. The worker reads `DATABASE_URL` from its own env file (same connection string as core-rec).

**Consequence:** The render worker has a direct dependency on the core-rec database schema. Schema changes to `VideoRender` must be coordinated with the worker.

**Date:** Established in video feature design.

---

## ADR-011: TCGRec Reuses Strapi with Local Page Fallbacks

**Decision:** TCGRec reads About, Contact, Privacy, and Terms from the same
server-side Strapi v5 service used by MTGCubeRec. It keeps reviewed local
versions of those pages as fallbacks.

**Reason:** Product and legal copy can be updated without a TCGRec deployment,
while a CMS outage or an unpublished entry cannot take essential informational
pages offline. Reusing `STRAPI_URL` and `STRAPI_API_TOKEN` avoids introducing a
second CMS authority.

**Constraint:** The API token must never be exposed to browser code. TCGRec does
not import `mtg-main` source; it owns a small compatible client and only accepts
the supported page slugs.

**Date:** 2026-10-17.

---

## ADR-012: TCGRec Privacy Choices Gate Optional Browser Storage

> Superseded by ADR-023 for consent ownership, defaults, expiry, and cross-site
> reuse. TCGRec's functional-data cleanup remains part of the current design.

**Decision:** TCGRec keeps a versioned, browser-specific privacy record with
essential, functional, analytics, and marketing categories. Essential storage
is always active so the privacy choice and selected navigation game can be
honored. This original decision defaulted functional storage on for the deck
builder and shopping list; ADR-023 changed all optional defaults to off. Disabling functional
storage removes all `tcgrec:deck:*` entries plus `tcgrec:shopping-list:v1`, and
prevents new drafts or list entries from being persisted without clearing the
essential navigation preference.

**Reason:** The deck builder and Phase 1 shopping list are useful without an account or database, but users
need a direct, durable way to control browser persistence. A shared preference
module keeps the settings UI and deck builder on the same contract.

**Constraint:** Analytics and marketing controls express permission only. No
provider is currently loaded, and any future integration must check the stored
category before starting. The preference itself remains essential and is kept
in local storage plus a first-party `tcgrec_privacy` cookie.

**Date:** 2026-10-21.

---

## ADR-013: Game Landing Pages Use Canonical Root-Level Slugs

**Decision:** Public game landing pages use descriptive root-level paths rather
than `/games/<slug>` collections or opaque keys. Each application owns its own
`/magic-the-gathering` implementation. In TCGRec, the former
`/games/magic-the-gathering` path permanently redirects to its local root-level
landing, as do the other legacy game paths. MTGCubeRec's `/magic` remains a rewrite
to its own canonical implementation.

**Reason:** Human-readable canonical URLs are easier to share, establish clear
stable game context inside each product, and avoid leaking internal keys.

**Constraint:** Short aliases must be rewrites, not duplicate App Router pages.
No new game landing page may expose an internal ID/key or use `/games` as its
canonical prefix.

**Date:** 2026-10-19.

## ADR-014: Durable Navigation Context Uses Route Segments

**Decision:** Game-specific TCGRec tools use hierarchical canonical paths such
as `/magic-the-gathering/shop` and `/pokemon-tcg/deck-builder`. Query parameters
are reserved for transient query state: search text, filters, sorting, and
pagination. The selected game, page identity, and other durable resource
selectors do not belong in the query string.

**Reason:** Path-based identity produces readable, shareable URLs, lets the
router and navigation derive context without hidden selectors, and prevents
multiple URL forms from representing the same page.

**Constraint:** Legacy tool URLs containing `?game=...` receive permanent
redirects to their canonical game-first route. The redirect removes `game` and
preserves valid search/filter parameters. Short aliases remain rewrites to one
implementation rather than duplicate pages.

**Date:** 2026-10-19.

## ADR-015: TCGRec Keeps Browser Navigation on Its Own Origin

**Decision:** TCGRec browser-visible links, redirects, form actions, and auth
callbacks remain on the TCGRec origin. `MTGCUBEREC_URL` is a server-to-server
boundary used for the shared OTP/session authority and MTG CardCache reads only.
TCGRec exposes local Magic landing, tool, and descriptive card-detail routes.

**Reason:** A stable product origin prevents surprising cross-application
navigation while preserving one account authority and one trusted MTG data source.

**Constraint:** Game-neutral tools may use generic routes, but once a game is
active all contextual navigation stays under `/{game-slug}`. TCGRec must never
expose port 3001 or `MTGCUBEREC_URL` in client navigation. The header validates
and retains the last selected game across neutral routes and reloads until a
different supported game route is selected.

**Date:** 2026-10-19.

---

## ADR-016: Cross-Application Logic Is Package-Owned by Default

**Decision:** Deterministic utilities, service clients, parsers, infrastructure
adapters, job contracts, and configuration used by multiple workspaces live in
focused `@repo/*` packages. Existing app imports may remain as thin compatibility
facades, but the package is the source of truth. Established behavior receives
characterization tests before it is moved.

**Reason:** A single tested implementation prevents the two websites and the
workers from drifting in URL safety, CMS access, commerce links, email delivery,
storage, deck parsing, Scryfall mapping, API transport, and video rendering.

**Constraint:** Shared ownership does not merge product presentation or data
authority. TCGRec keeps its plain-CSS component tree and cannot import
`@repo/mtg-ui` or application source. `@repo/core-db` and `@repo/mtg-db` remain
separate clients for separate schemas, and consumers gain no new database access
through this refactor.

**Date:** 2026-10-20.

---

## ADR-017: TCGRec Administration Is a Separately Deployed, Deny-by-Default App

**Decision:** TCGRec administration lives in `apps/tcg-admin`, separate from the
public port-3003 component tree. Its default development and production commands
bind to `127.0.0.1:3004`. It reuses the shared OTP/session authority and existing
application database, while public configuration uses the leaf
`@repo/tcg-config` contract.

**Reason:** A separate process reduces accidental public exposure and keeps
administrative presentation, dependencies, routes, and security headers out of
the consumer application. Reusing established account and database authorities
avoids a second identity system or an inconsistent copy of operational data.

**Constraint:** Network isolation is defense in depth only. Middleware and every
server-side read/mutation boundary must independently require a fresh,
non-banned `ADMIN` user; an optional normalized email allowlist may further
narrow access. Mutations must be same-origin, validated, protected against
self-lockout, and audited. The public app must not link to the console, and a
production deployment must place it behind private-network or identity-aware
TLS access rather than exposing port 3004 directly.

**Date:** 2026-10-20.

The global-`ADMIN`-only portion of this decision is superseded by ADR-018. The
separate deployment, repeated authorization, auditing, and network constraints
remain in force.

---

## ADR-018: Moderation Authority Is Site-Scoped and Strictly Hierarchical

**Decision:** Moderation access is represented by a platform `MODERATOR` role
plus an active `SiteModerationGrant` for `MTGCUBEREC` or `TCGREC`. Grant levels
are `VIEWER`, `CONTENT_MODERATOR`, `USER_MODERATOR`, and `SITE_ADMIN`. Their
capabilities and strict-rank delegation rules live in `@repo/moderation-policy`.
Platform `ADMIN` accounts retain full cross-site authority. User bans are stored
as independent, attributable, revocable, optionally expiring `UserSiteBan`
records; the pre-existing global ban remains platform-wide.

**Reason:** Site operators need only the authority required for their assigned
product, while administrators need a safe way to delegate and revoke that
authority without granting global operational access. A shared deterministic
policy prevents the admin UI and public enforcement points from drifting.

**Constraint:** Authorization is checked from fresh database state at every
protected server boundary. A moderator cannot act on themselves or on an equal
or higher authority. Site administrators can delegate only lower levels on their
own sites, and only platform administrators can grant `SITE_ADMIN`. A ban for one
site must not block the other site; a global ban blocks both. All material grant,
revocation, ban, and unban changes are validated, same-origin, and audited.

**Date:** 2026-10-21.

---

## ADR-019: TCGRec Sells Gear Natively Through Medusa, Server-Side Only

**Decision:** `tcg-main` renders a Medusa-backed gear storefront (catalog, cart,
checkout, confirmation) alongside the existing MTG card-research shop. All Medusa
calls are made by Next.js server code (`lib/medusa-store.ts`); the browser only
calls TCGRec's own same-origin `/api/cart` and `/api/checkout` routes. The cart
id is kept in an httpOnly, SameSite=Lax cookie and the just-placed order id in a
short-lived one.

**Reason:** This keeps the publishable key and backend URL out of the browser,
avoids adding `:3003` to Medusa CORS, keeps every browser-visible URL on the
TCGRec origin (ADR-015), and lets the app validate input and return generic errors
instead of passing Medusa responses through.

**Constraint:** Medusa v2 prices are major units, so TCGRec never divides by 100.
Mutations require a same-origin request and strictly validated ids and
quantities (1–10). Checkout is US-only and uses the system payment provider, so
orders are pending until a real provider is configured. Product art is local SVG
because the seeded catalog has no images. Game context stays in the path
(`/{game}/gear`, `/{game}/cart`), never in `?game=`.

**Date:** 2026-10-21.

---

## ADR-020: TCGRec Navigation Uses a Shared, Typed Mega-Menu Contract

**Decision:** TCGRec primary navigation is stored in the existing
`AppSetting["tcgrec.site-config"]` document and validated by `@repo/tcg-config`.
Menus contain ordered, typed sections (`links`, `actions`, or `promo`) and
bounded recursive items. Menus may target game, neutral, or all contexts; the
`{game}` token resolves to the active canonical game slug. The public header
renders the same structure responsively on desktop and mobile and maintains one
exclusive open top-level menu across configured menus and the game switcher.

**Reason:** Operators need to create rich multi-column navigation without a
deployment, while public and administrative applications need one definition of
allowed structure, depth, size, and destinations.

**Constraint:** Configured navigation may link only to internal TCGRec paths.
Malformed stored data falls back to reviewed defaults, changes are validated and
audited in the private admin console, and configured menus do not weaken the
canonical game-path or TCGRec-origin rules in ADR-014 and ADR-015.

The reviewed defaults provide separate game-aware and neutral menu sets and a
Magic-specific discovery menu for sets and releases. The editor may suggest
known destinations and supported games, but the shared contract remains the
authority for path safety, nesting, counts, and persisted values.

**Date:** 2026-10-22.

---

## ADR-021: CMS Landing Pages Reference Stable Printings, Not Offers

**Decision:** TCGRec game feature pages use CMS-selected presentation
templates for releases, affiliates, editorial, collections, campaigns, events,
guides, and decks, with ordered typed content blocks. A CMS card reference stores a Scryfall printing UUID plus
optional editorial copy. TCGRec resolves that UUID through the shared catalog
and queries the internal marketplace for current offers at request time.

**Reason:** Editors can assemble release and promotional pages without code or
duplicated commerce data, while the purchase action remains attached to the
same exact-printing, version-checked cart workflow used elsewhere on TCGRec.

**Constraint:** Strapi is not an inventory, seller, price, or offer authority.
Only published, normalized content is rendered; links remain on the TCGRec
origin, hero images are local assets, and unavailable/malformed cards never
produce a purchase control. External seller offers are not queried or shown.

Affiliate pages additionally require a normalized first-party code and render
a disclosure. That code and the canonical landing path are stored on attributed
cart lines and copied to marketplace order lines; attribution cannot influence
the selected offer, price, shipping, or seller.

**Date:** 2026-10-23.

---

## ADR-022: Notification Triggers and Cadence Are Shared, Delivery Is Composed

**Decision:** `@repo/notifications` owns the cross-site trigger registry,
operator policy contract, immediate/daily scheduling, and digest rendering. The
core application database stores policy overrides and a durable event/delivery
outbox. MTGCubeRec composes the shared plan with its existing in-app table, SMTP
adapter, and Twilio transport; TCGRec admin provides the protected control UI.

**Reason:** A trigger added by either public site must become configurable without
duplicating UI, cadence logic, or provider code. Durable outbox rows also allow
email and text communications to grow from immediate messages into daily digests
without changing each producer.

**Constraint:** Triggers must be registered before publication. Missing policy
rows use reviewed code defaults. In-app delivery is immediate or off; email and
SMS may also be daily. Only verified recipient destinations are used, external
links are rejected from event payloads, dispatcher access requires `CRON_SECRET`,
and failed external deliveries stop after three recorded attempts. The existing
SMTP and Twilio providers remain the only delivery adapters.

**Date:** 2026-10-23.

---

## ADR-023: Cookie Consent Control Is Shared, but Catalogs and Presentation Are Site-Owned

**Decision:** `@repo/cookie-consent` owns the framework-neutral consent record,
six-month expiry, policy-version invalidation, opt-in defaults, storage cleanup,
events, and Global Privacy Control enforcement. Its React entry point owns the
headless manager state and style-neutral settings button. MTGCubeRec and TCGRec
each own a separate catalog, cookie/storage names, privacy notice, copy, markup,
and locally styled banner. Only strictly necessary storage is active by default;
functional, analytics, and marketing uses require an affirmative choice.

**Reason:** Consent mechanics and legal invariants must not drift between sites,
but the two origins use different technologies and intentionally separate UI
systems. Site-specific catalogs give users accurate purposes and durations while
the package supplies one testable policy engine.

**Constraint:** Optional technologies must be technically gated, not merely
listed. Accept and reject actions have equal prominence, silence is refusal, and
settings remain reachable from every page and from signed-in profile/account
settings. Consent remains browser- and origin-scoped instead of being treated as
a portable account preference. A material catalog or purpose change requires a
policy-version bump and fresh choice. GPC forces marketing off, but any future
sale/share or targeted-advertising backend must also honor the signal. See
`docs/COOKIE_CONSENT.md` for the regulator sources and launch audit.

**Date:** 2026-10-26.

---

## ADR-024: Shop Ads Store Validated Creative Data and Render in Site Code

**Decision:** Shop advertising is stored as an `AdUnit` with
`adType = "shop_cards"` and bounded JSON creative data containing a registered
layout key, shop name, logo URL, headline, exact card-printing IDs and image
URLs. `@repo/tcg-config` owns the shared template registry and public
normalizer. TCGRec admin selects the printing artwork through a protected
server-side catalog proxy, while `tcg-main` renders the responsive creative in
its local component and styling tree.

**Reason:** A shop can reuse one editable creative across registered placements
without baking card art, logos, or destination links into a static bitmap. The
shared contract keeps admin validation and public rendering aligned while
allowing each application to retain its own presentation code.

**Constraint:** Only active uploaded-image and structured shop-card units may be
served by TCGRec. Shop destinations must be HTTPS, image URLs must be safe
browser URLs, each layout requires its exact number of distinct card printings,
and the entire public creative is one labeled sponsored link. Raw HTML and
scripts remain excluded.

**Date:** 2026-10-26.

---

## ADR-025: Shipping Postage Is Platform-Owned and Packing Evidence Is Seller-Controlled

**Decision:** TCGRec purchases marketplace shipping labels through one
server-side EasyPost account. The Medusa marketplace boundary creates a shipment
from the order destination, the seller's private onboarding ship-from address,
and parcel; returns
live rates; verifies the selected provider shipment references the seller order;
and persists the purchased label metadata before marking the order shipped.
Seller packing videos are separate immutable evidence records. They are visible
to the seller and administrators by default and become buyer-visible only through
an explicit, reversible, audited sharing flag.

**Reason:** Sellers can rate-shop and print carrier postage without maintaining
USPS, UPS, or FedEx credentials, while TCGRec retains one order-bound record of
the purchased service and fulfillment evidence. Separating buyer visibility from
evidence retention lets sellers offer transparency without making every packing
record customer-facing.

**Constraint:** The saved ship-from address is private, prefills label creation,
and may be overridden for one label without mutating the default. A separate
audited Seller settings mutation can replace the future default; its audit
payload records only country and region rather than the complete address.
`EASYPOST_API_KEY` remains Medusa-only. TCGRec never accepts or
stores seller carrier credentials, never exposes the provider label object in a
buyer order payload, and retains manual tracking as a fallback. Packing uploads
require seller ownership, supported video signatures, and the 100 MB limit; the
file and metadata cannot be replaced after registration. Administrators may
review packing evidence for support or disputes regardless of buyer sharing.

**Date:** 2026-10-30.
