# Database

> Reference for both databases. Update when schemas change, migrations are added, or access patterns change.

---

## Three Separate Databases

This monorepo uses **three independent PostgreSQL databases** that must never be merged.

|                   | core-rec DB                     | MTG Analysis DB                                | Medusa commerce DB              |
| ----------------- | ------------------------------- | ---------------------------------------------- | ------------------------------- |
| **Env var**       | `DATABASE_URL`                  | `MTG_DATABASE_URL`                             | `MEDUSA_DATABASE_URL`           |
| **Default port**  | 5432                            | 5433                                           | 5434                            |
| **Owner**         | `mtg-main`                      | `apps/mtg-api` / `workers/mtg-analysis-worker` | `apps/medusa-backend`           |
| **Schema source** | `mtg-main/prisma/schema.prisma` | `packages/mtg-db/prisma/schema.prisma`         | Medusa core + custom modules    |
| **Client**        | `@repo/core-db`                 | `@repo/mtg-db`                                 | Medusa module services/MikroORM |
| **Extensions**    | None                            | `pgvector`, `pg_trgm`, `unaccent`              | None                            |
| **Docker image**  | `postgres:15-alpine`            | `pgvector/pgvector:pg15`                       | `postgres:15-alpine`            |

**Constraint:** `mtg-main` must never import `@repo/mtg-db`. It accesses analysis data only via the `mtg-api` HTTP service.

The Medusa commerce database is a third boundary configured by
`MEDUSA_DATABASE_URL` (port 5434 locally). Standard products and the custom
marketplace module share this commerce database so offer availability,
reservations, and checkout update atomically. It does not own user identity or
the card catalog.

### Medusa marketplace module

Base migration: `apps/medusa-backend/src/modules/marketplace/migrations/Migration20261021120000.ts`.
CMS affiliate attribution columns and index are added by
`Migration20261023120000.ts`. Verified-purchase seller feedback is added by
`Migration20261024120000.ts`. The additive `Migration20261024130000.ts` adds
the `item_type`, `accessory_category`, and `product_description` inventory
columns plus the seller/type/category lookup index.
`Migration20261025120000.ts` adds durable marketplace cases, participant and
moderator messages, status/assignment/resolution state, and persisted advisory
risk results.
`Migration20261027120000.ts` adds seller-funded shop/listing coupons, bounded
redemptions, immutable order discount snapshots, and seller settlement fields.
`Migration20261030120000.ts` adds one immutable buyer unpacking-video record per
seller shipment after fulfillment begins.
`Migration20261030170000.ts` adds one immutable seller packing-video record per
seller order with an independently auditable buyer-sharing flag.

| Tables                                                                             | Purpose                                                                                                                                            |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `marketplace_seller`, `seller_shipping_profile`                                    | Opaque shared-user ownership, eligibility, public seller profile, private operational defaults including the ship-from address, and shipping rules |
| `sale_inventory_item`, `inventory_adjustment`                                      | Typed exact-printing card or seller-described accessory stock plus immutable quantity ledger                                                       |
| `card_offer`, `marketplace_cart_item`, `marketplace_reservation`                   | Listing state, grouped cart lines, optimistic versions, and expiring atomic reservations                                                           |
| `marketplace_order`, `seller_order`, `marketplace_order_line`                      | Buyer order, seller fulfillment, immutable purchase snapshots, and optional first-party CMS affiliate attribution copied from the cart line        |
| `seller_feedback`                                                                  | One verified buyer rating per seller order, receipt confirmation, public comment, and item-as-described result                                     |
| `order_unpacking_video`                                                            | One buyer-owned unpacking-video reference per shipped seller order, including validated file metadata and an idempotent audit key                  |
| `seller_packing_video`                                                             | One seller-owned packing-evidence video per seller order, including immutable file metadata and explicit buyer-sharing state                       |
| `marketplace_case`, `marketplace_case_message`                                     | One active case per seller order, retained buyer/seller/support conversation, case outcome, and explainable advisory risk scan                     |
| `marketplace_coupon`, `marketplace_coupon_target`, `marketplace_coupon_redemption` | Shop-wide or selected-listing coupon rules, eligibility targets, and immutable buyer redemption history                                            |
| `seller_payout`, `marketplace_report`, `marketplace_audit_event`                   | Held settlement records, moderation intake, and audit history                                                                                      |

Quantities and prices use integer columns; currency values are minor units.
Soft-delete timestamps and partial unique indexes preserve history while allowing
valid future replacement rows.
Seller rating aggregates on `marketplace_seller` are recalculated transactionally
from `seller_feedback`; arbitrary profile visitors cannot create ratings.
Unpacking-video rows are accepted only for the matching opaque buyer reference
after the seller order reaches `SHIPPED`, and the unique seller-order key keeps
the evidence attachment immutable.
Packing-video rows are accepted only from the seller that owns the order. Their
file reference and metadata remain immutable; only `share_with_buyer` may change,
and each creation or sharing change emits a marketplace audit event. Administrators
can review the evidence regardless of the buyer-sharing choice.
Coupon codes are unique per seller. Checkout locks and revalidates the coupon,
dates, eligible listing subtotal, global limit, and per-buyer limit before it
records the redemption. Coupons are seller-funded: platform fees and held payout
gross are calculated from merchandise subtotal after the coupon discount.
Case rows retain only opaque shared-user references. Account verification and
ban metadata remain in the core-rec database and are supplied as bounded
booleans/age during an authorized manual risk rescan; the databases are not
joined or merged. Authorized related-account review asks Medusa for bounded,
derived comparisons only: normalized historical shipping-address similarity
and weighted exact-printing sell-list overlap. An authorized side-by-side review
may fetch the two accounts' bounded historical shipping addresses and active,
available offer details directly from Medusa; raw commerce addresses are not
copied into the account-risk table. Account-saved addresses remain owned by the
core `TcgMarketplaceAccount` record and participate in the same normalization
and optional coordinate-distance comparison.

Development marketplace fixtures cross the identity/commerce boundary through a
coordinated root command rather than direct cross-database access:

```bash
npm run seed:marketplace-samples
```

The command first upserts Joseph's account and ten deterministic Gmail-alias
sample users in the core database, passes only their opaque user IDs to Medusa,
then upserts seller profiles, shipping settings, exact-printing inventory ledger
entries, active sandbox offers, and two seller orders per account spanning paid,
processing, shipped, and delivered states. Each order also receives a sandbox
payout fixture, while eight customer cases cover every workflow status and
priority with participant messages, resolutions, assignments, and deterministic
advisory risk summaries. Five sellers carry the same Unhinged printing of
`Ach! Hans, Run!` so the canonical card page exercises multi-seller offer
comparison. Fixture definitions are owned by
`@repo/marketplace-sample-data`. Stable inventory, checkout, case, and message
idempotency keys make the seed safe to rerun without increasing quantities or
duplicating orders, cases, or messages.

---

## core-rec Database

**Schema:** `mtg-main/prisma/schema.prisma`  
**Client access:** `@repo/core-db` owns singleton construction; `mtg-main/lib/db.ts` is the app-facing compatibility export. TCGRec uses it for public site configuration, contact persistence, and site-ban checks; TCGRec admin uses it for authorized operations, and the video worker uses it for its existing job access.  
**Migrations:** `mtg-main/prisma/migrations/`

### Major Entities

| Model                       | Purpose                                                                                                                                                                                                                                                           |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User`                      | Authenticated user. Can sign in via email or phone OTP. Roles: `USER`, `ADMIN`, `MODERATOR`.                                                                                                                                                                      |
| `Cube`                      | An MTG cube. Belongs to a user. Has cards, categories, tags, collaborators.                                                                                                                                                                                       |
| `CubeCard`                  | A card within a cube. Stores a Scryfall ID snapshot plus metadata.                                                                                                                                                                                                |
| `MaybeboardCard`            | Cards under consideration for inclusion in a cube.                                                                                                                                                                                                                |
| `CardCache`                 | Local Scryfall card data cache. Keyed by `scryfallId`.                                                                                                                                                                                                            |
| `DraftSession`              | A draft event. Can be synchronous or asynchronous; human and/or AI players.                                                                                                                                                                                       |
| `DraftParticipant`          | A seat in a draft (human user or AI bot).                                                                                                                                                                                                                         |
| `DraftPack`                 | A physical pack travelling around the table during a draft.                                                                                                                                                                                                       |
| `DraftPackCard`             | A card slot in a pack. Snapshots card data at draft-creation time.                                                                                                                                                                                                |
| `DraftTurnAction`           | One resolved pick/burn turn. Idempotency key prevents duplicate actions.                                                                                                                                                                                          |
| `SavedDeck`                 | A built deck from a draft or saved manually.                                                                                                                                                                                                                      |
| `CardList`                  | A curated or generated list of cards. Can be type `list`, `package`, or `interaction`.                                                                                                                                                                            |
| `League`                    | A competitive league around a cube with seasons, matches, and standings.                                                                                                                                                                                          |
| `Tournament`                | A structured tournament event.                                                                                                                                                                                                                                    |
| `VideoComposition`          | A short-form video composition request.                                                                                                                                                                                                                           |
| `StrategyConfig`            | Admin-controlled flags for which strategy versions are active.                                                                                                                                                                                                    |
| `AppSetting`                | Generic key-value store for admin-controlled site settings.                                                                                                                                                                                                       |
| `AdUnit` / `AdPlacement`    | Shared advertising library and slot mappings. `AdUnit.creativeData` stores validated structured creatives such as shop/card showcases; TCGRec admin assigns one safe uploaded or structured image ad per registered slot.                                         |
| `StrategyTest`              | Saved test cases for A/B comparing strategy versions.                                                                                                                                                                                                             |
| `BugReport`                 | Bug reports submitted by users or visitors, attributed to the originating `MTGCUBEREC` or `TCGREC` site.                                                                                                                                                          |
| `FeatureRequest`            | Feature requests, including AI-assisted transcripts, attributed to the originating public site.                                                                                                                                                                   |
| `TcgContactSubmission`      | TCGRec contact messages, delivery outcome, triage status, and internal note.                                                                                                                                                                                      |
| `TcgReferralProgram`        | One stable, shareable TCGRec referral code per user.                                                                                                                                                                                                              |
| `TcgReferralVisit`          | First-party invite landings keyed by a one-way hash of an opaque browser token, with unique-visitor and repeat-visit counts.                                                                                                                                      |
| `TcgReferralConversion`     | A one-time attribution from a referral visit to a genuinely new shared account; referred-user identity is not exposed to the referrer.                                                                                                                            |
| `TcgMarketplaceAccount`     | One TCGRec marketplace profile per shared user: marketplace tools plus notification choices, saved addresses, accessibility preferences, verified recovery channels, badges, and account activity. Medusa remains authoritative for inventory, carts, and orders. |
| `UserPasskey`               | WebAuthn public-key credential, signature counter, transports, backup state, device label, and use timestamps owned by the shared user. Private key material never leaves the user's authenticator.                                                               |
| `TcgAdminAuditLog`          | Append-only record of material actions taken in the TCGRec admin console.                                                                                                                                                                                         |
| `AccountRiskSignal`         | Expiring HMAC-protected TCGRec sign-in linkage signals for IPs, networks, device cookies, and browser fingerprints, including device revocation time. Exact values are separately encrypted for authorized related-account review.                                |
| `NotificationTriggerPolicy` | Optional operator override for a code-registered cross-site notification trigger. Missing rows use registry defaults.                                                                                                                                             |
| `NotificationEvent`         | Durable recipient event with site, trigger, safe local link, content, and optional metadata.                                                                                                                                                                      |
| `NotificationDelivery`      | Per-channel outbox item with immediate/daily cadence, schedule, bounded attempts, and delivery outcome.                                                                                                                                                           |
| `UserSiteBan`               | Revocable or expiring user ban scoped to `MTGCUBEREC` or `TCGREC`, including issuer, reason, and revocation metadata.                                                                                                                                             |
| `UserFeatureBan`            | Revocable or expiring TCGRec restriction scoped to buying, selling, or article publishing, including issuer, reason, and revocation metadata.                                                                                                                     |
| `SiteModerationGrant`       | Revocable per-site moderation level with grant and revocation attribution.                                                                                                                                                                                        |

### Important Relationships

- `Cube` → `CubeCard[]` (cascade delete)
- `DraftSession` → `DraftPack[]` → `DraftPackCard[]` (cascade)
- `DraftPack` has a `version` counter for stale-pack detection
- `DraftTurnAction.actionId` is a client-generated idempotency key (`@unique`)
- `DraftPackCard` stores a snapshot of card data at draft creation — cube edits do not affect in-progress drafts
- `User` has soft moderation fields: `bannedAt`, `hiddenAt`, `commentsHiddenAt`, `abuseFlaggedAt`
- `User` has independent `UserSiteBan` and `SiteModerationGrant` relations for each supported moderation site, plus capability-specific `UserFeatureBan` records for TCGRec
- `Cube.forkedFromId` tracks fork lineage; `forkType` is `"clone"` or `"fork"`
- `AppSetting["tcgrec.site-config"]` holds the validated public TCGRec announcement and navigation contract. Navigation is stored as bounded menu → typed section → recursive item data, permits only internal destinations, and is normalized to reviewed defaults before rendering
- `AdPlacement["tcgrec_homepage_banner"]` is selected through TCGRec admin. Saving a selection transactionally replaces other mappings for that slot; no mapping uses the public site's built-in house creative
- `TcgAdminAuditLog` rows are created for material console mutations and are not editable through the admin application
- `NotificationTriggerPolicy` is keyed by site plus trigger key; deleting an override restores the `@repo/notifications` code default without deleting delivery history
- `NotificationEvent` belongs to the shared `User`; its `NotificationDelivery` rows cascade with the event and are grouped into daily email/SMS messages at dispatch time
- `AccountRiskSignal` belongs to `User` and cascades on account deletion; user/site/kind/hash uniqueness refreshes bounded observations without one row per sign-in. `protectedValue` encrypts the exact short-lived value with the server-only risk secret so authorized moderators can inspect IP and device history without plaintext-at-rest storage
- `TcgReferralProgram` belongs one-to-one with its referring `User`; visits and conversions cascade with the program. A referred user can be attributed once, and a visit can produce at most one conversion
- `TcgMarketplaceAccount` belongs one-to-one with `User`; its optional unique `sellerSlug` connects public seller buylist, bundle, and announcement data without copying Medusa inventory or order state

### Enumerations

`UserRole`: `USER`, `ADMIN`, `MODERATOR`  
`ModerationSite`: `MTGCUBEREC`, `TCGREC`  
`ModerationLevel`: `VIEWER`, `CONTENT_MODERATOR`, `USER_MODERATOR`, `SITE_ADMIN`  
`TcgFeature`: `BUY_MARKETPLACE`, `SELL_MARKETPLACE`, `PUBLISH_ARTICLES`  
`CubeFormat`: `VINTAGE`, `LEGACY`, `MODERN`, `PIONEER`, `STANDARD`, `PEASANT`, `PAUPER`, `CUSTOM`  
`PowerLevel`: `POWERED`, `UNPOWERED`, `BUDGET`, `CASUAL`  
`Visibility`: `PUBLIC`, `UNLISTED`, `PRIVATE`  
`DraftStatus`: `SETUP`, `READY`, `IN_PROGRESS`, `PAUSED`, `COMPLETED`, `CANCELLED`, `ERROR`  
`DraftMode`: `SYNCHRONOUS`, `ASYNCHRONOUS`  
`CubeStatus`: `WORK_IN_PROGRESS`, `TESTING`, `STABLE`, `RETIRED`

The TCGRec administration migration is
`mtg-main/prisma/migrations/20261020220000_add_tcg_admin/migration.sql`. Site
moderation grants and bans are added by
`mtg-main/prisma/migrations/20261021200000_add_site_moderation/migration.sql`.
Cross-site notification policy, event, and delivery outbox tables are added by
`mtg-main/prisma/migrations/20261023120000_add_notification_delivery/migration.sql`.
Feedback source-site attribution is added by
`mtg-main/prisma/migrations/20261026153000_add_feedback_source_site/migration.sql`.
AI-reviewed draft fields, durable GitHub issue linkage, and six idempotent `[TEST]`
feedback fixtures are added by
`mtg-main/prisma/migrations/20261027120000_add_feedback_delivery/migration.sql`.
The nullable draft and issue fields live on both `BugReport` and
`FeatureRequest`; no reporter contact details are copied into the public issue
payload.
Privacy-preserving account-risk signals are added by
`mtg-main/prisma/migrations/20261026190000_add_account_risk_signals/migration.sql`.
Capability-specific TCGRec bans and encrypted exact risk-signal values are added
by `mtg-main/prisma/migrations/20261027130000_add_tcg_feature_bans_and_protected_risk_values/migration.sql`.
The TCGRec member referral program tables are added by
`mtg-main/prisma/migrations/20261027143000_add_tcg_referrals/migration.sql`.
Account-owned TCGRec marketplace tools are added by
`mtg-main/prisma/migrations/20261028120000_add_tcg_marketplace_account/migration.sql`.
Passkeys, user account-control JSON fields, revocable devices, and push-channel
notification policy are added by
`mtg-main/prisma/migrations/20261028150000_add_tcg_account_controls/migration.sql`.

Seller operations are extended by Medusa migration
`Migration20261028150000`: inventory acquisition/inbound-shipping/adjustment
costs and locations, offer reference prices and repricing rules, seller vacation
state, shipping-label and return records, and free-shipping promotion rules.

### Database Commands (core-rec)

```bash
cd mtg-main
npm run db:migrate        # Create and apply a migration
npm run db:migrate:deploy # Apply migrations in production
npm run db:generate       # Regenerate Prisma client
npm run db:studio         # Open Prisma Studio
npm run db:seed           # Seed all data
npm run db:seed:tcgrec-marketplace-users # Seed only TCGRec marketplace test identities
```

Or from the monorepo root:

```bash
npm run db:generate   # Uses packages/mtg-db schema
npm run db:push       # Push MTG analysis schema
```

---

## MTG Analysis Database

**Schema:** `packages/mtg-db/prisma/schema.prisma`  
**Client package:** `@repo/mtg-db` — exports the Prisma client for the analysis DB.  
**Owned by:** `apps/mtg-api` and `workers/mtg-analysis-worker` exclusively.

### Major Entities

| Model                       | Purpose                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------ |
| `ComponentVersion`          | Version tracking for analysis pipeline components (parser, embedding, scoring, etc.) |
| `AnalysisRun`               | Audit trail for each ingestion/reprocessing run                                      |
| `Job`                       | Database-backed job queue for the analysis worker                                    |
| `MtgCard`                   | Canonical card data from Scryfall (oracle-level)                                     |
| `PairAnalysis`              | Computed analysis of a card pair — atomic dimensions stored here                     |
| `ReplacementEdge`           | Scored replacement relationship between two cards                                    |
| `CardTheme` / `CardKeyword` | Semantic attributes attached to cards                                                |

**Extensions required:** `pgvector` (vector similarity search), `pg_trgm` (trigram search), `unaccent`

### Access Conventions

- `@repo/mtg-db` exports a ready-to-use Prisma client pointed at `MTG_DATABASE_URL`.
- Only `apps/mtg-api` and `workers/mtg-analysis-worker` import `@repo/mtg-db`.
- Consumer applications (core-rec) must use the HTTP API — never direct DB access.

### Custom Indexes

The monorepo root `package.json` includes a `rebuild-edge-indexes` script that creates performance indexes on `replacement_edges` concurrently:

```
replacement_edges_sourceOracleId_replacementScore_idx
replacement_edges_sourceOracleId_sameColorScore_idx
replacement_edges_sourceOracleId_crossColorScore_idx
replacement_edges_classification_idx
```

Run this after bulk data loads if index creation was skipped.

---

## Redis

Used by `apps/core-rec` for:

- **OTP storage:** `otp:<email>` and `otp:<phone>` keys with 10-minute TTL
- **Rate limiting** (configured via `RATE_LIMIT_*` env vars)
- **Session caching** (if applicable)

Client: `apps/core-rec/lib/redis.ts`  
URL env var: `REDIS_URL`  
Docker: `redis:7-alpine` (port 6379)
