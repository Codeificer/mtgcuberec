# API

> Reference for both API surfaces in this monorepo. Update when routes, auth, or behavior changes.

---

## API Surfaces

|                       | core-rec tRPC API                            | mtg-api Hono HTTP API             |
| --------------------- | -------------------------------------------- | --------------------------------- |
| **Technology**        | tRPC 10 + Next.js App Router                 | Hono 4 + Node.js                  |
| **Port**              | 3001 (same as Next.js)                       | 4001                              |
| **Auth**              | NextAuth JWT session                         | API key (`Authorization: Bearer`) |
| **Entry point**       | `apps/core-rec/app/api/trpc/[trpc]/route.ts` | `apps/mtg-api/src/index.ts`       |
| **Router definition** | `apps/core-rec/server/root.ts`               | `apps/mtg-api/src/routes/`        |

## Shared product feedback

`@repo/feedback` owns the validated bug-report and feature-request contracts
plus the server-only client for the MTGCubeRec feedback authority. MTGCubeRec
accepts the canonical submissions at `POST /api/bug-report` and
`POST /api/feature-request/submit`. TCGRec browsers post only to the same-origin
`POST /api/feedback` route; that route requires a current TCGRec account,
rechecks the site ban, fixes `sourceSite` to `TCGREC`, and forwards the shared
session cookie server-to-server. Both request types enter the existing shared
database/admin triage queues.

---

## TCGRec marketplace APIs

Browsers use only TCGRec same-origin routes under `/api/marketplace`; Medusa is
never a browser authentication authority. Protected handlers read the shared
session, recheck bans, validate shared Zod contracts, require same-origin and
idempotency headers for mutations, and forward a short-lived signed assertion.

| TCGRec route group                                                                             | Behavior                                                                                                                                       |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `/store/marketplace/offers`, `/store/marketplace/sellers`, `/store/marketplace/sellers/{slug}` | Public normalized card/accessory offer, searchable seller-directory, and storefront reads                                                      |
| `/api/marketplace/seller`, `/inventory`, `/imports`, `/offers/*`                               | Seller onboarding, typed card/accessory stock, bounded card imports, and listing transitions                                                   |
| `/api/marketplace/coupons`, `/coupons/{id}`, `/coupons/quote`                                  | Seller coupon creation/state, shop or selected-listing targets, and authenticated cart-specific buyer quotes                                  |
| `/api/marketplace/cart/*`, `/checkout`                                                         | Marketplace fulfillment group, reservation, revalidation, and sandbox order creation                                                           |
| `/api/marketplace/orders/*`                                                                    | Buyer/seller order reads, seller-owned order-line detail for reporting, cancellation/refund review requests, and tracking/fulfillment commands |
| `/api/marketplace/reports`, `/images`                                                          | Moderation reports and authenticated, type/signature/size-validated object-storage uploads                                                     |

Medusa exposes matching signed internal routes under `/marketplace/internal`
and field-restricted public reads under `/store/marketplace`. Public responses
exclude account references, addresses, contact details, payout state, and
moderation internals. Admin resources live under
`/marketplace/internal/admin/{resource}` and remain capability-gated by
`apps/tcg-admin`. Lists use bounded `limit`/`offset` pagination and imports are
limited to 100 rows per request.

Coupon mutations use the shared contract for uppercase codes, integer money,
percentage basis points, optional activation windows, minimum eligible spend,
maximum discount, and redemption bounds. A quote never reserves a discount;
checkout recalculates it inside the inventory/order transaction and rejects a
changed, expired, exhausted, or inapplicable code.

Inventory mutations use an explicit `itemType`. `CARD` rows require an
authoritative Scryfall printing snapshot, finish, and language. `ACCESSORY` rows
require a seller-authored title and description plus one shared category:
`playmats`, `card-sleeves`, `deck-boxes`, `life-counters`, `storage-binders`,
`protective-pages`, or `dice`. Public offer and storefront reads accept optional
`itemType` and `category` filters; `q` searches card names, accessory titles, and
accessory descriptions.

The public MTGCubeRec `GET /api/cards/search` catalog boundary supports name,
color (including exact-color matching), supertype, type, subtype, rarity,
rules text, keyword, format legality, mana value, power, toughness, and USD
reference-price filters. Opt-in flags expose tokens, Art Series cards, and
numbered variants. Seller-oriented `scryfallId`, `set`, `collectorNumber`,
`finish`, and `includePrintings` parameters remain available. Normal discovery
searches return one representative row per card name; TCGRec seller inventory
searches set `includePrintings=true` so every matching printing remains
independently selectable. CMS commerce blocks use the exact `scryfallId` filter
to resolve a stable printing before querying live internal TCGRec offers.

`GET /api/cards/sets` is the read-only set-discovery boundary used by TCGRec's
Magic set directory and release hubs. It accepts bounded `q`, `sort=name|release`,
`release=all|released|upcoming`, `page`, and `pageSize` parameters and returns
paginated set code, name, release date, set type, digital flag, and printing-count
metadata. The endpoint does not infer preorder availability from a future date.

## Notification delivery

Applications publish only registered `@repo/notifications` events through their
server adapter. The adapter resolves an optional database policy, writes the
durable event and channel outbox rows, and creates immediate in-app notifications
in the same transaction. `POST /api/cron/notifications/deliver` requires
`x-cron-secret` matching `CRON_SECRET`; it claims due email/SMS rows, groups daily
rows by site and recipient, uses the existing SMTP or Twilio transport, suppresses
unverified or missing destinations, and stops retrying after three failed attempts.
This route is an internal scheduler boundary and is never browser-invoked.

## core-rec tRPC API

### Router Structure

Defined in `apps/core-rec/server/root.ts`. All routers live in `apps/core-rec/server/routers/`.

| Router key         | File                  | Primary purpose                                 |
| ------------------ | --------------------- | ----------------------------------------------- |
| `auth`             | `auth.ts`             | OTP send/verify endpoints                       |
| `cubes`            | `cubes.ts`            | Cube CRUD, cards, categories, collaborators     |
| `cubeLists`        | `cubes.ts`            | Cube-specific card boards/lists                 |
| `cards`            | `cards.ts`            | Card cache, search, replacement recommendations |
| `drafts`           | `drafts.ts`           | Draft session lifecycle, pack passing, turns    |
| `users`            | `users.ts`            | User profiles, follows, blocks                  |
| `community`        | `community.ts`        | Reviews, ratings, comments                      |
| `analytics`        | `analytics.ts`        | Cube analytics                                  |
| `admin`            | `admin.ts`            | Admin-only management endpoints                 |
| `lists`            | `lists.ts`            | CardList CRUD (packages, interactions)          |
| `notifications`    | `notifications.ts`    | In-app notifications                            |
| `leagues`          | `leagues.ts`          | League and season management                    |
| `tournaments`      | `tournaments.ts`      | Tournament management                           |
| `achievements`     | `achievements.ts`     | Gamification                                    |
| `wishlists`        | `wishlists.ts`        | User card wishlists                             |
| `changes`          | `changes.ts`          | Cube change tracking                            |
| `social`           | `social.ts`           | Social actions (follow, block, mute)            |
| `draftAnalytics`   | `draftanalytics.ts`   | Draft pick analytics                            |
| `archetypeHeatmap` | `archetypeheatmap.ts` | Archetype distribution                          |
| `cardPerformance`  | `cardperformance.ts`  | Per-card draft performance                      |
| `collection`       | `collection.ts`       | User card collection                            |
| `shopping`         | `shopping.ts`         | TCGPlayer buy lists                             |
| `referrals`        | `referrals.ts`        | Cube referral tracking                          |
| `audits`           | `audits.ts`           | Instant cube audit                              |
| `setImpact`        | `setImpact.ts`        | Set release impact reports                      |
| `snapshots`        | `snapshotsAndP1P1.ts` | Cube snapshots                                  |
| `p1p1`             | `snapshotsAndP1P1.ts` | P1P1 voting                                     |
| `themes`           | `themes.ts`           | Cube theme management                           |
| `cubeReports`      | `cubeReports.ts`      | Cube reports/moderation                         |
| `cubeGames`        | `cubeGames.ts`        | Community game log                              |
| `video`            | `video.ts`            | Video composition and render jobs               |

### Procedure Types

- `publicProcedure` — unauthenticated access
- `protectedProcedure` — requires valid JWT session + user exists in DB
- `adminProcedure` — requires `role === 'ADMIN'`

See `apps/core-rec/server/trpc.ts` for implementation.

### Client-side Usage

```typescript
// React Query hook (client components)
import { api } from "@/lib/trpc/react";
const { data } = api.cubes.getById.useQuery({ id });

// Server-side caller
import { api } from "@/lib/trpc/server";
const cube = await api.cubes.getById({ id });
```

---

## mtg-api Hono HTTP API

**Base URL:** `http://localhost:4001` (dev)  
**All routes require authentication** except `/health` and `/openapi.json`  
**Auth:** `Authorization: Bearer <MTG_API_KEY>`

### Route Groups (under `/v1/`)

| Prefix                        | File                          | Purpose                        |
| ----------------------------- | ----------------------------- | ------------------------------ |
| `GET /health`                 | `index.ts`                    | Health check (unauthenticated) |
| `/v1/cards`                   | `routes/cards.ts`             | Card data lookup               |
| `/v1/sets`                    | `routes/sets.ts`              | MTG set data                   |
| `/v1/replacements`            | `routes/replacements.ts`      | Card replacement queries       |
| `/v1/analyses`                | `routes/analyses.ts`          | Cube/deck analysis jobs        |
| `/v1/jobs`                    | `routes/jobs.ts`              | Job status and events          |
| `/v1/evaluations`             | `routes/evaluations.ts`       | Scoring evaluations            |
| `/v1/outputs`                 | `routes/output-versions.ts`   | Output version management      |
| `/v1/admin`                   | `routes/admin.ts`             | Admin operations               |
| `/v1/admin/ontology`          | `routes/ontology.ts`          | Ontology inspection            |
| `/v1/admin/keyword-synergies` | `routes/keyword-synergies.ts` | Keyword synergy management     |

Automatic evaluation cases with `caseType: "deck_replacement"` always hydrate
the submitted `context_cards` into deck runtime context. This lets the worker
select outgoing and incoming cards from the original deck even when the chosen
strategy or modifier does not otherwise declare a deck-context dependency.
Run requests may also supply `locked_card_oracle_ids`; those cards remain in the
deck context but cannot be selected as outgoing automatic changes (precon suites
use this to preserve commanders). Automatic replacement output schema v2 ranks
eligible swaps partly by projected deck-strength change and returns
`deckStrength` before/after details plus a `DECK_IMPROVED` or
`NO_MEASURABLE_IMPROVEMENT` marker. A plan is classified as a strict upgrade
only when the requested number of aligned swaps measurably raises deck strength.
`GET /v1/evaluations/suite-groups?compact=true` returns root group trees with
`direct_suite_ids` and aggregate `suite_ids`; the admin UI joins those IDs to
the suite list so large nested collections do not duplicate full suite setups.
Evaluation submission reuses an identical `PENDING` or `RUNNING` request even
when `force_recompute` is set, preventing repeated suite actions from creating
duplicate active jobs. The analysis worker reserves capacity for evaluation
preparation and execution so bulk card-analysis jobs cannot starve test runs;
interactive evaluation runs are selected newest-first within that reserved
capacity, while hard per-type limits keep full-deck scoring from flooding the
worker.
`GET /v1/evaluations/suites/:suiteId/runs` returns the suite's complete run
history newest-first, including status, progress, errors, result counts, and
created/started/completed timestamps. Runs are retained when a suite is rerun.
The admin starts group reruns from the group's recursively collected direct
suites and descendant groups, deduplicating suite IDs before submission. It
submits those run requests in bounded batches of four, preventing large groups
from creating an unbounded burst of API and database work; accepted runs then
remain subject to the worker's evaluation concurrency cap.

### Primary Replacement Endpoint

```
GET /v1/replacements/:oracleId
  Query params: sameColorOnly, budgetCeiling, themeTags[]
  Returns: ReplacementEdge[] sorted by replacementScore
```

### Integration from core-rec

core-rec accesses mtg-api exclusively through:

1. `@repo/mtg-api-client` package — `packages/mtg-api-client/src/index.ts`
2. `lib/mtg-analysis-client.ts` — instantiates the client, handles null if unconfigured
