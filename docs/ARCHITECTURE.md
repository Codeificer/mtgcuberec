# Architecture

> Authoritative system architecture reference. Update when adding apps, changing data flows, or modifying cross-service boundaries.

---

> **Symlink note:** `apps/core-rec` is a symbolic link to `core-rec/` at the repository root. They are the same directory. Always use `apps/core-rec/` in documentation and code paths for consistency with the workspace configuration.

---

## System Overview

The repository contains independent product surfaces plus a shared package layer:

| Surface               | Components                                                      | Purpose                                                         |
| --------------------- | --------------------------------------------------------------- | --------------------------------------------------------------- |
| **Consumer Platform** | `apps/core-rec`                                                 | Public MTG cube management web app                              |
| **TCGRec Website**    | `apps/tcg-main` → `tcg-main`                                    | Standalone multi-game product website                           |
| **TCGRec Admin**      | `apps/tcg-admin`                                                | Protected TCGRec operations console                             |
| **Analysis Service**  | `apps/mtg-api`, `apps/mtg-admin`, `workers/mtg-analysis-worker` | Card analysis pipeline, replacement scoring                     |
| **Video**             | `workers/video-render-worker`                                   | Short-form video rendering                                      |
| **Shared**            | `packages/*`                                                    | Contracts, clients, infrastructure, parsing, scoring, UI, video |

---

## Application Responsibilities

### `tcg-main` / `apps/tcg-main` (Next.js 14, port 3003)

Standalone multi-game TCGRec product website. It provides responsive game hubs,
a neutral card search across live multi-game catalog data, advanced
MTGCubeRec-backed MTG card search under the Magic game route, a browser-persisted deck builder with local
list/file parsing, transparent recommendation previews, an MTG shopping-research
surface, articles, and supporting company pages.
Its client-side header derives game context from the first route segment, stores
the validated selection locally, and keeps game-specific tool links active on
neutral routes and reloads until another supported game is selected. Its desktop
and mobile mega menus are composed from the shared `@repo/tcg-config` contract:
menus contain typed sections (`links`, `actions`, or `promo`) and recursively
bounded items, with optional game targeting and `{game}` path substitution.
The public normalizer falls back to reviewed defaults when stored configuration
is malformed, and navigation destinations are limited to internal TCGRec paths.
The same validated setting can hold up to three catalog-backed homepage hero
cards. TCGRec renders them as image overlays using the decorative SVG's original
card transforms and responsive canvas position; the SVG remains the layout and
fallback whenever a slot is empty.
Individual hubs use
descriptive slugs such as `/pokemon-tcg`, and their tools use hierarchical paths
such as `/pokemon-tcg/deck-builder`. Query parameters carry only search, filter,
sort, or pagination state. Middleware permanently redirects legacy tool URLs
with `?game=...` to the canonical game-first path and removes that selector.
Legacy `/games/<slug>` paths also redirect to canonical locations. TCGRec owns a
local `/magic-the-gathering` landing, with `/magic` rewriting to that implementation,
and all browser-visible navigation remains on
the TCGRec origin; `MTGCUBEREC_URL` is used only by server-side data and auth bridges.
The neutral catalog uses the server-only TCG API adapter only for card identity,
printing metadata, and images across all six supported games; it deliberately
discards provider price and listing fields. Displayed and optimized costs come
only from active TCGRec seller offers in Medusa. The advanced Magic surface
continues to use the internal CardCache.
It has no separate database or independent authentication service. Account-owned
marketplace preferences live in the shared core database; sellable inventory and
orders remain in Medusa. `/shop` and
`/{game-slug}/shop` are the sole storefronts for platform products and peer card
or accessory offers; legacy Gear URLs redirect to Shop. Server Components query Medusa on
port 9000, while browsers use only TCGRec same-origin cart, checkout, seller,
inventory, listing, and order APIs. A versioned httpOnly cookie stores separate
platform and marketplace cart references while `/cart` exposes one grouped read
model and processes one fulfillment group at a time.
Seller-funded marketplace coupons follow the same fulfillment boundary. Sellers
create shop-wide or selected-listing codes in `/sell/coupons`; buyers quote a
code against one seller group, and Medusa revalidates it under the checkout
transaction before allocating the discount across immutable order lines. Coupon
usage and seller settlement therefore cannot diverge from the order record.
The seller workspaces remain thin TCGRec presentations over Medusa:
Medusa calculates inventory cost, fees, shipping, adjustments, profit and margin;
owns bulk edits and repricing rules; generates storage labels; and records returns,
vacation state, and seller tax-center totals. `/sell/orders` sends each destination,
seller's private onboarding ship-from address, and parcel to the platform EasyPost account for live rates,
verifies the selected quote belongs to that order, purchases a PDF label, and
persists provider IDs, cost, service, tracking, and label URL before marking the
order shipped. The saved address prefills each label form but may be overridden
for one shipment without changing the seller default; `/sell/settings` can
deliberately replace the default for future labels. Sellers never submit
carrier-account credentials. Promotions add minimum-order and free-shipping rules to
the same transactionally revalidated coupon boundary. Vacation mode pauses offers
without deleting inventory or the seller's directly addressable storefront.
Enabled repricing rules are re-evaluated hourly by a Medusa scheduled job; the
minimum-margin floor includes the configured marketplace fee rate.
The signed-in `/marketplace` workspace stores watchlists, saved searches,
restock/preorder alerts, seller follows, printing preferences, reward and
trade-in balances, plus seller buylist/bundle/announcement extensions on the
shared account. Mass Entry evaluates bounded seller subsets so card price,
shipping, and per-seller group cost are optimized together before cart writes.
The native `/auth/account` control center stores per-trigger immediate/daily
notification choices, saved checkout addresses, accessibility preferences,
verified recovery channels and optional badges in the shared account database.
Passkey credentials and revocable device records also remain with the shared
identity authority. Address, recovery, passkey, device, export and deletion
mutations require a short-lived step-up proof. Account export and deletion are
same-origin self-service operations; deletion cascades account-owned core data
while commerce records retain their existing legally relevant opaque ownership.
The neutral `/gift-cards` flow sells fixed-value, non-shipping Medusa products in
their own platform order. Recipient details are retained on the order line, but
the custom gift-card module creates encrypted codes and private print tokens only
after Medusa reports the order payment as captured. Email delivery uses the shared
SMTP adapter; print delivery is exposed through a tokenized, no-index TCGRec page
and sends its private link to the purchaser's checkout email.
Active cards redeem as expiring, balance-reserved cart credit lines, cannot buy
other gift cards, and are consumed only when the corresponding order is placed
and paid (or entirely covered by the card).
Seller inventory has an explicit `CARD`/`ACCESSORY` discriminator. Card inventory
is resolved against the read-only catalog and retains exact printing, finish,
language, and condition. Accessory inventory is seller-authored, restricted to the
canonical taxonomy in `@repo/commerce-links`, and retains category, description,
condition, quantity, and authenticated object-storage photos through the same
inventory, offer, cart, order, and audit boundaries. The authenticated seller
inventory finder also owns the photo-assisted card-scan
workflow. Direct mobile capture and opaque QR-paired phone capture share a
short-lived server session containing validated temporary images. On the paired
page, a secure-context rear-camera stream automatically captures a steady card,
waits for a scene change, and repeats into a bounded 12-card/32-MB result queue.
The desktop receives queue state through same-origin server-sent events with
polling fallback; optional server-side recognition produces catalog queries, but
the seller must confirm every exact printing before adding inventory. Temporary
scans remain separate from listing photos unless the seller explicitly promotes
them after confirmation.
It reads validated public settings and writes contact submissions through
`@repo/core-db` to the existing application database. The shop
reads cached MTG card prices through MTGCubeRec's public card-search API and links
each result to a descriptive local card detail route. A privacy-gated client provider keeps printing-aware quantities,
finish preferences, and condition preferences in browser storage; `/shopping-list` and contextual
`/{game-slug}/shopping-list` routes provide reference totals, text/CSV export,
text/CSV export, and internal-offer cart actions. Live Medusa offers are also
embedded in Shop, MTG card detail, recommendation, and list surfaces. The
marketplace currently creates sandbox orders only; real-money checkout is
blocked until a payout-capable provider and verified webhook workflows exist.
Signed-in buyers reach their purchase workspace at `/orders`, where each seller
shipment has a placed/in-transit/delivered tracker, immutable purchased-card
snapshots, tracking, verified feedback, cases, one optional unpacking video, and
any seller packing video explicitly shared with the buyer. Seller packing videos
are immutable order evidence, private to the seller and administrators by default,
and use an audited sharing toggle.
TCGRec verifies buyer ownership with Medusa before accepting the bounded,
signature-checked video, stores the object through `@repo/object-storage`, and
registers only its metadata and unguessable object reference in the commerce
database. A failed commerce registration deletes the just-uploaded object.
The same core database holds TCGRec's member referral program. Each account has
one stable invite code; `/refer/{code}` records a hashed opaque browser token and
repeat-safe visit counts through a same-origin endpoint. Successful OTP
verification converts that visit only when the shared account was newly created
after the landing and remains inside the 30-day window. Self-referrals, existing
accounts, and duplicate conversions are rejected by application checks and
database uniqueness constraints. `/referrals` exposes aggregate performance but
never referred-user identity.
About, Contact, Privacy, and Terms are read server-side from the shared
Strapi v5 service, with reviewed local copy as an availability fallback.
The same server-only CMS boundary supplies typed game feature pages at
`/{game-slug}/features/{slug}`. Release, affiliate, editorial, collection,
campaign, event, guide, and deck templates render an ordered set of normalized
blocks. Card blocks carry only a
stable printing UUID and editorial copy; TCGRec resolves catalog presentation
and current internal-seller offers at request time before rendering the existing
version-checked cart action. Strapi never becomes an offer or price authority.
Disclosed affiliate templates attach their validated first-party code and
canonical landing path to cart lines; Medusa preserves those values on order
lines for reporting without affecting offer selection or leaving TCGRec.
Privacy and Terms combine those CMS-managed summaries with code-backed details
about the implemented service. The TCGRec-styled bottom banner and Privacy
preference center compose the shared `@repo/cookie-consent/react` manager with a
TCGRec-owned technology catalog and local plain-CSS presentation. Footer and
native account controls reopen the same manager. The first-party, six-month,
policy-versioned choice is separate from MTGCubeRec's consent record and remains
browser-scoped. All optional categories default off; the functional
category gates all `tcgrec:deck:*` and `tcgrec:shopping-list:v1` persistence and
deletes those records when disabled. Analytics and marketing have no active
provider, and Global Privacy Control forces marketing off.
The Contact page posts to TCGRec's server-side SMTP route and uses the same
`EMAIL_SERVER`, `EMAIL_FROM`, and `CONTACT_EMAIL` contract as MTGCubeRec. Its
submission is persisted for the TCGRec admin queue independently of whether SMTP
delivery succeeds. Its
homepage advertising slot reads its active image placement directly from the
shared `AdUnit`/`AdPlacement` records. The slot registry and image-ad safety
normalization live in `@repo/tcg-config`; an absent, paused, incompatible, or
unsafe placement falls back to the local TCGRec Gear house creative. TCGRec does
not render shared raw-HTML or script ad units.
sign-in and sign-up pages remain on TCGRec while server-side routes use
`@repo/mtg-auth` to call `mtg-main`'s stable OTP account endpoint and NextAuth
credential callbacks. The package supplies shared validation, OTP lifecycle,
safe return paths, cookie forwarding, and session reads; `mtg-main` supplies
Redis, email/SMS, user storage, and NextAuth adapters. A read-only server-side
session bridge lets TCGRec recognize that shared session; all verification and
authorization remain in `mtg-main`. The
`apps/tcg-main` workspace symlink includes it in the root Turbo development workflow
while preserving `tcg-main` as its source path.

Cross-site product communications use `@repo/notifications` as their trigger and
cadence authority. The package owns the code registry, default channel policy,
immediate/daily scheduling, and digest rendering; the core database stores
operator overrides plus the durable event/delivery outbox. MTGCubeRec composes
that logic with the existing in-app `Notification` table, `@repo/email` SMTP
transport, and Twilio adapter. A CRON-secret-protected dispatcher sends due work,
groups daily deliveries per site and recipient, and records sent, suppressed, or
bounded-retry failure outcomes. The TCGRec admin renders the registry directly,
so a newly registered trigger appears without a parallel UI definition.

### `apps/tcg-admin` (Next.js 14, loopback port 3004)

Separate operations console for TCGRec. It provides a status dashboard, user
role and site-scoped moderation controls, persisted contact triage, bug and feature-request
workflows, public announcement settings, a structured mega-menu editor, TCGRec
homepage hero-card selection, image-ad placement selection, an immutable audit
trail, and bounded
service-health summaries. Global administrators also control registered
notification channels and immediate/daily cadence across both public sites. It is deliberately absent from public TCGRec
navigation and binds to `127.0.0.1` in the default development/start commands.
It also exposes a marketplace command center with separate capability-gated
workspaces for customer-support lookup, customer cases, sellers, listings,
orders, payouts, reports, and immutable Medusa audit events. Each operational
queue has a durable URL plus server-side free-text search, status filtering, and
bounded pagination; the support lookup fans one bounded query across the case,
seller, offer, seller-order, and report indexes. Case detail pages combine the
participant conversation, order and account context, related case history,
assignment and resolution controls, and explainable risk signals. The risk score
is review assistance only and never performs automatic enforcement. User detail
adds marketplace inventory, listing-value, sales, proceeds, and purchase totals;
authorized moderators can compare a related account side by side and inspect
short-lived exact sign-in values that remain encrypted at rest. The comparison
also exposes exact currently-purchasable inventory overlap and combines
account-saved addresses with historical buyer shipping addresses, normalizing
common street variants and reporting same-address, postal-code, city, region,
or geocoded-distance proximity. Full-site bans
and separate buying, selling, and article-publishing restrictions share the same
hierarchy, acknowledgement, audit, expiration, and revocation rules. Marketplace
mutations remain on the owning workspace and refresh both that queue and support
results.

The app shares MTGCubeRec's OTP session authority through `@repo/mtg-auth` and
reads fresh user, grant, and ban state through `@repo/core-db` before every
protected operation. Platform administrators have cross-site authority and,
when configured, must belong to `TCG_ADMIN_EMAILS`. Moderators require an active
site grant; each mutation is authorized by the framework-neutral hierarchy in
`@repo/moderation-policy`. Mutations additionally require a matching request
origin, validated input, hierarchy checks, and audit logging. Middleware is
defense in depth rather than the sole authorization boundary.

### `apps/core-rec` (Next.js 14, port 3001)

The public-facing product. Handles:

- Public Magic product landing at `/magic-the-gathering`, with `/magic` as a
  rewrite to the same page and the legacy `/games/magic-the-gathering` path as
  a permanent redirect
- Cube creation and management (cards, categories, maybeboard, collaborators)
- Draft sessions (synchronous and asynchronous, AI and human players)
- Community features (follows, ratings, reviews, leagues, tournaments)
- Card browsing, search, and replacement recommendations
- User authentication (Email OTP + SMS OTP via Twilio)
- Gamification (achievements, XP, challenges)
- Short-form video composition (P1P1 and other formats)
- Admin moderation (ad management, strategy A/B testing, user management)

**Primary database:** PostgreSQL (`DATABASE_URL`) — schema at `apps/core-rec/prisma/schema.prisma`, client singleton from `@repo/core-db`  
**API layer:** tRPC 10 over Next.js App Router (`/app/api/trpc/[trpc]/route.ts`)  
**MTG Analysis integration:** Optional — uses `@repo/mtg-api-client` via `lib/mtg-analysis-client.ts`. Falls back to local strategies if `MTG_API_URL` is not set.

The root layout also composes the shared `@repo/cookie-consent/react` manager
with an MTGCubeRec-owned technology catalog and locally styled bottom banner.
Its functional, analytics, and marketing categories default off, its `/privacy`
route discloses the catalog, and footer plus signed-in profile/settings controls
can reopen the manager without attaching the browser decision to the account.
The Umami client script and browser-side Sentry performance/replay client run
only after analytics consent; changing that choice reloads the page so the
clients start or stop cleanly. Server-side monitoring remains independent.
Necessary auth, requested cart, and anonymous-audit state are disclosed but do
not depend on consent.

### `@repo/cookie-consent`

Framework-neutral consent policy and browser persistence shared by both public
sites. It owns the record schema, six-month expiry, policy-version invalidation,
opt-in defaults, GPC enforcement, category cleanup, and browser events. Its React
entry point supplies the shared headless manager and settings button, but it does
not own site presentation or a global cookie inventory: every site must declare
its own technologies, purposes, providers, and durations and must gate optional
code. See `docs/COOKIE_CONSENT.md` for the legal basis and change checklist.

### `apps/mtg-api` (Hono, port 4001)

Standalone HTTP service providing card analysis data to consumers. Handles:

- Card data and replacement recommendation queries
- Triggering and monitoring analysis jobs
- Admin endpoints for scoring, set sync, ontology inspection

**Database:** PostgreSQL with pgvector (`MTG_DATABASE_URL`) — schema at `packages/mtg-db/prisma/schema.prisma`  
**Authentication:** API key (`Authorization: Bearer <key>` header)  
**Consumers:** `apps/core-rec` (via `@repo/mtg-api-client`), `apps/mtg-admin`

### `apps/mtg-admin` (Next.js 14, port 4002)

Internal tool for the analysis pipeline team. Handles:

- Reviewing card analysis results
- Scoring evaluation and A/B comparison
- Triggering analysis runs and subset reprocessing
- Ontology and keyword-synergy management
- Validation dashboards

**No public users** — internal tool only.  
**Calls mtg-api** directly for all data.

### `workers/mtg-analysis-worker`

Long-running Node.js process. Handles:

- Card pair analysis (embedding, scoring, classification)
- Bulk corpus ingestion from Scryfall data
- Incremental set processing
- Writes results to the MTG analysis database

**Database:** MTG analysis PostgreSQL (`MTG_DATABASE_URL`)  
**No HTTP server** — processes jobs from the database job queue.

### `workers/video-render-worker`

Node.js polling worker. Handles:

- Polling `core-rec` database for pending `VideoRender` jobs
- Rendering MTG short-form videos via FFmpeg
- Uploading rendered video files to Cloudflare R2

**Database:** core-rec PostgreSQL (`DATABASE_URL`)  
**Requires:** FFmpeg installed on host  
**Storage:** Cloudflare R2 (`R2_*` env vars)

---

## Shared Package Relationships

```
@repo/mtg-types          ← Leaf: no internal deps. Consumed by all.
     ↑
@repo/mtg-domain         ← Depends on mtg-types. Zod schemas, domain logic.
     ↑
@repo/mtg-scoring        ← Depends on mtg-types + mtg-domain. Scoring engine.
@repo/mtg-db             ← Depends on mtg-types. Prisma client for MTG analysis DB.

@repo/mtg-api-client     ← Depends on mtg-types + mtg-domain. HTTP client for mtg-api.
@repo/mtg-auth           ← Depends on web-utils. OTP lifecycle and account client.
@repo/feedback           ← Leaf. Feedback validation and server-side service client.
@repo/tcg-config         ← Leaf. Validated TCGRec site, hero-card, and ad contract.
@repo/marketplace-contracts ← Leaf. Marketplace Zod contracts and integer money rules.
@repo/marketplace-client ← Server-only signed Medusa service client.
@repo/gift-cards          ← Purchase contracts, code normalization, and server-only credential crypto.
@repo/mtg-ui             ← React components. Depends on Radix UI primitives.
@repo/mtg-video          ← Video composition types/templates. No internal deps.
@repo/mtg-video-renderer ← Depends on mtg-video + object-storage. FFmpeg renderer.

Framework-neutral packages:
  cms-client, commerce-links, email, mtg-catalog-client, mtg-deck-import,
  mtg-scryfall, object-storage, web-utils

Infrastructure/config packages:
  core-db (MTGCubeRec DB client only), typescript-config
```

`@repo/mtg-scoring` also owns the deck-level `deck-strength-v1` heuristic used
by automatic deck-change evaluations. It derives composition, efficiency,
interaction, consistency, synergy, card-quality, fast-mana, and current
Commander Game Changer signals without database access. The worker applies
candidate swaps to an immutable deck snapshot and uses the resulting score
delta when ranking and validating upgrade plans.

**Consumer summary:**

| Package                       | Used by                                                                   |
| ----------------------------- | ------------------------------------------------------------------------- |
| `@repo/mtg-types`             | all apps and packages                                                     |
| `@repo/mtg-domain`            | mtg-api, mtg-scoring, mtg-api-client, mtg-analysis-worker                 |
| `@repo/mtg-scoring`           | mtg-api, mtg-analysis-worker                                              |
| `@repo/mtg-db`                | mtg-api, mtg-analysis-worker                                              |
| `@repo/mtg-api-client`        | apps/core-rec, apps/mtg-admin                                             |
| `@repo/mtg-auth`              | apps/core-rec, tcg-main, apps/tcg-admin                                   |
| `@repo/account-risk`          | tcg-main, apps/tcg-admin, apps/medusa-backend                             |
| `@repo/feedback`              | apps/core-rec, tcg-main                                                   |
| `@repo/moderation-policy`     | apps/core-rec, tcg-main, apps/tcg-admin                                   |
| `@repo/marketplace-contracts` | tcg-main, apps/tcg-admin, apps/medusa-backend                             |
| `@repo/marketplace-client`    | tcg-main, apps/tcg-admin, apps/medusa-backend                             |
| `@repo/gift-cards`            | tcg-main, apps/medusa-backend                                             |
| `@repo/cms-client`            | apps/core-rec, tcg-main                                                   |
| `@repo/commerce-links`        | apps/core-rec, tcg-main, apps/medusa-backend                              |
| `@repo/core-db`               | apps/core-rec, tcg-main, apps/tcg-admin, workers/video-render-worker      |
| `@repo/email`                 | apps/core-rec, tcg-main                                                   |
| `@repo/mtg-catalog-client`    | tcg-main (server-side MTGCubeRec catalog bridge)                          |
| `@repo/mtg-deck-import`       | apps/core-rec, tcg-main                                                   |
| `@repo/mtg-scryfall`          | apps/core-rec, workers/mtg-analysis-worker                                |
| `@repo/tcg-config`            | tcg-main, apps/tcg-admin (site config, hero cards, ad slots/image safety) |
| `@repo/mtg-ui`                | apps/core-rec, apps/mtg-admin                                             |
| `@repo/mtg-video`             | apps/core-rec, workers/video-render-worker                                |
| `@repo/mtg-video-renderer`    | both workers                                                              |
| `@repo/object-storage`        | apps/core-rec, mtg-video-renderer                                         |
| `@repo/typescript-config`     | apps, workers, and shared packages                                        |
| `@repo/web-utils`             | apps/core-rec, tcg-main, mtg-auth                                         |

---

## Major Data Flows

### Card Replacement Recommendations (core-rec → Analysis Service)

```
core-rec browser
  → tRPC cards.replacements
  → lib/mtg-analysis-client.ts (getMtgApiClient)
  → [if MTG_API_URL set] apps/mtg-api GET /v1/replacements/:oracleId
  → mtg-db (replacement_edges table)
  → [if NOT set] lib/strategies/replacement-strategies/ (local fallback)
```

### Analysis Pipeline (Worker → DB)

```
Scryfall bulk data
  → workers/mtg-analysis-worker (runs pipeline)
  → @repo/mtg-scoring (scoring engine)
  → packages/mtg-db (Prisma writes to MTG analysis DB)
  → replacement_edges, pair_analyses tables
```

### Draft Session Flow (core-rec)

```
User creates draft → DraftSession (SETUP)
  → DraftPacks created from cube snapshot
  → Participants join (human or AI)
  → Turns progress: DraftTurnAction records each pick/burn
  → Pack passes between seats until all packs exhausted
  → SavedDeck created per participant
```

### Video Render Flow

```
User creates VideoComposition (core-rec → tRPC video router)
  → VideoRender job created in core-rec DB (status: PENDING)
  → workers/video-render-worker polls DB through @repo/core-db
  → @repo/mtg-video-renderer renders via FFmpeg
  → @repo/object-storage uploads to Cloudflare R2
  → Updates VideoRender status to COMPLETED with output URL
```

---

## Authentication Boundaries

- **core-rec:** NextAuth.js v4, JWT sessions, OTP-only (no OAuth). See `docs/AUTHENTICATION.md`.
- **tcg-admin:** Shared OTP session plus fresh global-admin or site-grant authorization at every server boundary.
- **mtg-api:** API key only. No user sessions.
- **mtg-admin:** No auth layer in code — intended for internal network access only.
- **workers:** No auth — rely on database credentials and network isolation.

---

## Important Architectural Constraints

1. **core-rec must not import from `@repo/mtg-db` directly.** The MTG analysis database is owned by the analysis service. Access it only via `apps/mtg-api`. This boundary is documented in `packages/mtg-db/prisma/schema.prisma`.

2. **`@repo/mtg-types` must remain stable.** It is the public contract shared across all service boundaries. Breaking changes require updates in all consumers. See `packages/mtg-types/AGENTS.md`.

3. **PairAnalysis dimensions are stored, not computed at runtime.** Scoring vectors read from stored dimensions. This allows adding new scoring vectors without re-running the full pipeline.

4. **core-rec falls back gracefully** when `MTG_API_URL` is not configured. Local replacement strategies in `lib/strategies/replacement-strategies/` continue to work independently.

5. **Two separate PostgreSQL databases:**
   - `DATABASE_URL` — core-rec app data (port 5432)
   - `MTG_DATABASE_URL` — MTG analysis data with pgvector (port 5433)
     These must never be merged. See `docs/DATABASE.md`.

6. **Cross-app logic is package-owned by default.** Reusable contracts, service
   clients, infrastructure adapters, parsers, and configuration live in
   `packages/`. Applications own composition and presentation; in particular,
   TCGRec does not consume `@repo/mtg-ui` or MTGCubeRec source files.
