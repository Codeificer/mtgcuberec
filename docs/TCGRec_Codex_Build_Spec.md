# TCGRec — Seller Business Management Platform Build Specification

> **Status:** Complete planning specification; implementation is incremental.  
> **Last verified against the repository:** October 23, 2026.

## Authority and scope

This document is subordinate to the repository instructions. Before using it to
plan or implement work, read the root `AGENTS.md`, then the `AGENTS.md` for every
application or package in scope. If this document conflicts with those files,
the relevant `AGENTS.md` wins.

This is a product and engineering build specification, not a claim that every
capability below exists. The implementation status and gap analysis in this
document describe the verified baseline. Future agents must re-check the code
before relying on that snapshot.

## Instructions for Codex

You are working in the existing **TCGRec** codebase. TCGRec is intended to be a **TCG seller business management platform**, not primarily a personal collection tracker. The project is **not deployed yet**.

**First inspect the repository** and identify its framework, database, ORM, authentication, current routes, components, schemas, tests, and existing functionality. Do not assume a particular stack or rebuild working features. Reuse existing conventions and explain any necessary architectural changes. The verified baseline below accelerates that inspection but does not replace it.

Your goal is to implement a robust foundation for seller operations: purchasing, supplier relationships, inventory, listings, sales, cost basis, profitability, and reporting.

**Do not attempt to implement the entire roadmap in one unreviewable change.** Begin by creating a concise gap analysis and implementation plan, then implement Phase 1 in small, testable increments. If you cannot inspect the repo, request the relevant files rather than inventing its structure.

## Verified repository baseline

TCGRec is not a new standalone application. It is part of the existing npm and
Turborepo monorepo and must preserve the ownership boundaries already documented
in `AGENTS.md` and `docs/ARCHITECTURE.md`.

| Concern | Current owner and implementation |
| --- | --- |
| Public seller UI | `tcg-main`, a Next.js 14 App Router application with a local plain-CSS component tree |
| Protected operator UI | `apps/tcg-admin`, a separate Next.js 14 administration application |
| Marketplace transactions | `apps/medusa-backend`, using Medusa modules and MikroORM migrations |
| Shared marketplace contracts | `@repo/marketplace-contracts`; framework-neutral request and response contracts belong here |
| Shared identity/session behavior | Existing account-service and shared OTP/session boundary; do not create a parallel seller login system |
| Catalog identity | Existing read-only catalog clients and exact provider printing IDs; do not copy the card catalog into the commerce database |
| MTGCubeRec application data | `@repo/core-db`; this is not the owner of TCGRec seller business transactions |
| Analysis data | `@repo/mtg-db`; this is not the owner of marketplace or seller accounting data |

The current seller workspace already exposes `/sell`, `/sell/inventory`,
`/sell/inventory/add`, `/sell/import`, `/sell/listings`, `/sell/orders`,
`/sell/analytics`, `/sell/settings`, and scan/detail routes. Public buyers have
seller storefronts under `/shop/sellers/{slug}`. These routes are the starting
point for the work in this specification; do not create a second seller portal.

The commerce module already models:

- one seller profile per user, seller shipping profiles, and a public slug;
- exact-printing sale inventory with finish, language, condition, total quantity,
  reserved quantity, provenance, source references, and optimistic versioning;
- immutable, idempotent inventory adjustments for imports, corrections,
  reservations, releases, sales, cancellations, refunds, and returns;
- one offer per sale-inventory row, with a catalog snapshot and independent
  listing state;
- cart items and expiring reservations;
- marketplace orders, seller orders, immutable order-line snapshots, held
  payouts, reports, and marketplace audit events;
- CSV and owned-list imports, bulk listing controls, order fulfillment,
  sandbox-only checkout, seller storefronts, and operational seller insights.

Production payments and payouts are deliberately not enabled. Existing UI copy
that labels orders, proceeds, or payouts as sandbox data must remain accurate
until a production payment boundary is implemented and reviewed.

## Data ownership decision

Seller business transactions belong in the Medusa marketplace module. Purchases,
suppliers, cost allocations, seller expenses, manual sales, returns, payments,
and lot-level cost history must not be added to the MTGCubeRec Prisma schema.

Use these boundaries:

1. Add durable commerce entities and transaction services under
   `apps/medusa-backend/src/modules/marketplace` with Medusa migrations.
2. Put framework-neutral money calculations, allocation rules, validation
   contracts, and DTOs used by more than one workspace in an `@repo/*` package,
   normally `@repo/marketplace-contracts` or a focused package if the domain
   becomes large enough.
3. Keep `tcg-main` as a thin, server-authorized presentation and composition
   layer. Its UI stays local and plain CSS.
4. Keep `apps/tcg-admin` for global operational controls and reviews, not normal
   seller bookkeeping.
5. Continue using provider printing IDs and immutable card snapshots. Catalog
   metadata is referenced, not re-owned by the commerce module.

For Phase 1, `marketplace_seller.id` is the tenant boundary. A separate
organization and team-membership hierarchy is deferred to Phase 4. All new
tables must nevertheless use `seller_id` so the later migration to multi-user
organizations does not require unscoped records. Do not imply that the current
one-user seller profile already provides organization membership or roles.

## Verified Phase 1 gap analysis

| Capability | Status | Required work |
| --- | --- | --- |
| Exact-printing sale inventory | Partial | Current rows aggregate identical printing/finish/language/condition. Add lots so copies with different acquisition costs, dates, or locations are never merged. |
| Quantity safety and reservations | Existing foundation | Preserve the current atomic reservation and idempotent adjustment flows. Extend movement reasons and lot allocation without bypassing them. |
| Inventory search/import | Partial | Search, catalog add, owned-list import, CSV import, and quantity correction exist. Add lot, location, acquisition source, age, and cost filters plus a lot activity view. |
| Supplier/contact records | Missing | Add seller-scoped contacts, roles, private notes, contact methods, marketplace handles, and computed purchase history. |
| Purchase receiving | Missing | Add purchase headers/lines, payment state, capitalized costs, attachments-by-reference, and an idempotent receive transaction. |
| Cost allocation and lot basis | Missing | Add deterministic proportional/equal/manual allocation, rounding reconciliation, allocation audit data, and remaining cost basis. |
| Internal TCGRec orders | Existing foundation | Orders, seller splits, immutable catalog snapshots, reservations, cancellations/refunds, and held payouts exist. Extend them with selected lot allocations and cost-basis snapshots. |
| Manual/external-channel sales | Missing | Add seller-entered channels and manual sales without pretending an external marketplace sync exists. Reuse the same stock and ledger transaction. |
| Fees, fulfillment expenses, and payments | Partial | Platform/processor fee and shipping totals exist on marketplace records. Add explicit seller expenses, payment/settlement records, refunds, and order-level contribution calculations. |
| Returns and stock disposition | Partial | Adjustment reasons and order states exist. Add return/refund records, partial quantities, disposition, money movement, and compensating lot movements. |
| Seller analytics | Partial | Operational stock/listing/order/sandbox proceeds metrics exist. Add date-range financial reporting only after cost and expense records are authoritative. |
| Tenant isolation | Partial | Current service calls are seller-scoped. Every new query and mutation needs server-side `seller_id` enforcement and negative authorization tests. |
| Organization/team permissions | Deferred | Keep the seller boundary ready for later organization membership; do not introduce an incomplete role model in Phase 1. |

## Product principles

- Business-first: optimize for resellers, high-volume sellers, and eventual card shops.
- Accurate financials: distinguish revenue, proceeds, cost basis, realized profit, unrealized spread, and cash recovery.
- Traceability: every stock and financial change should have an auditable source.
- Fast workflows: bulk entry, search, filters, and rapid checkout matter more than decorative dashboards.
- Safe inventory: prevent negative stock, duplicate transactions, and double-selling.
- Extensible: support multiple marketplaces, storage locations, users, and integrations later.
- Do not invent market prices or imply external integrations exist when they do not.

## Core domain model

Use or adapt these entities to the existing schema:

| Entity | Purpose |
| --- | --- |
| User | Authenticated person |
| Organization | Seller business; owner and future team membership |
| Contact | Supplier, buyer, trade partner; multiple roles per contact |
| CardProduct | Catalog identity: game, set, number, printing, language, etc. |
| InventoryLot | Owned stock with condition, acquisition, cost basis, and quantity |
| InventoryMovement | Immutable record of stock additions, removals, transfers, corrections, reservations |
| StorageLocation | Hierarchical physical storage |
| Purchase | Acquisition header: supplier, date, total paid, shipping, tax, fees |
| PurchaseLine | Products and quantities acquired |
| CostAllocation | Traceable allocation of purchase-level cost to lots |
| Listing | Channel-specific listing and price, separate from physical stock |
| Order | Sale header: channel, date, status, buyer, shipping charged, discounts, taxes |
| OrderLine | Product, lot allocation, quantity, sale price, cost basis at sale |
| Expense | Fees, packaging, shipping labels, booth fees, etc. |
| Payment | Money paid/received, method, refunds, settlement status |
| ReturnRefund | Returned items, refunds, inventory disposition |
| Event | Card show/convention with associated sales and expenses |
| Trade | Incoming/outgoing cards and cash exchanged |
| AuditLog | Who changed important data, when, and why |

**Important distinctions:**

1. A **catalog product** is not an owned inventory item.
2. Multiple lots of the same card may have different acquisition costs, conditions, locations, and acquisition dates.
3. A lot may be fulfilled across multiple sales; order lines must retain the cost basis used at sale time.
4. Listings and stock are distinct. A card can be listed on multiple channels without multiplying on-hand stock.
5. Model **physical quantity**, **reserved quantity**, and **available-to-sell quantity** separately. Define available-to-sell = on-hand minus reserved, with nonnegative invariants.
6. Inventory statuses and listing statuses are separate concepts.
7. Scope all seller data to the owning organization and enforce authorization server-side.
8. Prefer database transactions and idempotency keys for sale, import, and sync operations.
9. Do not hard-delete completed financial transactions or stock movement history; use reversals/corrections.
10. Monetary amounts should use fixed-precision decimal or integer minor units, not binary floating point.

## Minimum additive Phase 1 data model

Names may be adjusted to Medusa conventions after implementation inspection, but
the ownership and invariants are required. Prefer additive migrations and
backfills over repurposing historical columns.

| Proposed record | Required relationship and responsibility |
| --- | --- |
| `seller_contact` | Belongs to `seller_id`; private supplier/buyer/trade-partner details and role tags. |
| `seller_purchase` | Belongs to `seller_id`; header totals, acquisition type/date, supplier, currency, status, allocation method, notes, and idempotency key. |
| `seller_purchase_line` | Belongs to a purchase; exact printing snapshot, acquired quantity, and optional market estimate used only for allocation. |
| `inventory_lot` | Belongs to `seller_id`, one sale-inventory identity, and optionally a purchase line/location; owns acquired/on-hand/reserved quantities, unit/total allocated cost, acquisition date, SKU, and immutable source references. |
| `inventory_lot_movement` | Immutable quantity delta and after-values for one lot, with actor, reason, source record, and unique idempotency key. Existing aggregate `inventory_adjustment` remains valid while lot movements are introduced. |
| `storage_location` | Belongs to `seller_id`; optional parent location, stable code/name, and archival state. Prevent parent cycles. |
| `purchase_cost_allocation` | Links a purchase/line to a lot and records allocated minor units, method, inputs, and allocation version. Allocations for a finalized purchase must reconcile exactly. |
| `order_line_lot_allocation` | Links an order line to one or more lots and snapshots quantity and cost basis at sale. Later lot changes must not rewrite historical COGS. |
| `seller_expense` | Seller-scoped amount, category, date, currency, and optional order/purchase/event relationship; distinguishes direct fulfillment costs from overhead. |
| `seller_payment` | Seller-scoped receivable/payable movement, method, settlement state, external reference, amount, and optional order/purchase/refund relationship. |
| `seller_return_refund` | Seller/order-scoped return and money outcome, including partial quantities, disposition, and compensating transaction references. |

Manual sales should extend or compose the existing marketplace order and seller
order services so all channels share one allocation and stock ledger. Do not
create a second independent order engine. Channel is data: start with controlled
well-known values plus a validated custom label.

Required database and service invariants:

- all durable records are seller-scoped and all unique business keys include the
  appropriate seller boundary;
- finalized purchase allocations sum exactly to capitalized purchase cost in
  integer minor units;
- lot `on_hand >= 0`, `reserved >= 0`, and `reserved <= on_hand`;
- aggregate sale-inventory quantities equal their active lot totals after the lot
  migration is complete;
- receiving, reserving, selling, releasing, returning, and correcting stock run
  in database transactions with row/version checks and idempotency keys;
- completed financial records and movements are corrected with linked reversal
  entries, not destructive edits;
- one currency is explicit on every monetary record; Phase 1 must reject rather
  than silently combine unlike currencies;
- market estimates store source and observation time and never become cost basis
  or realized revenue by implication.

## Phase 1 — Must-have foundation (P0)

### 1. Inventory management

Build a searchable, filterable inventory page and add/edit flows.

Suggested fields: product/card, game, set, card number, variant/printing, language, condition, grading details if applicable, quantity, unit acquisition cost, current market estimate (if available), asking price, acquisition date, source purchase, SKU, storage location, tags, notes, and created/updated timestamps.

Support:
- Inventory lot creation and updates.
- Quantity corrections with reason and audit history.
- Separate on-hand, reserved, and available quantities.
- Inventory statuses such as available, reserved, damaged, lost, and sold-out as appropriate; avoid redundant or contradictory state.
- Search by card name, set, SKU, and location.
- Filters for game, condition, age, status, location, and acquisition source.
- Inventory detail view with a chronological activity timeline.
- Duplicate detection suggestions without incorrectly merging lots with different costs or conditions.

### 2. Supplier/contact management

Create contact records with name, contact methods, marketplace usernames, role tags (supplier/customer/trade partner), notes, preferred flag, and purchase history.

Contact detail should show total purchases, total amount spent, acquired quantity, recent purchases, and any outstanding balances where payment tracking exists. Treat ratings and notes as private internal data.

### 3. Purchases and collection acquisition

Create purchase headers and lines, with supplier, date, acquisition type (single cards, bulk, collection, sealed, trade), purchase amount, shipping/taxes/fees, payment status, receipts/attachments if storage exists, and notes.

Support collection purchases containing many cards. Allocate the total capitalized acquisition cost across inventory lots:
- Default: proportional to recorded market estimates, if reliable estimates exist.
- Fallback: equal allocation or manual allocation when estimates are missing.
- Allow manual adjustments and validate that allocated amounts sum exactly to total allocable cost (including rounding remainder).
- Preserve the original purchase total and allocation method for auditing.
- Do not treat projected resale value as realized profit.

### 4. Sales, fulfillment, and profitability

Record sales from TCGplayer, eBay, Whatnot, Facebook, Discord, local shows, private sales, and custom channels. Start with **manual recording**; external sync is a later phase.

Capture order ID, date, channel, buyer (optional), order lines, quantities, prices, discounts, buyer-paid shipping, selling fees, shipping labels, packaging, refunds, taxes, status, payment status, and fulfillment status.

On completion:
- Allocate stock from selected lots, preserving exact lot-level cost basis.
- Atomically reduce available stock / release reservations.
- Prevent the same quantity being sold twice.
- Preserve immutable sale snapshots for historical reporting.
- Support cancellation, partial fulfillment, returns, and refunds using explicit compensating transactions.

Define financial calculations clearly:
- **Gross merchandise sales** = sum of item selling prices before discounts and refunds.
- **Net revenue** = merchandise sales minus discounts and refunds, plus applicable shipping revenue; exclude sales tax collected on behalf of tax authorities.
- **Net proceeds before COGS** = net revenue minus marketplace/payment fees and seller-paid fulfillment expenses.
- **Realized contribution profit** = net proceeds before COGS minus cost of goods sold.
- Keep broader business overhead separate from order contribution profit; label any fully loaded net profit metric explicitly.
- **Gross margin %** = (net revenue − COGS) / net revenue when net revenue > 0; **contribution margin %** = realized contribution profit / net revenue.

### 5. Seller dashboard

Show reliable, labeled metrics based on actual records:
- On-hand inventory units and distinct SKUs/lots.
- Total inventory cost basis (remaining stock).
- Estimated market value where price data exists, with timestamp/source and missing-data coverage.
- Unrealized market spread = estimated market value minus remaining cost basis (not guaranteed profit).
- Sales, realized contribution profit, order count, and average order value over selected periods.
- Active listings, pending fulfillment, aging inventory, and recent activity.
- 7/30/90-day and custom-date filters.

Include useful empty states and never substitute fake values for missing data.

## Phase 2 — Operational efficiency (P1)

### Physical storage locations

Implement flexible hierarchy (room > shelf > box > section, or binder > page > slot), inventory transfers with movement history, location-based search, and unassigned-location alerts.

### Bulk operations and imports

Implement CSV import/export, downloadable template, preview, field mapping, validation, duplicate warnings, error reporting, and idempotent retry behavior. Add bulk price, tag, location, and status edits with confirmation and audit records.

### Inventory analytics

Add aging buckets (0–30, 31–60, 61–90, 91–180, 180+ days), sell-through, inventory turnover, slow movers, price changes when a valid price feed exists, and profitability by game, set, channel, and acquisition source. Clearly document formulas and date windows.

### Collection-level cost recovery

For each acquired collection, show total capital invested, sales proceeds after direct selling costs, cost basis recognized on sold items, remaining cost basis, estimated remaining market value, and **cash recovery % = cumulative net cash proceeds / original collection investment**. Do not confuse cash recovery with accounting profit.

## Phase 3 — Seller workflows (P2)

### Listing management

Support multiple channel listings per item with channel, external ID, URL, price, quantity, created/updated dates, and status (draft/active/paused/ended). Maintain a single authoritative available-to-sell stock pool; cross-listing must not double-count inventory.

### Trades

Record incoming/outgoing lots, quantities, agreed values, cash difference, partner, and date. Ensure stock movements and cost basis are traceable; make tax/accounting treatment configurable or clearly marked for accountant review.

### Card show mode

Event setup, inventory assigned to event, quick checkout, split tender, booth/travel/processing expenses, event sales reporting, and post-event reconciliation. Prioritize mobile usability and fast search.

### QR/barcode tools

Generate printable location labels and scan to open a location or item, with safe move/transfer flows.

## Phase 4 — Advanced capabilities (P3)

- Marketplace integrations, only where officially supported and authorized; build retry-safe sync and conflict handling.
- Pricing suggestions using documented sources, fees, age, target margin, and confidence indicators.
- Purchase-offer evaluator with market value, desired acquisition %, expected fees, and downside scenarios.
- Multi-user organizations with roles (owner, manager, employee, inventory clerk, accountant) and permission checks.
- Advanced reconciliation, alerts, saved reports, and configurable business rules.

## Suggested pages/navigation

- **Overview** — KPIs, trends, alerts, recent activity.
- **Inventory** — list, add/edit, lot detail, movements, locations.
- **Purchases** — purchase list, new purchase, collection allocation, purchase detail.
- **Contacts** — suppliers/customers, contact detail, transaction history.
- **Sales & Orders** — order list, manual sale, fulfillment, returns/refunds.
- **Listings** — channel listing management (Phase 3).
- **Analytics** — profitability, aging, recovery, channel performance.
- **Events** — card show mode (Phase 3).
- **Settings** — organization, channels, expense categories, CSV mappings, users/roles later.

## UX requirements

- Responsive desktop-first tables with practical mobile flows.
- Clear search, sorting, pagination, saved filters later, and useful empty/loading/error states.
- Fast add-purchase → allocate cost → receive inventory workflow.
- Fast select inventory → record sale → reduce stock → show profit workflow.
- Explicit confirmation for destructive or high-impact actions.
- Display currency consistently and show how each financial metric is calculated.
- Accessible forms, keyboard navigation, validation, and actionable error messages.

## Engineering and quality requirements

- Follow repository conventions and reuse its existing design system.
- Add schema migrations with indexes and foreign keys appropriate to query patterns.
- Enforce tenant isolation, validation, and permissions at API/database boundaries, not just in UI.
- Use atomic transactions for purchase receiving, stock movements, reservations, and sales.
- Implement idempotency for external imports and future marketplace webhooks.
- Add tests for cost allocation rounding, partial sales across lots, reservations, overselling prevention, returns, cancellations, refunds, and financial calculations.
- Seed only clearly marked development/demo data; never show invented metrics as live business data.
- Document environment variables, migration commands, setup, and how to run tests.
- Avoid unnecessary dependencies and avoid speculative integrations.

## Acceptance criteria for Phase 1

1. A seller can create a supplier and record a collection purchase with multiple cards.
2. The purchase cost is allocated to inventory lots accurately, with the total reconciled to the original cost.
3. Inventory displays accurate on-hand, reserved, and available quantities, and a complete movement history.
4. A seller can record a partial sale of inventory from a selected lot, including channel fees and shipping expenses.
5. Stock is reduced exactly once, and the sale shows correct historical cost basis and realized contribution profit.
6. Concurrent or repeated attempts to sell the same units cannot oversell or double-deduct inventory.
7. Seller dashboard metrics agree with the underlying purchase, inventory, and sale records.
8. A seller cannot access another organization's private data.
9. Automated tests cover the key inventory and financial invariants.
10. Existing functionality continues working, and setup/migration instructions are updated.

## Ordered implementation plan

Each item is intended to be a reviewable change with its own migration, contract
tests, service tests, consumer checks, and documentation update. Do not combine
the full sequence into one pull request.

1. **Characterize existing stock behavior.** Add tests around imports,
   corrections, reservations, releases, checkout conversion, cancellation,
   refunds, optimistic versions, and seller isolation before changing the
   model.
2. **Add pure financial primitives.** In shared framework-neutral code, implement
   integer-minor-unit cost allocation, deterministic remainder handling, and the
   documented revenue/proceeds/COGS/contribution formulas. Cover zero values,
   partial quantities, ties, rounding, and invalid currencies.
3. **Introduce locations and lots.** Add seller-scoped locations, inventory lots,
   lot movements, and an idempotent backfill that creates an opening lot for each
   existing inventory row. Keep aggregate quantities compatible while all
   callers migrate.
4. **Make inventory services lot-aware.** Receive, adjust, reserve, release,
   fulfill, cancel, and return through one transaction boundary. Add concurrent
   oversell and retry tests. Then add lot/location/activity UI to the existing
   `/sell/inventory` routes.
5. **Add contacts and purchases.** Implement seller-scoped contacts, purchase
   drafts, lines, cost inputs, allocation previews, finalization, and an atomic
   receive operation. Add `/sell/contacts` and `/sell/purchases` to the existing
   seller workspace navigation.
6. **Snapshot COGS on sales.** Add order-line lot allocations and preserve their
   cost snapshot when an internal marketplace order completes. Verify partial
   fills across lots and compensating cancellation/return behavior.
7. **Add manual channel sales.** Compose the same order, inventory, expense, and
   payment services for seller-entered external/private/local transactions. Do
   not add scraping or pretend synchronization exists.
8. **Add expenses, payments, and return/refund detail.** Separate direct order
   costs from overhead and connect compensating inventory and money movements.
9. **Upgrade analytics.** Replace sandbox operational estimates with clearly
   scoped period metrics only where authoritative cost/payment data exists. Show
   missing market-data coverage and formula disclosures.
10. **Stabilize and document.** Add full authorization matrices, migration and
    rollback rehearsal, pagination/index checks, accessibility and mobile QA,
    setup instructions, and reconciliation tests across source records and
    dashboard totals.

## Phase 1 acceptance status

As of the verified date, Phase 1 is **not complete**. Existing marketplace work
provides important foundations, but acceptance requires the missing seller
ledger, acquisition, and cost-basis capabilities.

| Acceptance criterion | Current status |
| --- | --- |
| Create supplier and receive a multi-card collection purchase | Not implemented |
| Reconciled purchase-cost allocation to lots | Not implemented |
| Accurate on-hand/reserved/available quantities with complete history | Partial: aggregate quantities and adjustments exist; acquisition lots do not |
| Record a partial lot sale with fees and shipping expense | Partial: marketplace sales exist; selected lot COGS and full direct expenses do not |
| Reduce stock exactly once and report historical cost/profit | Partial: idempotent stock flow exists; historical lot COGS/profit does not |
| Prevent concurrent/repeated overselling | Existing foundation; must be re-proven after lot integration |
| Dashboard reconciles to purchase, stock, and sale ledgers | Not implemented |
| Seller data cannot cross tenant boundaries | Existing foundation; new records require negative authorization coverage |
| Automated inventory and financial invariant coverage | Partial |
| Existing behavior and setup remain documented and working | Required for every increment |

## Execution and maintenance protocol

When implementing from this specification:

1. Read the root and affected workspace `AGENTS.md` files first.
2. Re-verify the relevant code and update the baseline/gap table if it changed.
3. Select the next incomplete increment from the ordered plan and state its
   explicit scope; do not interpret this document as authorization to implement
   all phases at once.
4. Add characterization tests before moving established behavior, then implement
   the smallest coherent schema, service, contract, and UI slice.
5. Use Medusa migrations for commerce data. Generate migrations in the affected
   workspace, inspect the SQL, and do not apply destructive production changes
   without an explicit deployment plan.
6. Run focused tests plus affected package and consumer type checks/builds. For
   concurrency and financial work, include database-backed invariant tests; pure
   unit tests alone are insufficient.
7. Update the relevant architecture, database, API, deployment, decision, and
   current-state documentation in the same change when affected.
8. Report changed files, migrations created or applied, commands and results,
   assumptions, operational rollout needs, and remaining acceptance gaps.

The next recommended implementation slice is steps 1 and 2: characterize the
current transaction-safe inventory flow and add tested shared cost-allocation
and profitability primitives. It changes no production data and creates the
safety net needed before inventory lots are introduced.

**Priority:** correctness of inventory quantities and seller profitability over breadth of features. Build a reliable foundation before adding marketplace automation or AI features.
