# TCGRec User Card Marketplace Plan

> **Status:** Implemented sandbox marketplace increment (phases 1–4 and the
> initial acceptance criteria). Real-money production activation remains gated
> by the phase-0 provider/legal decisions and phase-5 compliance work described
> below; the backend rejects that mode while the system payment provider is in
> use.
>
> **Product surface:** `tcg-main` on port 3003
>
> **Commerce service:** `apps/medusa-backend` on port 9000

Implementation lives in the custom Medusa `marketplace` module, the
`@repo/marketplace-contracts` and `@repo/marketplace-client` packages, TCGRec's
same-origin `/api/marketplace` boundary and `/sell`/Shop surfaces, and the
capability-gated TCGRec admin marketplace console. The base schema migration is
`Migration20261021120000`; verified feedback is added by
`Migration20261024120000`. Deployment variables and the sandbox launch gate are
documented in `docs/DEPLOYMENT.md`.

## 1. Objective

Allow an authenticated TCGRec user to become a seller, add exact card printings
to sale inventory, publish offers, manage those offers in bulk from existing
lists, and fulfill purchases made by other users.

The buyer experience must become one complete Shop containing TCGRec-owned
products and live user card offers. Shopping actions must also be embedded in
individual card pages, recommendations, deck tools, and lists without removing
the existing cached reference prices or shopping list. TCGRec must show only
internal TCGRec sellers and must not link buyers to external card sellers.

The first production release should support Magic: The Gathering because it is
the only game currently connected to a real printing-level catalog. The data
contracts and routes must remain game-neutral so other supported TCGs can be
enabled after authoritative catalogs are connected.

## 2. Current implementation baseline

This plan extends the working applications already in the repository. It does
not introduce another website, storefront, or commerce backend.

The existing baseline includes:

- `tcg-main` running on port 3003 with game-context routes, authenticated account
  pages, card search, MTG card details, a card-research Shop, and a persistent
  browser shopping list
- a currently separate TCGRec-owned product catalog with product details, header
  cart badge, `/cart`, `/checkout`, and order confirmation pages
- `apps/medusa-backend` running on port 9000 with product, inventory, cart,
  shipping, payment-session, order, seed, and administrator support
- server-only Medusa access through `tcg-main/lib/medusa-store.ts`
- same-origin cart and checkout handlers under `tcg-main/app/api/cart` and
  `tcg-main/app/api/checkout`
- an httpOnly cart cookie managed by `tcg-main/lib/cart-session.ts`
- existing reusable cart, checkout, product, and shop components in `tcg-main`
- shared account identity and MTG collection/list data in the application
  database

Implementation must extend these boundaries. The existing storefront remains
the customer-facing shell, the installed Medusa instance remains the commerce
engine, and the existing card-research Shop and product catalog are consolidated
into a single shopping experience. Existing cart/checkout code is generalized
for platform-owned products and marketplace seller fulfillment rather than
replaced.

## 3. Product principles

1. A personal collection, a shopping list, and sale inventory are different
   concepts. Adding a card to sale inventory must always be an explicit action.
2. Every offer represents an exact printing, finish, language, condition,
   quantity, currency, and seller-defined price.
3. The server is authoritative for ownership, availability, price, totals,
   reservations, fees, and order state. Browser values are never trusted.
4. Sale inventory and reservations live in one commerce database so two buyers
   cannot purchase the same copy because of a cross-database race.
5. TCGRec remains the only browser-visible origin. The browser must not call
   Medusa directly or receive private Medusa credentials.
6. Existing TCGRec game-context URL rules remain in force. Durable identity is
   expressed in descriptive path segments; query parameters are only for search,
   filtering, sorting, and pagination.
7. Existing Medusa commerce and the current browser shopping list must continue
   to work throughout the marketplace rollout. The existing header cart and
   `/cart` page remain the buyer's single cart experience.
8. `Shop` is the only customer-facing commerce destination. Do not retain a
   separate Gear navigation item or parallel Gear storefront.
9. Recommendations and collection/deck/list tools are first-class Shop entry
   points. A buyer should be able to act on a recommendation without searching
   for the same card again.
10. All displayed seller inventory is internal TCGRec marketplace inventory.
    Do not show external seller links, comparison CTAs, or marketplace mass-entry
    handoffs anywhere on TCGRec.

## 4. Recommended architecture

### 4.1 System ownership

| Concern | Owner | Notes |
| --- | --- | --- |
| Account identity and site bans | Shared application database through `@repo/core-db` | Existing shared OTP identity remains authoritative. |
| Card catalog and MTG printing resolution | Existing MTGCubeRec catalog boundary | MTG uses Scryfall printing IDs already exposed through `@repo/mtg-catalog-client`. |
| Personal collection and existing saved lists | Shared application database | These are import sources, not sale stock. |
| Seller profile, sale inventory, offers, reservations, seller orders, shipping, and payouts | New custom Medusa marketplace module | Keeps sellable quantity and checkout reservations in one database. |
| Marketplace UI and same-origin APIs | `tcg-main` | Uses TCGRec plain CSS and server-side service clients. |
| Marketplace operations and moderation | `apps/tcg-admin` | Uses the existing site-scoped moderation and audit model. |

Do not model every seller-owned copy as a standard catalog product or create a new
Medusa product for every offer. Extend the installed Medusa application with a
focused module for marketplace data and workflows. Reuse its existing database,
deployment, Store API client, cart workflow, shipping/payment providers, order
infrastructure, seed/bootstrap process, and administrator installation. A
seller's TCGRec user ID is stored as an opaque external owner reference; Medusa
must not duplicate the account or authentication system.

### 4.2 Unified Shop and existing cart integration

Make `/shop` the canonical neutral storefront and `/{game-slug}/shop` the same
storefront filtered to the active game. It contains cards, seller offers,
accessories, supplies, and other TCGRec-owned products in one search, category,
and merchandising system.

Remove Gear from the header/footer as a separate destination. Preserve old URLs
with local permanent redirects:

- `/gear` → `/shop?category=accessories`
- `/gear/{product-slug}` → `/shop/products/{product-slug}`
- `/{game-slug}/gear` → `/{game-slug}/shop?category=accessories`
- `/{game-slug}/gear/{product-slug}` →
  `/{game-slug}/shop/products/{product-slug}`

The category query is transient filter state and is permitted by the repository
URL policy. The product identity remains in a descriptive path segment.

Preserve the current cart icon, `/cart` URL, cart API conventions, httpOnly cart
session, and checkout visual language. Refactor their internal contracts to
return fulfillment groups:

- `platform-stock` — existing TCGRec-owned Medusa variants
- `marketplace:{sellerId}` — user-owned card offers grouped by seller

The buyer sees one cart page and one total item count. Each group clearly shows
its own seller, shipping method, subtotal, fees, and checkout eligibility. For
the first release, checkout processes one group at a time. Platform products and
seller cards may remain visible together in the cart, but they are not submitted
as one order or payment until mixed-fulfillment support is deliberately
implemented.

Reuse and generalize:

- `tcg-main/lib/medusa-store.ts` for all server-only commerce calls
- `tcg-main/lib/cart-session.ts` for a versioned server-side cart-session map
  instead of adding a second client-visible cart system
- the existing `/api/cart` response as the unified cart read model
- existing cart mutation patterns, adding dedicated validated marketplace-item
  commands where the platform-product variant contract is not appropriate
- the existing cart view, checkout form, header badge, error handling, and order
  confirmation components through shared internal primitives

Keep the current Medusa cart contract backward-compatible while its tests are
used as the characterization baseline.

### 4.3 Shared packages

Create focused framework-neutral packages before adding application-specific UI:

- `@repo/marketplace-contracts`: Zod request/response contracts, enums, money
  types, listing state transitions, condition/finish normalization, and public
  offer DTOs.
- `@repo/marketplace-client`: server-only client used by `tcg-main` and
  `apps/tcg-admin` to call the custom Medusa routes. It must accept an injected
  fetch implementation and never expose credentials to browser bundles.
- Extend `@repo/commerce-links` only for calculations or exports that are also
  useful to the existing shopping list. Marketplace authorization and state
  transitions do not belong there.

TCGRec must keep its own component tree and plain-CSS styling. It must not import
components or application source from MTGCubeRec.

### 4.4 Trusted service boundary

Every marketplace browser mutation calls a same-origin TCGRec route. That route:

1. Reads the shared session.
2. Rechecks the current account and active `TCGREC` site ban.
3. Validates the request with shared contracts.
4. Calls Medusa server-to-server with a short-lived signed service assertion
   containing the user ID, request ID, audience, and expiration.
5. Returns a normalized response without leaking Medusa internals.

Medusa must validate that assertion and authorize the user against the seller or
buyer resource named in the request. A plain `x-user-id` header is insufficient.
All mutations require idempotency keys and same-origin checks.

## 5. Marketplace domain model

Implement these as custom Medusa module models. Names may change to match Medusa
conventions, but the responsibilities should remain separate.

### `MarketplaceSeller`

- `id`
- `userId` — unique shared-account reference
- public descriptive `slug` and display name
- status: `PENDING`, `ACTIVE`, `PAUSED`, `SUSPENDED`, `CLOSED`
- terms/version acceptance timestamps
- payout-provider account and onboarding status
- default currency and seller country
- customer-service and return settings
- rating aggregates derived from completed orders
- created/updated timestamps

### `SaleInventoryItem`

Represents copies physically owned and designated for potential sale.

- seller ID
- game slug
- catalog provider (`scryfall` for MTG)
- exact provider printing ID
- normalized card/set/collector-number snapshot
- finish, language, condition, and optional condition notes
- total quantity, reserved quantity, and available quantity
- optional seller photo references
- provenance: manual, collection, deck, shopping list, saved list, or cube list
- source list/item reference for future bulk synchronization
- version number for optimistic concurrency

The uniqueness key is seller + game + printing + finish + language + condition.
Inventory changes must also append an immutable adjustment ledger entry.

### `CardOffer`

- inventory item ID and seller ID
- descriptive listing slug
- unit price in integer minor currency units
- currency
- available quantity derived from inventory, never copied from the browser
- status: `DRAFT`, `ACTIVE`, `PAUSED`, `SOLD_OUT`, `REMOVED`, `MODERATION_HOLD`
- minimum/maximum purchase quantity
- shipping profile ID
- published/paused timestamps
- moderation reason when applicable
- immutable catalog snapshot used for order display

An offer cannot become active until the seller is active, payout onboarding is
complete, inventory is available, required shipping fields exist, and the price
passes configured validation bounds.

### `InventoryAdjustment`

- inventory item ID
- signed quantity delta
- reason: import, manual correction, reservation, release, sale, cancellation,
  refund, return, or moderator adjustment
- actor type and actor reference
- related reservation/order ID
- idempotency key and timestamp

### `MarketplaceReservation`

- offer/inventory item and buyer reference
- quantity and immutable unit-price snapshot
- state: `ACTIVE`, `CONVERTED`, `RELEASED`, `EXPIRED`
- expiration timestamp
- cart or checkout reference
- idempotency key

Creating a reservation must atomically verify the offer version and available
quantity, then increase reserved quantity. Expiration and failed checkout must
release it through an idempotent background job.

### `SellerShippingProfile`

- seller ID and descriptive name
- origin country/region
- supported destinations
- tracked/untracked services
- base and incremental card charges
- free-shipping threshold, handling time, and combined-shipping rules
- active status

### `MarketplaceOrder` and `SellerOrder`

Use one buyer-facing marketplace order with one seller-order child per seller.
Each line stores an immutable snapshot of the offer, exact printing, condition,
price, fees, tax, and shipping. Seller orders own fulfillment, tracking,
cancellation, return, dispute, and payout state.

### `SellerFeedback`

- one immutable feedback row per seller order
- buyer, seller, marketplace-order, and seller-order references
- integer rating from 1–5, bounded public comment, and item-as-described result
- receipt confirmation through eligibility: only the owning buyer can submit,
  and only after the seller has recorded shipment
- self-purchases and self-feedback are rejected
- idempotency key and publication timestamp

Submitting feedback confirms delivery for that seller order and recalculates the
seller's rating count and average from verified rows in the same transaction.
Public feedback does not expose the buyer's identity.

### `SellerPayout`

- seller-order reference
- gross amount, platform fee, processor fee, adjustments, and net amount
- payout-provider transfer reference
- state: `PENDING`, `HELD`, `READY`, `PAID`, `FAILED`, `REVERSED`
- eligibility and settlement timestamps

Never calculate or store money with floating-point values.

## 6. Seller experience

### 6.1 Routes

Add the following local TCGRec routes:

- `/sell` — seller onboarding or seller dashboard
- `/sell/guide` — public seller handbook for readiness, condition, pricing, packing, fulfillment, and service expectations
- `/sell/inventory` — all sale inventory
- `/sell/inventory/add` — card search and manual addition
- `/sell/import` — choose an import source and cards
- `/sell/listings` — draft, active, paused, sold-out, and held offers
- `/sell/listings/{descriptive-listing-slug}` — manage one offer
- `/sell/orders` and `/sell/orders/{order-number}` — fulfillment workflow
- `/sell/settings` — public seller profile, shipping, returns, and payout status
- `/sell/analytics` — seller-owned inventory, listing, sandbox sales, fee, fulfillment, and top-card insights
- `/shop/sellers/{seller-slug}` — public seller storefront

These routes are neutral account/commerce routes. Links back to card discovery
must preserve an active game context such as `/magic-the-gathering/cards/...`.
Opaque database IDs may appear in authenticated API payloads, but not in public
browser URLs.

### 6.2 Seller onboarding

Before publishing an offer, require:

- authenticated, non-banned account
- verified email and, before payout, verified phone
- explicit seller terms and prohibited-item policy acceptance
- supported country and age/eligibility confirmation
- payout onboarding through Stripe Connect Express or another marketplace payout
  provider selected before implementation
- return address and at least one shipping profile

Seller status changes must be audited. A TCGREC ban or marketplace suspension
immediately blocks new purchases and publishing, pauses active offers, and sends
open orders to an administrator resolution queue rather than silently deleting
them.

The public seller program must also teach the complete operating workflow before
a seller publishes inventory. `/sell/guide` covers account and future payout
readiness, a guided first listing, exact-printing verification, conservative
condition grading, pricing against card/packing/postage/labor/fee costs, packing
supplies, tracked fulfillment, handling windows, customer service, returns, and
order-problem escalation. Contextual links from onboarding, inventory entry,
orders, and settings return sellers to the relevant section. TCGRec uses these
readiness milestones instead of copying another marketplace's inventory-based
seller levels; tool access is not artificially limited while the marketplace is
in sandbox. Production fees, payout timing, taxes, disputes, and performance
standards must be published and accepted before real-money launch.

Authenticated seller order views must make the handbook actionable by showing
only that seller's exact card lines, quantities, finish, language, condition,
buyer shipping address, selected service, and existing tracking state. These
private fulfillment details must never appear in public offer or storefront
responses.

### 6.3 Adding inventory manually

The seller searches the authoritative catalog, chooses an exact printing, and
enters quantity, finish, language, condition, and optional notes/photos. TCGRec
resolves and snapshots catalog data on the server before creating inventory.

The exact-printing finder is available directly on `/sell/inventory` and on the
focused `/sell/inventory/add` route. A broad name search such as `Sol Ring` must
return every matching printing rather than one representative row per card name.
Sellers can combine card name, set code/name, collector number, available finish,
color, type, rarity, rules text, and mana-value range. Each result displays set,
collector number, rarity, art, and available catalog reference prices before the
seller chooses finish, condition, language, quantity, notes, and an optional
photo. Set plus collector number provides a direct path to one specific version;
zero, one, or many exact results are all valid outcomes.

The inventory mutation revalidates the chosen printing through the same
all-printings catalog mode using card name, set, collector number, and immutable
provider printing ID. It must not fall back to the representative name-level
result when a seller chooses a different version.

If an identical inventory row exists, offer to add quantity or edit the existing
row. Never merge rows with different conditions, finishes, languages, or
printings.

### 6.4 Adding inventory from lists

The import screen should support these sources as they become available on
TCGRec:

1. Existing persistent personal collection.
2. Saved `CardList` records owned by the user.
3. Cube card lists owned by the user.
4. TCGRec deck-builder lists and pasted/file imports.
5. The current browser shopping list.
6. A bounded CSV upload containing exact Scryfall printing IDs and card names.

For browser-local sources, the browser submits the selected normalized entries
only after the user signs in and confirms the transfer. Do not silently copy
local shopping or deck data into the account.

The import workflow must:

- display every row with a checkbox and support select all/filter selection
- resolve ambiguous card names to exact printings before import
- preserve known printing, quantity, finish, and condition
- ask for missing condition/finish using a bulk default with per-row overrides
- show duplicates and the result of merging before confirmation
- allow `Add to inventory`, `Add and create draft offers`, or `Update existing`
- process large lists in bounded chunks with visible progress and a retryable
  per-row error report
- use one idempotent import job so a retry cannot duplicate quantity
- retain source list/item references for later bulk control

### 6.5 Controlling offers from a source list

Add a sale-status column and bulk toolbar to list views that are available in
TCGRec. For each list row, show owned sale quantity, active offer quantity,
price, and listing state.

Supported bulk actions:

- add selected cards to inventory
- create draft offers
- publish or pause selected offers
- update price by exact value or bounded percentage
- update condition/finish only when the resulting inventory identity is valid
- increase/decrease quantity with an adjustment reason
- remove unsold inventory

Removing a card from the source list must not delete inventory or an active
offer. Show that the offer is no longer linked to the list and require an
explicit inventory action. This prevents a deck/list edit from accidentally
canceling a sale.

## 7. Buyer experience

### 7.1 One complete Shop

The unified Shop should provide:

- one search across card names, exact printings, seller offers, and platform
  products
- category navigation for cards, sealed products, sleeves, storage, playmats,
  accessories, and future product types
- game-context filtering inherited from `/{game-slug}/shop`
- facets for game, set, printing, finish, language, condition, seller, category,
  availability, and price
- merchandising areas for recommended cards, deck upgrades, recently viewed
  cards, featured sellers, and platform products
- clear source labels: `Sold by TCGRec` or `Sold by {seller}`
- one cart action and one cart badge regardless of where the item was discovered

Card results should lead to existing game card pages when the user needs rules,
recommendations, or all seller offers. Platform products should use descriptive
Shop routes such as `/shop/products/{product-slug}` and contextual equivalents.

The existing card-research results become part of this Shop. When TCGRec has no
matching internal offer, show a clear unavailable state without sending the
buyer to an external marketplace.

### 7.2 Individual card pages

Extend the existing `/{game-slug}/cards/{card-slug}` implementation rather than
creating a separate marketplace page. Add a **Available from TCGRec sellers**
section containing:

- total available offers and copies
- exact printing, set, collector number, finish, language, and condition
- seller name, rating, country, and handling time
- unit price, shipping estimate, and combined landed estimate
- quantity selector bounded by current availability
- add-to-cart action using the same cart as the Shop
- sort by landed price, card price, condition, seller rating, or handling time
- filters for printing, finish, language, condition, seller country, and tracked
  shipping

The existing cached reference-price block and add-to-shopping-list control
remain visible and clearly labeled as separate research tools. External seller
links are not displayed.

The name-level page may aggregate printings. When an exact printing needs its
own canonical page, use a descriptive route such as
`/{game-slug}/cards/{card-slug}/{set-code}/{collector-number}`. Do not put a
provider UUID or opaque offer key in the public URL.

Offer results should be server-rendered for the initial page and paginated. Do
not expose seller addresses, payout state, email, phone, or internal moderation
fields in the public response.

### 7.3 Recommendations and embedded shopping

Shopping must be integrated into every place that produces actionable card
choices, including:

- card recommendation results
- deck optimization and upgrade results
- deck-builder card rows
- saved deck and imported deck lists
- personal collections and saved card lists
- cube lists and buy-missing views when exposed in TCGRec
- articles or discovery cards that reference an exact catalog card

Each recommendation card should show live availability and a compact price
summary when an authoritative card identity is available. It should provide:

- `Add best available` for the lowest compatible server-selected offer
- `Choose printing or seller` to open an accessible offer picker
- `Add to shopping list` for research or later comparison
- `Add selected upgrades to cart` for batch recommendation results
- a clear unavailable state when no internal TCGRec offer exists

`Add best available` must display the exact printing, condition, seller, item
price, and estimated shipping before confirmation. Recommendation scores never
choose a seller or fabricate availability. The commerce server resolves the
offer, and the buyer may change it.

For batch recommendations, show a review step before adding anything. Group the
resolved offers by seller, disclose shipping groups, identify unavailable cards,
and let the buyer replace or omit individual offers. Re-running recommendations
must not silently change existing cart lines.

Create reusable TCGRec components backed by one server contract, such as
`OfferSummary`, `OfferPicker`, `AddOfferToCart`, and `AddRecommendedCardsToCart`.
Use them across Shop, card, recommendation, deck, and list pages so pricing and
availability behavior cannot drift.

Only show direct purchase controls for recommendation data connected to a
canonical catalog identity. Illustrative or unresolved recommendation previews
must remain clearly labeled and cannot be added to the cart.

### 7.4 Seller storefront

`/shop/sellers/{seller-slug}` shows the public profile, rating summary, recent
verified-purchase feedback, shipping and return summary, and active offers within
the unified Shop. Search and filters may use query parameters. Only active,
available, non-held offers are returned, and feedback never exposes buyer identity.

### 7.5 Cart and checkout

Marketplace card purchases use the existing cart entry point and cart UI. The
server represents platform stock and each seller as separate fulfillment groups
because they have different inventory, shipping, tax, return, and payout
behavior.

Recommended rollout:

- **MVP:** the unified cart may hold platform products and cards, but checkout
  submits one fulfillment group at a time. A seller group combines shipping
  across that seller's cards.
- **Later:** one checkout action may orchestrate several group orders while still
  displaying and recording separate seller shipping, totals, and fulfillment.

At checkout, the server must recreate totals from active offers, create atomic
reservations, obtain the buyer's address, calculate seller shipping and tax,
then initialize payment. Any changed price or unavailable quantity requires
explicit buyer reconfirmation.

Do not launch real-money checkout until a marketplace-capable payment and payout
provider, webhook verification, refunds, disputes, tax obligations, prohibited
item policy, and seller terms have been completed. The current Medusa system
payment provider is suitable only for development.

### 7.6 Order lifecycle

1. Buyer submits checkout with an idempotency key.
2. Medusa atomically reserves all requested quantities.
3. Server calculates authoritative price, fees, shipping, and tax.
4. Payment is authorized/captured according to the selected provider workflow.
5. Reservations convert to sales and immutable seller-order lines.
6. Seller is notified and ships within the stated handling window.
7. Seller records carrier and tracking; buyer receives status updates.
8. Buyer confirms receipt and may leave one verified rating/comment for that
   seller order; the order becomes delivered and seller aggregates are updated.
9. Payout remains held until the configured shipment/delivery threshold.
10. Cancellation, refund, return, dispute, and failed-payout transitions are
   handled by idempotent workflows and verified webhooks.

## 8. API and service surface

Exact route naming can follow existing conventions, but the following behaviors
are required:

### TCGRec same-origin APIs

- seller status/onboarding read
- inventory search, create, update, remove, and bulk import
- offer create, edit, publish, pause, and remove
- public card offers and seller storefront reads
- unified cart read plus platform-product and marketplace-offer add/update/remove
- checkout price/revalidation and submission
- seller order fulfillment and tracking
- buyer order history and cancellation/refund requests
- verified seller-feedback submission for shipped buyer-owned orders
- image upload using the existing object-storage boundary

### Custom Medusa routes/workflows

- internal authenticated seller/inventory/listing commands
- public normalized offer queries with strict field selection
- public seller feedback reads without buyer identity
- atomic reservation/release/convert workflows
- checkout, seller-order split, payment, fulfillment, refund, and payout workflows
- verified provider webhooks
- scheduled reservation expiry and stuck-order reconciliation

All list and batch endpoints require bounded pagination and batch sizes. Public
offer reads need indexes on game/printing/status/condition/price and must never
return draft or held offers.

## 9. Moderation and administration

Extend `apps/tcg-admin` instead of relying only on the Medusa dashboard.

Add administrator views for:

- seller onboarding and status
- active/draft/held/removed offers
- reported offers and seller reports
- suspicious price, quantity, refund, and cancellation patterns
- open orders, fulfillment exceptions, disputes, and payout holds
- inventory adjustment and marketplace audit history

Recommended TCGREC capabilities to add to `@repo/moderation-policy`:

- `VIEW_MARKETPLACE`
- `MODERATE_LISTINGS`
- `SUSPEND_SELLERS`
- `RESOLVE_ORDERS`
- `MANAGE_PAYOUTS`

Map these to explicit marketplace moderation grants rather than assuming every
user moderator may control money or payouts. Financial actions should require a
platform administrator or a separate high-trust capability and mandatory audit
reason.

Moderators may hold or remove an offer but must not directly edit its price,
condition, or seller-owned description. Administrative inventory corrections,
refunds, and payout changes require an immutable reason and before/after audit.

## 10. Security, privacy, and trust requirements

- Recheck the account, TCGREC ban, seller status, and resource ownership on every
  protected server mutation.
- Enforce same-origin requests, Zod validation, rate limits, idempotency, and
  bounded quantities/batches.
- Use integer minor units and ISO currencies everywhere.
- Verify every payment/payout webhook signature and make webhook processing
  idempotent.
- Keep payout credentials, Medusa credentials, seller addresses, and provider
  account details server-only.
- Use signed upload URLs and validate image type, size, count, and ownership;
  scan uploads before public display.
- Add anti-enumeration controls to private inventory and order APIs.
- Record immutable audit events for listing publication, inventory adjustments,
  moderation, refunds, disputes, and payouts.
- Add buyer and seller reporting, blocking, fraud signals, and account velocity
  limits before public launch.
- Update Privacy, Terms, seller terms, prohibited-item policy, return policy, and
  data-retention disclosures before collecting seller identity, addresses, tax,
  or payout information.
- Do not store raw payment card or identity-verification documents.

## 11. Testing strategy

Per repository policy, tests must be written before each implementation slice.

### Characterization tests first

Lock down the existing behavior of:

- card detail pages and descriptive routes
- add-to-shopping-list and browser privacy behavior
- shopping-list exports and internal seller offer actions
- shared session and TCGREC site-ban enforcement
- existing Medusa product cart and checkout
- personal collection and list ownership rules

### Unit tests

- exact printing identity and normalization
- money, fee, and shipping calculations
- inventory availability and adjustment rules
- offer state machine
- seller eligibility and moderation capability mapping
- import deduplication and merge previews
- reservation expiration and idempotency

### Integration tests

- signed TCGRec-to-Medusa identity assertions
- seller ownership on every mutation
- list/collection import into sale inventory
- concurrent reservation attempts for the final copy
- checkout price change and reservation release
- webhook replay, refund, cancellation, and payout transitions
- TCGREC ban/suspension behavior with active listings and open orders

### Browser tests

- seller onboarding and inventory creation
- select cards from a list and create offers in bulk
- edit/pause/publish from both inventory and source-list views
- card page offer filtering and accessible add-to-cart behavior
- recommendation offer selection and batch add-to-cart review
- unified Shop search and category behavior without a separate Gear navigation
- buyer checkout and seller fulfillment
- desktop, tablet, and mobile layouts
- keyboard navigation, screen-reader labels, focus, and error summaries

### Security tests

- cross-user inventory/listing/order access
- forged user assertion and expired assertion
- CSRF and cross-origin mutations
- price/quantity tampering
- duplicate checkout and webhook replay
- banned/suspended seller and buyer attempts
- malicious uploads and unsafe seller content
- accidental leakage of seller address or payout fields

## 12. Delivery phases

### Phase 0 — Decisions and compliance

- Select supported launch countries, payout provider, fee model, tax approach,
  shipping expectations, returns, disputes, and prohibited-item policy.
- Decide the payout hold and seller eligibility rules.
- Document marketplace operational ownership and incident procedures.

**Exit:** legal/operational requirements and payment architecture are approved.

### Phase 1 — Contracts and marketplace module

- Add characterization tests.
- Create shared contracts/client packages.
- Extend the installed Medusa backend with seller, inventory, offer, adjustment,
  and reservation models.
- Generalize the current server-side Medusa and cart-session code without
  changing existing platform-product behavior.
- Add signed internal identity assertions, migrations, indexes, and audit events.

**Exit:** service tests prove ownership, idempotency, state transitions, and
concurrent stock safety.

### Phase 2 — Seller inventory and list imports

- Add `/sell` onboarding and inventory routes.
- Add manual exact-printing inventory entry.
- Add collection/list/deck/shopping-list import with selection and merge preview.
- Add draft offer creation and source-list bulk controls.

**Exit:** a signed-in MTG user can select cards from a list, add exact copies to
sale inventory, create draft offers, and manage them without affecting the source
list or existing shopping list.

### Phase 3 — Unified Shop and embedded purchase actions

- Consolidate the card-research Shop and existing product catalog under `/shop`
  and contextual game Shop routes.
- Redirect former Gear routes and remove separate Gear navigation.
- Add public offer queries and seller storefronts.
- Add seller offer sections to individual card pages.
- Add live offer summaries and direct cart actions to recommendations, deck
  tools, collections, and list rows.
- Add filters, sorting, availability, responsive design, structured metadata,
  and reporting.

**Exit:** buyers can discover platform products and real card offers in one Shop,
then add an exact purchasable offer directly from Shop, card, recommendation,
deck, collection, or list surfaces while current card features continue to work.

### Phase 4 — Reservation, cart, and sandbox checkout

- Extend the current cart API, header badge, `/cart`, and checkout components with
  marketplace fulfillment groups.
- Implement one-seller reservations and authoritative checkout totals.
- Create sandbox orders, seller fulfillment UI, notifications, cancellations,
  and reservation cleanup.

**Exit:** end-to-end sandbox purchases cannot oversell and are safely retryable.

### Phase 5 — Payments, payouts, and production readiness

- Complete seller payout onboarding and verified provider webhooks.
- Add fees, taxes, refunds, returns, disputes, payout holds, reconciliation, and
  administrator exception queues.
- Complete legal copy, monitoring, alerts, backups, privacy review, load testing,
  and staged rollout controls.

**Exit:** production-readiness review approves real-money transactions.

### Phase 6 — Multi-seller and additional games

- Add multi-seller visual carts and seller-order splitting.
- Connect authoritative catalogs for additional TCGs before enabling their sale
  inventory.
- Add per-game condition/finish/language rules through shared contracts rather
  than MTG-only conditionals in components.

## 13. Initial acceptance criteria

The first usable marketplace increment is complete when:

- an authenticated, eligible MTG user can create a seller profile
- a seller can select some or all cards from an accessible list
- exact printing, quantity, finish, language, and condition survive import
- imported inventory is distinct from the original list and personal collection
- the seller can create, price, publish, pause, and remove offers in bulk
- list rows show their linked inventory and offer state
- an individual MTG card page shows only active, available matching offers
- public offer responses contain no private seller data
- an unavailable copy cannot be reserved by two buyers concurrently
- marketplace cards and platform products use the existing header cart and
  `/cart` experience without breaking current items or the httpOnly cart session
- `/shop` and `/{game-slug}/shop` are the only primary storefronts; former Gear
  URLs redirect locally and Gear is absent from primary navigation
- a recommendation with a canonical card identity can show live offers and add
  the buyer-confirmed exact offer to the existing cart
- batch recommendations can be reviewed, grouped by seller, and added without
  duplicating or silently replacing cart lines
- site bans and seller suspensions prevent new marketplace activity without
  deleting historical orders
- only the owning buyer can leave one rating after shipment, and public seller
  aggregates and comments are derived only from those verified purchases
- existing Medusa commerce, shopping lists, card search, card details, auth, and
  contextual navigation continue to pass their regression suites
- all schema, behavior, configuration, and deployment documentation is updated
  with the implemented slice

## 14. Explicit non-goals for the first increment

- auctions, bidding, or negotiated offers
- trades or card-for-card swaps
- anonymous selling
- direct messaging between buyers and sellers
- one-payment mixed fulfillment across platform stock and several peer sellers
- multi-seller checkout before one-seller stock and fulfillment are proven
- real-money launch using the current system payment provider
- selling games that do not yet have an authoritative printing-level catalog
- silently turning a personal collection, deck, or shopping list into sale stock
