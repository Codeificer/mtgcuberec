# TCGRec — Multi-TCG Portal & 15-Page Implementation Specification

**Document type:** Implementation-ready engineering specification for an AI coding agent  
**Target:** Existing Next.js application and existing MTG-focused codebase  
**Primary constraint:** Preserve all existing MTG functionality, data, routes, APIs, jobs, and public contracts while adding a scalable multi-game portal.  
**Implementation style:** Incremental, test-first, reuse-first, feature-flagged, observable, reversible.  
**Status:** Proposed requirements; inspect the repository before selecting specific libraries, paths, or migration tools.

---

## 0. Instructions to the AI coding agent (READ FIRST)

You are modifying an **existing production-oriented Next.js project**, not building a greenfield app. It already contains MTG card functionality, recommendation logic, components, database models, API endpoints, workers, and potentially cube/deck functionality. **Do not assume any specific implementation exists until you inspect it.**

### Non-negotiable rules

1. **Do not break existing behavior.** Existing MTG routes, card IDs, queries, APIs, jobs, recommendation scores, cube/deck workflows, user data, and integrations must continue working unless the owner explicitly approves a breaking change.
2. **Do not replace existing code merely to match this specification.** Prefer adapters, extensions, composition, compatibility layers, and small migrations over rewrites.
3. **Establish a regression baseline before implementation.** Add characterization tests around untested behavior before refactoring. Run the full available test suite and record existing failures separately.
4. **Reuse existing project conventions.** Discover the routing model (App Router/Pages Router), ORM, database, auth, UI framework, state management, queues, test runner, deployment setup, and package manager. Adapt this spec to those choices.
5. **Never silently modify the meaning of existing MTG data.** Preserve card identity, printing identity, recommendation semantics, prices, collection ownership, format legality, and cube/deck associations.
6. **Game-specific logic belongs in isolated plugins/adapters**, not `if (game === 'mtg')` scattered through generic UI, API, or business services.
7. **Every game-facing operation is game-scoped**, including cache keys, URLs, searches, recommendations, collections, decks, and prices. Cross-game results are only allowed when explicitly requested.
8. **Make adding a game a configuration-and-adapter task**, not a rewrite of pages, database tables, or the recommendation engine.
9. **Never delete, truncate, or overwrite existing data to migrate it.** Use additive migrations, idempotent backfills, verification, and staged constraints.
10. **Keep new capabilities disabled by default in production** until tests and rollout checks pass. Feature flags should permit per-game and per-feature enablement.
11. **No fabricated production data.** Mock content is acceptable in Storybook/tests/dev-only previews; production must use real sources or explicit empty/loading states.
12. **No fake functionality.** Every CTA must navigate to a valid route, invoke a real implemented action, or be explicitly disabled with an explanation.
13. **Do not expose internal analysis, proprietary scoring weights, credentials, or admin functions** through public pages or APIs.
14. **Treat provided mockup imagery as visual direction, not pixel-perfect product truth.** Prioritize legibility, responsiveness, accessibility, and real data over invented copy/artwork.
15. **Work in small vertical slices.** Each slice must include implementation, tests, accessibility, responsive behavior, telemetry, and documentation before moving on.

### Required first response from the coding agent

Before changing implementation files, produce:

- Repository inventory: framework, routes, major components, services, DB models, API contracts, workers, integrations, auth, existing tests.
- Existing MTG behavior inventory and compatibility risks.
- Gap analysis mapping existing functionality to the 15 proposed pages.
- Proposed architecture that explicitly identifies **what will be reused unchanged**, **what will be wrapped**, **what needs extension**, and **what is genuinely new**.
- Migration plan with rollback/feature-flag strategy.
- Test baseline results, including existing failures.
- Ordered implementation plan with file-level touchpoints and milestones.

If the environment permits, execute the plan in small commits/patches after this inventory. If a critical business rule or destructive migration is ambiguous, stop and ask rather than guess.

---

## 1. Product vision and success criteria

TCGRec is a **multi-trading-card-game portal** connecting card discovery, recommendations, deck optimization, game-specific tools, ownership, and eventual purchasing. Launch with MTG, then add Pokémon, One Piece, Lorcana, Dragon Ball Super, Star Wars Unlimited, and other games through a repeatable integration process.

### Core user journeys

1. **Find a better card:** choose game → search → card details → upgrades/replacements → compare → add to deck/cube/wishlist/shopping list → external purchase.
2. **Improve a deck:** open/import deck → validate format → analyze → view proposed cuts/adds with explanations → preview changes → apply selected changes → save version.
3. **Improve an MTG cube:** open/import cube → analyze balance/archetypes/synergies → simulate replacements → preview effects → apply changes → preserve revision history.
4. **Discover cards:** choose game/interests → browse feed → inspect why recommended → save/compare/buy.
5. **Buy efficiently:** aggregate missing cards → deduplicate quantities/printings → compare available sellers → follow verified affiliate links; later support first-party checkout behind a separate commerce module.
6. **Expand to a new game:** register metadata → add card ingestion/mapping → add rules/capabilities → enable routes/search → optional recommendations/decks/commerce → verify with shared conformance tests.

### Success criteria

- Existing MTG regression suite stays green; any pre-existing failures are documented and unchanged.
- No loss or unintended alteration of existing MTG records, user data, card references, or rankings.
- All 15 page templates work with responsive layouts, accessible controls, real data or truthful empty states.
- Game addition requires no copying entire pages and no modifications to core domain tables beyond normal data/configuration additions.
- A new game with only card search can launch without implementing decks, cubes, recommendations, or purchasing.
- All public game-specific routes reject unsupported games gracefully; cross-game data never leaks.
- Page performance, error rates, and queue workloads remain within documented baselines.

---

## 2. Visual system and design language

The design references are 15 high-fidelity dark-mode TCGRec page mockups. Translate them into a **single reusable design system**, not 15 disconnected implementations.

### Brand direction

- Name: **TCGREC** (display as `TCGREC` or `TCGRec` consistently based on current brand assets).
- Distinctive abstract card/compass/star mark; avoid visual similarity to the TCGplayer brand.
- Palette (suggested tokens; use existing tokens when present):
  - `--surface-base: #08131d` deep navy
  - `--surface-raised: #101f2c`
  - `--surface-card: #142635`
  - `--surface-light: #f6f8fa` for intentional light sections
  - `--accent-primary: #63e5c1` mint/teal
  - `--accent-hover: #3ec8a7`
  - `--text-primary: #f6fafc`
  - `--text-secondary: #a8bac6`
  - `--border-subtle: #294051`
  - semantic success/warning/error tokens distinct from brand accent.
- Use CSS variables/design tokens, not repeated magic hex values.
- Game identities: game-specific artwork/accent/logo/header treatment while shared layout, typography, spacing, buttons, forms, and navigation remain consistent.
- Typography: clear modern sans-serif; strong headings, readable data labels, tabular numerals for prices/stats.
- Density: editorial hero sections; dense but readable search, comparison, optimization, and admin screens.
- Consistent skeletons, empty states, error states, toast patterns, badges, dialogs, tooltips, cards, tables, tabs, and filters.

### Responsive behavior

- Desktop: persistent navigation, optional sidebars, multi-column cards, data grids.
- Tablet: collapsible filters, fewer columns, horizontally scrollable comparison where needed.
- Mobile: compact header, game switcher, drawer navigation, stacked analysis, bottom sheet for filters, sticky primary actions when appropriate.
- Minimum target: 320px wide without unintended horizontal page overflow; individual comparison tables may scroll inside labeled containers.
- Respect `prefers-reduced-motion`, keyboard navigation, visible focus, semantic headings, and sufficient contrast (WCAG 2.2 AA target).

### Shared components (reuse existing equivalents)

`GlobalHeader`, `GameSwitcher`, `GameHeader`, `GlobalSearch`, `GameSearch`, `Breadcrumbs`, `PageHero`, `CardTile`, `CardArtwork`, `PriceBadge`, `GameBadge`, `RecommendationTile`, `RecommendationReason`, `ScoreIndicator`, `StatCard`, `FilterPanel`, `FilterChip`, `DataTable`, `SortMenu`, `EmptyState`, `ErrorState`, `LoadingSkeleton`, `DeckList`, `DeckManaCurve`, `ColorDistribution`, `ChangePreview`, `ConfirmDialog`, `SaveAction`, `Pagination`, `Footer`, `AuthGate`, `FeatureGate`.

Do not duplicate card presentation or recommendation logic per page. Use composition and variants.

### Images and intellectual property

Use permitted official/provider card images subject to their usage terms, attribution requirements, caching policies, and API restrictions. Use licensed or original artwork for decorative banners; **do not reproduce copyrighted franchise character illustrations from the conceptual mockups** unless authorized. Handle missing artwork gracefully. Avoid exposing high-resolution images when provider terms prohibit it.

---

## 3. Information architecture and URL strategy

### Canonical routes

```text
/
/games
/games/[game]
/games/[game]/cards
/games/[game]/cards/[cardIdOrSlug]
/games/[game]/recommendations
/games/[game]/compare
/games/[game]/decks
/games/[game]/decks/new
/games/[game]/decks/[deckId]
/games/[game]/decks/[deckId]/edit
/games/[game]/decks/[deckId]/optimize
/games/[game]/cubes                     # only if game supports cubes
/games/[game]/cubes/[cubeId]
/games/[game]/cubes/[cubeId]/optimize
/games/[game]/discover
/collection
/collection/[game]
/shopping-list
/dashboard
/admin
```

Additional routes for sets, formats, articles, profile, and future marketplace may be added when supported. **Inspect existing URLs before implementing these**. Preserve legacy MTG routes using existing handlers, compatibility rewrites, or permanent redirects only when they preserve query params, SEO, auth, and API behavior. Do not redirect state-changing API routes.

### Navigation

- Global: logo, Games, Discover, Cards, Decks, Recommendations, Shop, search, account.
- Game navigation: Overview, Cards, Recommendations, Decks, optional Cubes, Sets, optional Meta, Shop.
- Navigation entries are **capability-driven**. Hide or disable unsupported features; never link to a broken route.
- Store selected game in URL first; preferences may remember last-used game but must not override explicit deep links.
- Use canonical tags, metadata, sitemaps, and redirects deliberately; avoid duplicate SEO content between legacy MTG and new game-scoped URLs.

---

## 4. Multi-game domain architecture

### 4.1 Core principle

Separate **game-agnostic platform concepts** from **game-specific rules**. Shared concepts include games, card identities, printings, sets, images, prices, search, users, collections, decks, recommendations, and purchasing. Game-specific concepts include resource systems, deck legality, card zones, abilities, effect vocabularies, scoring dimensions, color/faction/energy, rarity conventions, and supported formats.

### 4.2 Game registry

Implement a typed registry with persistent game metadata and code-level adapters. The registry is the authoritative source for valid game IDs and supported capabilities.

Illustrative TypeScript interfaces (adapt to current code conventions):

```ts
type GameId = string & { readonly __brand: "GameId" };

type GameCapability =
  | "card-search"
  | "card-details"
  | "recommendations"
  | "deck-builder"
  | "deck-optimizer"
  | "cube-management"
  | "cube-optimizer"
  | "discovery"
  | "collections"
  | "pricing"
  | "external-buy"
  | "native-checkout"
  | "formats"
  | "sets"
  | "metagame";

interface GameDefinition {
  id: GameId;
  slug: string;
  displayName: string;
  status: "internal" | "beta" | "public" | "disabled";
  capabilities: ReadonlySet<GameCapability>;
  branding: { accentToken: string; logoAsset?: string; heroAsset?: string };
  cardSchemaVersion: number;
  rulesVersion: string;
}

interface GamePlugin {
  definition: GameDefinition;
  cardProvider: CardProvider;
  searchAdapter: CardSearchAdapter;
  rules?: DeckRulesAdapter;
  recommendationAdapter?: RecommendationAdapter;
  formatProvider?: FormatProvider;
  priceProvider?: PriceProvider;
  collectionAdapter?: CollectionAdapter;
}
```

- Prefer existing dependency injection/provider patterns if available.
- Validate plugin configuration at startup and fail clearly in dev/test for invalid registrations.
- Permit partial capability rollout (e.g. a game with search and collections but no optimizer).
- Expose a read-only capabilities endpoint for navigation/UI composition.
- Keep provider credentials and ingestion implementation server-side.

### 4.3 Canonical card identity

A single logical card may have multiple printings, variants, languages, finishes, products, and seller SKUs. Do not conflate them.

Suggested conceptual entities:

| Entity               | Purpose                                  | Key constraints                                 |
| -------------------- | ---------------------------------------- | ----------------------------------------------- |
| `Game`               | Registry metadata                        | stable unique `gameId`/slug                     |
| `Card`               | Logical game card                        | `(gameId, canonicalCardKey)` unique             |
| `CardPrinting`       | Specific printing/variant                | `(gameId, provider, externalPrintingId)` unique |
| `CardFace`           | Multi-faced/split card representation    | associated with logical card/printing           |
| `Set`                | Release/set metadata                     | game-scoped code/ID                             |
| `CardAttribute`      | Typed normalized facets                  | game-scoped schema/version                      |
| `CardEffect`         | Normalized semantic effect tags          | game + ontology version                         |
| `Format`             | Game-specific format                     | game-scoped identity                            |
| `FormatLegality`     | Card legality by format                  | game + card + format + effective date           |
| `PriceQuote`         | Seller/printing/condition/currency quote | timestamp + provenance                          |
| `Deck` / `DeckEntry` | Deck and its card quantities/zones       | game-scoped, owner-scoped                       |
| `Cube` / `CubeEntry` | Cube and its cards                       | MTG capability initially                        |
| `CollectionEntry`    | Owned card/printing quantities           | owner + game + printing                         |
| `RecommendationRun`  | Input context, model version, outputs    | game + provenance + version                     |
| `ShoppingListItem`   | Desired quantity/printing constraints    | user + game + item                              |

**Existing MTG identifiers must remain valid.** Add `gameId` via nullable/additive schema first, backfill MTG rows in batches, validate, then consider constraints. If existing primary keys are MTG-specific, preserve them and add stable cross-game identifiers rather than replacing them.

### 4.4 Game-specific attributes

Use a **hybrid model**:

- Stable indexed columns for universally needed fields (IDs, name, game, set, images, release date).
- Typed game-specific facets for queryable mechanics (e.g. MTG color identity/mana value, Pokémon type/HP, One Piece color/cost/power).
- Validated structured JSON for sparse source-specific metadata.
- Search index fields generated by adapters; never force all games into MTG's `manaCost`, `colors`, or `oracleText` schema.

Do not use a giant nullable table with hundreds of game-specific columns. Avoid untyped arbitrary JSON as the only search representation.

### 4.5 Game-specific deck rules

Define adapter functions for validation and analysis, for example:

```ts
interface DeckRulesAdapter {
  validateDeck(
    deck: NormalizedDeck,
    formatId?: string,
  ): Promise<ValidationResult>;
  availableZones(): readonly DeckZoneDefinition[];
  allowedCardCounts(formatId?: string): CardCountRules;
  getDeckMetrics(deck: NormalizedDeck): Promise<DeckMetric[]>;
}
```

- MTG: commander identity, sideboard, companion, cube vs constructed, singleton/format restrictions as applicable.
- Pokémon: appropriate deck size, energy and evolution considerations.
- One Piece: leader/deck/don rules and color restrictions.
- Do not assume all games use mana curves, commanders, sideboards, or cubes.
- UI charts and optimizer modules must declare supported metrics per game.

### 4.6 Recommendation engine extensibility

Preserve the existing MTG recommendation pipeline and outputs. Wrap it behind an adapter initially rather than rewriting its algorithms.

A recommendation request should support:

- `gameId`, source card(s), deck/cube/collection context, format, requested objective.
- Hard constraints: legality, game, excluded cards, target color/faction/type, price, availability.
- Soft preferences: budget, power delta, synergy, redundancy, archetype support, novelty.
- Optional runtime context features: e.g. double-strike density in an MTG cube; do not persist a single global score for all contexts.
- Composable change vectors: adding rarity weighting must not erase price or other existing vectors.
- Model/ontology versions and explanation metadata.
- Deterministic test fixtures and reproducible evaluation runs.

Illustrative contract:

```ts
interface RecommendationRequest {
  gameId: string;
  sourceCardIds: string[];
  objective: "upgrade" | "replacement" | "budget" | "synergy" | "discovery";
  context?: {
    deckId?: string;
    cubeId?: string;
    collectionId?: string;
    formatId?: string;
  };
  constraints?: Record<string, unknown>; // validated by game adapter
  preferences?: Record<string, unknown>; // validated by game adapter
  limit?: number;
}

interface RecommendationResult {
  cardId: string;
  score: number;
  scoreVersion: string;
  reasons: Array<{ code: string; label: string; evidence?: unknown }>;
  tradeoffs?: string[];
  price?: Money | null;
}
```

- Keep model versions side by side; allow sampled/subset runs and diffing outputs before promotion.
- Ontology additions should be incrementally processed where possible, not require full reprocessing of unrelated card features.
- Do not assert AI-generated explanations as facts without traceable evidence.
- Do not silently mix score scales across games; normalize only for explicitly cross-game displays.

### 4.7 Data ingestion and providers

- Implement per-game ingestion adapters: fetch → validate → normalize → upsert → index → emit domain events.
- Track source ID, license, source timestamp, fetch time, schema version, ingestion status, and checksum.
- Idempotent updates; deduplicate printings; respect API quotas, backoff, pagination, and rate limits.
- Quarantine malformed records; report failures without stopping unrelated games.
- Separate raw provider payloads from normalized canonical models when feasible.
- Support backfills, incremental updates, reindexing, and selective per-game rebuilds.
- Reuse existing MTG/Scryfall synchronization; do not run two competing MTG ingestion pipelines.
- Background jobs must carry `gameId` and use game-scoped concurrency/monitoring.

### 4.8 Security and tenancy boundaries

- Authorize user ownership for decks, cubes, collections, shopping lists, and private recommendations.
- Validate that referenced cards belong to the requested game.
- Enforce game scope in repository queries and cache keys; add negative tests for cross-game access.
- Admin APIs require server-side role checks; hiding links is insufficient.
- Sanitize rich card text, search input, import files, and external URLs.
- Use allowlisted external seller URLs; protect against open redirects and SSRF.
- Protect import/export and bulk operations with size limits and abuse controls.

---

## 5. Detailed page specifications (15 templates)

**General acceptance criteria for every page:** appropriate loading/empty/error states; keyboard support; accessible labels; mobile layout; game scoping; analytics events; permission checks; tests; no hardcoded production mock data; SEO metadata where public.

### 5.1 Global Homepage — `/`

**Goal:** Explain TCGRec, direct visitors into a game, and surface useful discovery.

**Visual structure:** dark cinematic hero with prominent headline and global search; horizontal game selector cards; feature row for search/recommendations/optimizer/discovery/buying; featured cards/content; bottom CTA and full footer.

**Sections:**

1. Global header with game switcher and account controls.
2. Hero: “Discover Better Cards. Build Better Decks.” with search and action shortcuts.
3. Game tiles: supported games, distinct artwork/accent, capability badges.
4. Tools overview: advanced search, recommendations, deck optimizer, discovery, buying.
5. Featured content with game tabs and real editorial/algorithmic data.
6. Sign-in/personalization CTA for returning users.

**Interactions:** global search requires explicit game selection or cross-game result grouping; selecting game routes to its homepage; feature buttons route to available capabilities.

**Data:** public games, feature availability, featured content, optional trending data. Use graceful fallback when a game has no content.

**Tests:** only public games visible; disabled games not linked; search handles mixed-game results; feature CTA routing; responsive hero.

### 5.2 Game Homepage — `/games/[game]`

**Goal:** Present a game-specific portal using shared layout.

**Visual:** game-branded hero, game logo/accent, tool shortcuts, trending cards, featured decks, game-specific content, new sets.

**Sections:** hero + game search; cards/recommendations/decks/optional cube shortcuts; trending cards; popular decks; set releases; guides; game-specific notices.

**Interactions:** search is scoped to selected game; capability-driven navigation; user can switch games without carrying incompatible filter state.

**Data:** registry, trending cards, releases, featured decks; optional content blocks.

**Tests:** MTG and a fixture game render from same template; unsupported cube nav absent; invalid game slug produces proper not-found; correct SEO canonical.

### 5.3 Card Search — `/games/[game]/cards`

**Goal:** Fast, expressive card discovery.

**Visual:** title and prominent search, filter sidebar/drawer, result count, sorting, responsive card grid/list.

**Filters:** universal (name, set, rarity if available, release, price, text); game-specific facets from schema (MTG color/mana value/type/legality; other games expose own facets). Persist filter state in URL.

**Interactions:** debounce input; clear/reset; sort; page/infinite scroll per existing conventions; select printing; save search if supported; switch grid/list; query syntax help where applicable.

**Data/API:** server-side indexed search, facet counts, total result count, cursor or stable pagination, permitted image URLs.

**Tests:** query parsing, URL roundtrip, game isolation, invalid filters, empty results, large result performance, keyboard filter controls.

### 5.4 Card Details — `/games/[game]/cards/[cardIdOrSlug]`

**Goal:** Central card hub for understanding, comparing, saving, and buying.

**Visual:** large card artwork left, name/attributes/pricing/actions right; tabs below for overview, recommendations, similar cards, synergies, price history, decks/usage as supported.

**Sections:** canonical card identity; printing/variant selector; game-specific stats and text; set/legality; recommendations preview; provenance of prices; buy CTA; save/collection/deck actions.

**Interactions:** switch printings without losing logical card context; compare; request recommendations; add to deck/collection/shopping list; outbound seller link with disclosure.

**Tests:** logical card vs printing identity; multiple faces; unavailable price; unsupported tabs; legacy MTG card deep links; safe external links.

### 5.5 Card Recommendations — `/games/[game]/recommendations`

**Goal:** Make the recommendation engine understandable and actionable.

**Visual:** source card picker, objective selector, context selector (deck/cube), constraint chips, recommendation cards with score, reason, tradeoff, price, and actions.

**Sections:** input card/context; objectives (upgrade, replacement, budget, synergy); advanced filters; ranked results; “why this recommendation” explanation; compare/save/buy actions.

**Interactions:** submit/recalculate; change budget/color/format; preserve independent vectors; save query; inspect recommendation model/version when appropriate.

**Tests:** same MTG inputs produce baseline-equivalent results under compatibility mode; constraints enforced; explanations available; model errors do not break page; game isolation.

### 5.6 Card Comparison — `/games/[game]/compare`

**Goal:** Evaluate 2–5 cards side by side.

**Visual:** card columns across top; normalized comparison rows for price, stats, abilities, legality, strengths, weaknesses; highlight differences.

**Interactions:** add/remove/reorder cards; swap printings; copy shareable URL; choose comparison context; save to shopping list.

**Rules:** only compare cards from same game unless a future explicitly supported cross-game comparison mode exists; rows are generated by game comparison adapter, not MTG hardcoding.

**Tests:** invalid/missing IDs; URL sharing; price missing; long ability text; mobile horizontal scrolling; accessibility of difference indicators.

### 5.7 Deck Builder — `/games/[game]/decks/[deckId]/edit` (and create flow)

**Goal:** Build and edit valid game-specific decks.

**Visual:** searchable card library, deck list grouped by zone/type, preview pane, game-specific metrics and save/import/export controls.

**Interactions:** add/remove quantities, move between supported zones, drag/reorder where useful, undo/redo if supported, autosave with conflict handling, import/export, format validation, deck privacy.

**Rules:** adapter provides deck size, zones, legality, duplicates, faction/color restrictions, and metrics; never assume MTG mana/sideboard universally.

**Tests:** CRUD permissions; invalid card/game; format rules; optimistic update rollback; import/export roundtrip; existing MTG deck compatibility.

### 5.8 Deck Optimizer — `/games/[game]/decks/[deckId]/optimize`

**Goal:** Explain weaknesses and propose safe, selective improvements.

**Visual:** deck summary and health score (if calibrated), issue severity list, recommendation tabs, metrics charts, before/after preview, apply changes CTA.

**Sections:** goals; constraints (budget, owned-only, format, playstyle); detected issues; candidate cuts/adds; expected metrics; explanation and confidence; revision diff.

**Interactions:** select/deselect proposed changes; recompute; preview legality; apply transactionally; revert via deck history; never mutate deck just by running analysis.

**Tests:** recommendations respect legality/budget; no mutation until confirmed; version conflict handling; undo; empty/unsupported optimizer states.

### 5.9 Cube Dashboard — `/games/mtg/cubes` and `/games/mtg/cubes/[cubeId]`

**Goal:** Manage and understand MTG cubes.

**Visual:** My Cubes cards, create/import buttons, activity, community cubes; selected cube shows summary metrics, balance charts, archetypes, recent changes, quick optimizer CTA.

**Sections:** cube list; owner permissions; card count; color balance; power profile; archetype coverage; recent activity; public/private status.

**Interactions:** create/import/clone; open/edit/analyze; export; compare; optional community sharing.

**Tests:** preserve existing MTG cube URLs/data; cube ownership; import; no cube feature for games lacking capability; large cube performance.

### 5.10 Cube Optimizer — `/games/mtg/cubes/[cubeId]/optimize`

**Goal:** Improve cube power, balance, synergy, and archetype support.

**Visual:** cube health score, color balance graph, power/curve indicators, ranked replacement recommendations, context controls, before/after impact.

**Sections:** optimization objective; cube-wide metrics; issues; proposed cuts/adds; color-swap controls; synergy/archetype changes; budget and rarity constraints; explanation; change history.

**Special requirements:** runtime context weighting (e.g. double strike prevalence); additive change vectors; forced color shifts; deterministic versioned outputs; subset testing; effect ontology version support.

**Interactions:** preview each swap, simulate aggregate effects, apply selected swaps atomically, retain revisions and rollback.

**Tests:** cube context changes ranking when intended; adding rarity vector does not alter price vector behavior unexpectedly; forced color restrictions; non-destructive preview; reproducible results.

### 5.11 Card Discovery Feed — `/games/[game]/discover` (global `/discover` optional)

**Goal:** Encourage repeat visits with relevant card discovery.

**Visual:** feed title, tabs/chips (For You, Trending, Hidden Gems, New Cards, Budget, Underplayed), grid of illustrated card posts with rationale and actions.

**Interactions:** filter game/topic/format; save/dismiss; explain “why shown”; open card details; add to deck/wishlist; pagination/infinite feed with dedupe.

**Rules:** personalized recommendations only with suitable user context; provide useful non-personalized feed for anonymous users; respect privacy preferences.

**Tests:** stable pagination, no duplicates, game scope, empty preference fallback, no accidental exposure of private decks/collections.

### 5.12 Collection Manager — `/collection` and `/collection/[game]`

**Goal:** Track owned cards and support ownership-aware recommendations.

**Visual:** summary cards (unique cards, copies, estimated value, decks supported), game selector, search/filter sidebar, inventory table with artwork, printing, quantity, value.

**Interactions:** add/edit/remove holdings, import/export, select printing/condition, bulk edit, inspect price provenance, find missing deck cards.

**Rules:** separate logical cards from specific printings; quantity is nonnegative; support multiple currencies and stale/missing prices; do not infer ownership from deck inclusion.

**Tests:** ownership isolation, duplicate printing aggregation, import validation, quantity constraints, price calculation with missing values, existing MTG collection migration.

### 5.13 Shopping List — `/shopping-list`

**Goal:** Turn recommendations into an actionable purchase plan.

**Visual:** item table with art/name/quantity/unit price/total, game grouping, seller comparison, budget summary, optimize prices CTA, buy externally CTA.

**Interactions:** add from cards/recommendations/decks/cubes, edit quantities, select printing/condition, deduplicate, remove, compare offers, open seller checkout links.

**Phase 1:** outbound verified seller links only; clear affiliate disclosure; avoid implying payment happens on TCGRec.

**Phase 2 (separate approval):** native cart/checkout/orders/sellers, payment provider, tax/shipping/refunds, fraud controls, inventory reservation, reconciliation.

**Tests:** quantity/price calculations, mixed currencies, seller link allowlist, out-of-stock handling, price expiration, game grouping, affiliate attribution without sensitive data leakage.

### 5.14 User Dashboard — `/dashboard`

**Goal:** Personalized cross-game command center.

**Visual:** greeting, user avatar, quick stats, recent activity, favorite games, recommended next actions, saved decks/cubes, wishlist alerts.

**Sections:** recent decks/cubes; pending optimizations; recommendations; collection snapshot; shopping list; content tailored to favorite games.

**Interactions:** switch active game, resume work, dismiss suggestions, manage favorites, open account settings.

**Tests:** authentication, private data scope, empty new-user state, mixed-game widgets, no leakage between users, graceful degradation of unavailable recommendations.

### 5.15 Admin Dashboard — `/admin`

**Goal:** Operate game integrations, pipelines, and recommendation quality safely.

**Visual:** dark admin sidebar, system KPI cards, queue/job status table, card ingestion progress, error alerts, model health charts, game integration status.

**Sections:** ingestion and sync; job queues; per-game record counts; model versions; ranking/ontology quality; data-source health; feature flags; audit events; publishing/video jobs when present.

**Interactions:** inspect/retry safe jobs; pause/resume scoped processing if supported; view diff of model versions; run sample evaluations; enable game capabilities through gated workflow.

**Security:** server-side admin authorization, audit log for mutations, confirmation for destructive/replay operations, rate limits, secrets never rendered.

**Tests:** role-based access, job retry idempotency, game-scoped actions, model promotion guardrails, audit records, unauthorized API access.

---

## 6. APIs, server boundaries, and data contracts

Before adding endpoints, inventory existing server actions/API routes/GraphQL contracts and reuse them where appropriate. Do not introduce a parallel API style without a clear need.

Illustrative endpoints (not mandatory if existing conventions differ):

```text
GET    /api/games
GET    /api/games/:game/capabilities
GET    /api/games/:game/cards?q=&filters=&sort=&cursor=
GET    /api/games/:game/cards/:cardId
POST   /api/games/:game/recommendations
POST   /api/games/:game/compare
GET    /api/games/:game/decks
POST   /api/games/:game/decks
PATCH  /api/games/:game/decks/:deckId
POST   /api/games/:game/decks/:deckId/optimize
POST   /api/games/:game/decks/:deckId/apply-changes
GET    /api/games/:game/cubes/:cubeId
POST   /api/games/:game/cubes/:cubeId/optimize
GET    /api/games/:game/discover
GET    /api/me/collection?game=
PATCH  /api/me/collection/:entryId
GET    /api/me/shopping-list
PATCH  /api/me/shopping-list/:itemId
GET    /api/me/dashboard
GET    /api/admin/health
```

Contract requirements:

- Validate inputs and outputs at runtime (use current validation library).
- Standard error shape with machine-readable code, safe message, and correlation ID.
- Cursor pagination for large catalogs where appropriate; deterministic sorting.
- Consistent `gameId`, canonical card ID, printing ID, and money representation.
- Currency as ISO code + integer minor units or precise decimal; **never floating-point money calculations**.
- Server-only authorization; per-user rate limits for expensive optimization.
- Versioned contracts or additive evolution; existing MTG API response fields remain compatible.
- Idempotency keys for applying changes, imports, retries, and purchase-related operations.
- Cache by game, query, format, model version, user scope, and source update time as appropriate.
- Invalidate caches on ingestion and content updates; avoid stale recommendation contexts.

---

## 7. Data migration and backward compatibility

### Phase A: discovery and safety

1. Export schema, inspect constraints, count MTG rows, inventory foreign keys and indexes.
2. Capture representative existing records and API snapshots in secure fixtures (redact user information).
3. Record existing MTG search results, card detail payloads, deck/cube behavior, recommendation rankings, and job outputs for golden tests.
4. Verify backup and restore procedure in a non-production environment.

### Phase B: additive schema

1. Introduce `Game` registry data and stable MTG ID.
2. Add nullable game scope columns/relations where needed, without changing existing keys.
3. Backfill MTG associations in bounded, idempotent batches with progress checkpoints.
4. Add indexes concurrently/using safe migration practice supported by DB.
5. Implement compatibility readers that default legacy MTG data to MTG only where explicitly safe.
6. Dual-read/dual-write only when necessary and instrument discrepancies.

### Phase C: verification

- Compare pre/post counts and checksums for MTG tables.
- Verify every existing MTG card/deck/cube reference resolves.
- Compare representative search queries and recommendation rankings against golden outputs.
- Run import/export roundtrips.
- Verify background workers and queues still process legacy MTG jobs.
- Confirm no new cross-game joins produce duplicate results.

### Phase D: gradual enforcement

- Only after successful backfill and verification, add non-null constraints and game-scoped uniqueness where safe.
- Retire compatibility adapters only after a documented deprecation window and explicit approval.
- Keep a rollback plan for application deployment; if migrations are not reversible, document forward-fix procedure and tested restore path.

**Never perform destructive schema cleanup as part of the initial multi-game rollout.**

---

## 8. Test-first regression and quality strategy

### 8.1 Baseline before any refactor

- Run existing lint, typecheck, unit, integration, E2E, build, and database migration checks.
- Record commands, durations, failures, and environment assumptions in `docs/tcgrec/baseline.md` (or equivalent).
- Add characterization tests around undocumented but critical MTG behavior.
- Save anonymized golden fixtures for card search, details, recommendations, decks, cubes, ingestion, and API contracts.
- Snapshot or contract-test key public MTG routes, including legacy URLs.

### 8.2 Test pyramid

**Unit:** game registry, capability gates, normalization, identity mapping, filter parsing, deck rules, recommendation vectors, money calculations, URL builders.

**Component:** header/game switcher, search filters, card tiles, tabs, compare rows, optimizer diff, form validation, mobile nav, empty/error states.

**Integration:** provider ingestion → normalized DB → search; recommendation service → explanation → UI; deck/cube save; collection ownership; shopping list; auth.

**Contract:** existing MTG APIs, provider adapters, plugin interface, recommendation model outputs, import/export formats.

**E2E:** complete user journeys through all 15 pages; desktop and mobile viewports; anonymous/authenticated/admin roles.

**Visual regression:** screenshot each page at desktop/tablet/mobile with deterministic fixtures; approve baselines, then fail on unreviewed material UI regressions.

**Accessibility:** automated axe-style checks plus keyboard and screen-reader-oriented manual spot checks.

**Performance:** catalog queries, search latency, image loading, long deck/cube lists, recommendation request budgets, worker throughput.

**Security:** authorization, IDOR, cross-game leakage, unsafe imports, XSS, SSRF/open redirect, admin permissions.

### 8.3 Required compatibility matrix

| Scenario                  | Existing MTG | New game fixture | Expected                     |
| ------------------------- | -----------: | ---------------: | ---------------------------- |
| Card search/detail        |          yes |              yes | no data cross-contamination  |
| Printings/variants        |          yes |              yes | stable IDs and selection     |
| Recommendation rankings   |          yes |         optional | MTG baseline unchanged       |
| Deck create/edit/validate |          yes |       if enabled | game rules applied           |
| Cube workflows            |          yes |               no | MTG unchanged; others hidden |
| Collection ownership      |          yes |              yes | isolated per user/game       |
| Shopping list             |          yes |              yes | game + currency safe         |
| Ingestion/reindex         |          yes |              yes | isolated jobs and metrics    |
| Existing public API       |          yes |              n/a | backward compatible          |
| Legacy deep links         |          yes |              n/a | continue resolving           |

### 8.4 Specific must-have regression cases

1. Existing MTG card IDs resolve after migration.
2. Existing MTG card search query returns same expected cards and filters under compatibility mode.
3. Existing recommendation input returns equivalent ranked results within documented tolerances; any intentional changes require approval.
4. Adding a rarity scoring vector does not overwrite existing price vector settings.
5. Runtime cube synergy context influences rankings only when supplied.
6. Forced MTG color replacement respects explicit constraints.
7. Adding ontology effects does not require unrelated full recomputation.
8. Recommendation model A/B comparison is reproducible and supports card subsets.
9. Existing MTG cube and deck data remain editable and exportable.
10. Non-MTG card cannot be added to an MTG deck or cube.
11. Game with no optimizer shows an honest unsupported state rather than broken controls.
12. Anonymous users cannot view private decks, collections, or shopping lists.
13. An authenticated user cannot access another user's private resources by guessing IDs.
14. Admin APIs reject ordinary users even when invoked directly.
15. Failed imports and optimizations do not partially mutate data.
16. Price totals remain accurate across quantities, currencies, and missing quotes.
17. Switching games clears incompatible filters but retains intentional account preferences.
18. New game registration does not require modifying all 15 page components.
19. Existing MTG background job names and payloads remain consumable during transition.
20. Production flags disabled means old MTG behavior remains the default.

### 8.5 CI gates

No merge/deploy if typecheck, lint, relevant unit/integration/contract tests, smoke E2E, schema verification, or security checks fail. Visual diffs require review. Existing known failures must not increase. Publish test reports and migration verification logs.

---

## 9. Incremental implementation plan

### Milestone 0 — Audit and baseline (required first)

**Deliverables:** repository map, dependency map, legacy contract inventory, regression tests, golden fixtures, baseline metrics, implementation risk log.

**Exit criteria:** critical MTG flows have tests and a known baseline. No production behavior changes.

### Milestone 1 — Shared UI foundation

**Deliverables:** brand tokens, shared layout/header/game switcher, responsive shell, component variants, navigation, loading/empty/error states, visual tests.

**Exit criteria:** legacy MTG pages render as before behind old routes; new shell can be feature-flagged without disrupting existing pages.

### Milestone 2 — Game registry and compatibility layer

**Deliverables:** registry, capability flags, typed game context, MTG plugin wrapping existing services, scoped URL builders, scoped repositories, additive schema migrations.

**Exit criteria:** MTG plugin passes conformance suite; existing APIs/IDs/queues unchanged; fixture game can register with cards-only capabilities.

### Milestone 3 — Public browsing vertical slice

**Pages:** 1 Global Homepage, 2 Game Homepage, 3 Card Search, 4 Card Details, 11 Discovery Feed.

**Exit criteria:** fully navigable MTG pages with real data; fixture game uses same templates; responsive and accessible; SEO validated.

### Milestone 4 — Recommendation vertical slice

**Pages:** 5 Card Recommendations, 6 Card Comparison.

**Deliverables:** adapters, context inputs, scoring explanation, saved comparisons if existing account capabilities permit.

**Exit criteria:** MTG golden rankings pass; new-game unsupported mode works; no score-vector regression.

### Milestone 5 — Deck workflows

**Pages:** 7 Deck Builder, 8 Deck Optimizer.

**Deliverables:** game-specific rules adapter, imports/exports, optimization previews, apply/undo, permissions.

**Exit criteria:** existing MTG deck tests pass; fixture game with different rules validates adapter design.

### Milestone 6 — Cube workflows

**Pages:** 9 Cube Dashboard, 10 Cube Optimizer.

**Deliverables:** wrap existing cube features, context-aware scoring, balancing, previews, versioned recommendations.

**Exit criteria:** MTG cube behavior preserved and expanded; non-cube games never display cube features.

### Milestone 7 — Ownership and commerce preparation

**Pages:** 12 Collection Manager, 13 Shopping List.

**Deliverables:** game-scoped collection, printing-aware quantities, shopping list, external seller links, disclosure.

**Exit criteria:** no payment processing introduced; accurate prices; secure ownership.

### Milestone 8 — Personalization and operations

**Pages:** 14 User Dashboard, 15 Admin Dashboard.

**Deliverables:** personalized cross-game widgets, job/source/model health, feature management, audit logs.

**Exit criteria:** role permissions verified; production telemetry and alerting enabled.

### Milestone 9 — Second-game proof of extensibility

Integrate one non-MTG game end to end (minimum: ingest → normalize → index → search → detail → collection). If feasible, choose one with deck rules that differ significantly from MTG to prove plugin isolation.

**Exit criteria:** integration uses registry/adapters/shared pages without copying pages or modifying MTG internals; game-specific conformance suite passes.

### Milestone 10 — Production rollout

- Enable features internally → staging → limited users → all MTG users → new game beta.
- Monitor 404/500 rates, search/recommendation latency, queue throughput, database load, ingestion failures, conversion events.
- Maintain fast rollback via flags/deployment while preserving data.

---

## 10. Adding a new TCG: developer workflow

**Target:** A new game should be launchable without editing existing MTG business logic or cloning existing pages.

1. Register game metadata (ID, slug, name, branding, status).
2. Implement `CardProvider` and normalization schema for logical cards, printings, sets, images.
3. Declare typed search facets and implement search indexing/query mapping.
4. Add fixtures and provider contract tests.
5. Configure capabilities (start with card-search/card-details; enable others when ready).
6. Add game-specific attribute presentation and comparison fields.
7. If decks supported, implement deck rules, zones, validation, import/export, metrics.
8. If recommendations supported, implement effect taxonomy, feature extraction, ranking adapter, explanations, evaluation fixtures.
9. If pricing supported, add permitted price source, currencies, conditions, and seller link rules.
10. Run shared conformance suite, accessibility tests, performance tests, and game-isolation tests.
11. Launch behind game visibility and feature flags.
12. Document provider licensing, refresh cadence, maintenance owner, and operational alerts.

### Required scaffolding

Provide a documented command or generator (adapt to repo tooling) that creates a game plugin skeleton, sample fixtures, test stubs, branding config, and README. **Do not generate copies of the 15 pages.**

### Example plugin structure (illustrative, not mandatory)

```text
src/
  games/
    core/
      registry.ts
      contracts/
      components/
      services/
    mtg/
      plugin.ts
      cards/
      search/
      rules/
      recommendations/
      cube/
      tests/
    example-game/
      plugin.ts
      cards/
      search/
      tests/
  features/
    card-search/
    card-details/
    recommendations/
    comparison/
    decks/
    cubes/
    discovery/
    collections/
    shopping/
    dashboards/
  app/ (or existing pages/ router)
```

Use the actual repo layout and conventions rather than forcing this tree.

---

## 11. Operational requirements

### Observability

- Structured logs with request ID, game ID, operation, provider, job ID, model version, and safe error code.
- Metrics: search p50/p95/p99, recommendation p50/p95/p99, ingestion freshness, per-game card counts, job success/failure, queue depth, cache hit rate, page errors, outbound buy clicks.
- Alerts: sync failures, stale catalogs, ranking regressions, unusual queue growth, elevated API errors, authorization failures.
- Admin views must avoid PII leakage and allow scoped diagnosis.

### Performance

- Prefer server rendering/streaming and caching aligned with current Next.js architecture.
- Index `(gameId, ...)` queries and high-cardinality filters.
- Paginate search and inventories; virtualize only when justified by measured large lists.
- Optimize card images and reserve dimensions to prevent layout shift.
- Run expensive optimization asynchronously with progress and cancellation when needed.
- Avoid blocking user requests on bulk ingestion or full recomputation.

### SEO and discoverability

- Metadata and structured data where appropriate and valid.
- Canonical game/card routes; preserve legacy search equity.
- Sitemap split by game/content type if scale requires.
- Avoid indexing private user content and unbounded search-filter permutations.
- Distinguish canonical card pages from printing pages to prevent duplicates.

### Privacy and compliance

- Minimize collected user data; document analytics consent requirements.
- Respect image/data provider licenses and attribution.
- Clearly disclose affiliate links and external checkout.
- Plan payment/marketplace compliance only when native commerce is approved.

---

## 12. Definition of done per page and per milestone

A page is **not complete** merely because it resembles a mockup.

Each page must have:

- [ ] Production data integration or honest empty state.
- [ ] Functional navigation and CTAs.
- [ ] Auth/ownership checks where required.
- [ ] Capability and game scoping.
- [ ] Responsive desktop/tablet/mobile design.
- [ ] Keyboard/focus/contrast accessibility.
- [ ] Loading, empty, error, and partial-data states.
- [ ] Component/unit/integration/E2E coverage proportional to risk.
- [ ] Visual regression baseline.
- [ ] Analytics/observability for primary actions.
- [ ] Documentation and feature-flag/rollback instructions.
- [ ] No regression to existing MTG flows.

A milestone is complete only when CI passes, migrations are verified, known risks are documented, and the feature can be enabled/disabled safely.

---

## 13. Implementation checklist for coding agent

### Before coding

- [ ] Inspect repository and existing MTG code paths.
- [ ] Inventory routes, components, APIs, database, jobs, providers, and tests.
- [ ] Identify existing design system and preferred conventions.
- [ ] Run and document test/build baseline.
- [ ] Add characterization tests around critical MTG behavior.
- [ ] Agree on canonical game IDs and identity migration plan.

### Architecture

- [ ] Implement game registry and capability-driven navigation.
- [ ] Wrap MTG services in adapters; preserve old entry points.
- [ ] Introduce game-scoped data access and cache keys.
- [ ] Separate logical cards from printings.
- [ ] Add game-specific search facets and deck rule adapters.
- [ ] Support versioned recommendation models and ontology.
- [ ] Validate security and cross-game isolation.

### Design and pages

- [ ] Implement consistent brand tokens and reusable components.
- [ ] Implement all 15 page templates described above.
- [ ] Match conceptual mockup hierarchy while using licensed assets.
- [ ] Add responsive and accessibility coverage.
- [ ] Ensure all visible controls are real or honestly disabled.

### Migration and rollout

- [ ] Additive DB migrations only; backfill MTG safely.
- [ ] Verify counts, checksums, IDs, links, and legacy API behavior.
- [ ] Execute unit/integration/E2E/visual/security tests.
- [ ] Validate second-game fixture and plugin conformance.
- [ ] Deploy behind flags; monitor; document rollback.

---

## 14. Final deliverables expected from the AI coding agent

1. **Repository assessment** with precise paths and reuse plan.
2. **Architecture decision record** explaining game plugins, identity, search, recommendation, and migration tradeoffs.
3. **Implemented 15 page templates**, using existing components where possible.
4. **Multi-game registry/adapters**, MTG compatibility layer, and at least one non-MTG fixture implementation.
5. **Safe migrations/backfill scripts** and verification commands.
6. **Automated regression, contract, integration, E2E, accessibility, and visual tests**.
7. **New-game integration guide and scaffold**.
8. **Feature flags, monitoring, and operational runbooks**.
9. **Compatibility report** comparing pre/post MTG behavior, with documented intentional differences.
10. **Implementation summary** listing files changed, tests run, known limitations, deferred features, and launch instructions.

---

## 15. Explicit non-goals for initial implementation

- Replacing existing MTG recommendation algorithms simply to standardize them.
- Rewriting working deck/cube tools without measurable benefit.
- Native payment processing, seller onboarding, tax, shipping, or order fulfillment.
- A fully fledged community/forum platform.
- Building all future game mechanics before a game is integrated.
- Hardcoding speculative cross-game power rankings.
- Shipping generated copyrighted franchise artwork as production assets.
- Deleting old MTG URLs or database columns during the first migration.

---

## 16. Suggested first coding-agent task

> Inspect this existing Next.js repository and implement **Milestone 0 only**: create a complete inventory of existing MTG functionality, establish a test/build baseline, add characterization/regression tests for critical card search, card details, recommendation, deck, cube, API, and job behaviors, and produce a file-specific migration and architecture plan for the multi-TCG portal. **Do not refactor production behavior or perform database migrations yet.** Report all test results and proposed next steps. Then proceed to Milestone 1 only after the baseline is understood.

**Guiding principle:** Make TCGRec multi-game by **extending proven MTG capabilities behind stable contracts**, not by destabilizing the MTG product that already exists.

---

# PART II — DEEP IMPLEMENTATION BLUEPRINT (NORMATIVE ADDENDUM)

> This addendum extends Sections 0–16 above. Where illustrative examples conflict with discovered repository behavior, **preserve existing contracts**, document the conflict, and propose a compatibility-first adaptation. Do not interpret examples as permission to replace established services. The visual references are concept mockups, not production assets. Every new feature requires authorization, scope checks, error handling, tests, and observable failure states.

## 17. Coding-agent execution protocol and evidence requirements

### 17.1 Required artifact trail

Create or extend a `/docs/tcgrec/` documentation area, following existing conventions if different. Produce: `repository-inventory.md`, `compatibility-contracts.md`, `baseline-test-results.md`, `architecture-decisions.md`, `route-map.md`, `schema-migration-plan.md`, `game-plugin-guide.md`, `rollout-plan.md`, and `implementation-log.md`. Do not claim a test passed unless it ran; log the exact command, exit status, relevant output, and environment. Do not assert a route is unchanged without a route/API contract test or a documented manual verification.

### 17.2 Required task loop

For **each** slice: (1) inventory affected files and consumers; (2) identify invariants; (3) add or update failing tests; (4) implement the smallest backward-compatible change; (5) run targeted tests; (6) run existing regression tests; (7) verify accessibility, mobile layout, authorization, and loading/empty/error states; (8) capture screenshots where a browser harness exists; (9) document changed files and migrations; (10) stop if unexpected regression occurs. Avoid broad automated renames, speculative dependency upgrades, and unrelated formatting changes.

### 17.3 Decision log template

```md
## ADR-NNN: [decision]

Status: Proposed | Accepted | Superseded
Existing behavior and evidence:
Constraints and non-negotiable contracts:
Options evaluated:
Selected approach and rationale:
Compatibility and rollback:
Security and privacy considerations:
Tests and monitoring:
Owner approval required for breaking changes: yes/no
```

### 17.4 Stop conditions

Stop and ask for owner approval before destructive migrations, replacing MTG IDs, changing existing recommendation ranking semantics, altering billing/commerce behavior, breaking routes/API response shapes, removing jobs, modifying user ownership semantics, introducing a new infrastructure service, or deploying to production. For uncertain functionality, retain old behavior behind an adapter and document the unresolved question.

## 18. Repository discovery: exhaustive audit matrix

Inspect the package manager and lockfiles, workspace boundaries, Next.js version and routing mode, TypeScript settings, server/client component conventions, styling/theme packages, icon libraries, image optimization, auth/session, database and migrations, search infrastructure, caches, background jobs, recommendation libraries, analytics, logging, feature flags, CI, deployments, secrets, localization, and accessibility conventions. Search usages before changing exported symbols.

| Surface         | Inventory to collect                            | Contract to preserve            | Baseline test                  |
| --------------- | ----------------------------------------------- | ------------------------------- | ------------------------------ |
| Routes          | Existing pages, rewrites, redirects, middleware | URL behavior and deep links     | Route smoke and redirect tests |
| Cards           | IDs, Scryfall IDs, printing IDs, DTOs, queries  | Identity and lookup stability   | Golden-card fixture            |
| Search          | Filters, pagination, sorting, URL params        | Search results and ordering     | Query snapshot and edge cases  |
| Recommendations | Vectors, weights, versions, runtime context     | MTG ranking behavior            | Golden-pair comparisons        |
| Decks           | Formats, import/export, revisions               | Persistence and card quantities | Round-trip fixtures            |
| Cubes           | Cube IDs, ownership, archetypes, optimizer      | Existing cube edits and scores  | End-to-end cube fixture        |
| Workers         | Job types, statuses, retries, idempotency       | Queue processing semantics      | Job lifecycle tests            |
| Users           | Auth, roles, sessions, access checks            | Ownership and privacy           | Cross-user denial tests        |
| Commerce        | Affiliate URLs, price sources, tracking         | Attribution and safe links      | Link/price fixtures            |
| Ops             | Build, lint, tests, migrations, deploy          | Current release behavior        | Reproducible baseline          |

Record all existing failures separately from new failures. Establish representative MTG fixtures: single-faced card, double-faced card, token, basic land, uncommon, colorless, multicolor, banned/restricted example where applicable, non-English printing if supported, and cards with missing price/image. For each fixture record stable identifiers and representative API output before refactoring. Sanitize production-derived user data.

## 19. Reference architecture and boundaries

### 19.1 Layered design

```text
Next.js routes and shared page shells
    -> typed server-side application services
        -> game registry and capability resolution
            -> game-specific rules / parsers / recommendation adapters
        -> shared persistence, search, prices, identity, permissions
            -> existing MTG modules (wrapped, not rewritten)
        -> background jobs and event consumers
```

Do not import ORM models directly into client components. Do not allow client-selected `gameId`, `userId`, `ownerId`, or `role` to bypass server-side authorization. Public metadata may be statically cached; private deck, cube, collection, and dashboard data must be scoped to authenticated users and use appropriately private caching.

### 19.2 Suggested module responsibilities

- **Game registry:** discover game metadata, enabled capabilities, route visibility, adapter versions, and feature flags.
- **Identity service:** resolve card/printing/variant IDs and aliases, preserving legacy MTG IDs.
- **Catalog service:** canonical card browsing, printing details, set references, search filters.
- **Recommendation service:** request validation, context, candidate retrieval, scoring, explanations, versioning.
- **Deck service:** authorization, rule validation, revisions, imports/exports, optimizer integration.
- **Cube service:** MTG-only capability, cube composition and revision-safe optimization.
- **Collection service:** owned quantities, printings, provenance, valuation, privacy.
- **Commerce service:** price offers, availability timestamps, affiliate link policy, shopping optimization.
- **Content service:** feed items, content provenance, moderation and attribution.
- **Operations service:** job observability, ingestion health, model comparisons, privileged controls.

### 19.3 Dependency rules

UI can depend on application service interfaces; generic domain modules cannot depend on Next.js request objects or React; game adapters can depend on shared contracts but must not import another game's internals; persistence adapters may depend on the selected ORM but domain types should not. Enforce through lint/import boundary rules if supported. Avoid circular dependencies and global mutable registries.

## 20. Game plugin contract: exact behavioral expectations

```ts
export type GameId = string & { readonly __brand: "GameId" };
export type Capability =
  | "catalog"
  | "search"
  | "recommendations"
  | "decks"
  | "deckOptimizer"
  | "cubes"
  | "discovery"
  | "collection"
  | "prices"
  | "shopping"
  | "formats"
  | "sets";

export interface GameDescriptor {
  id: GameId;
  slug: string;
  displayName: string;
  status: "internal" | "beta" | "public" | "disabled";
  capabilities: ReadonlySet<Capability>;
  theme: { accent: string; logoAsset?: string; heroAsset?: string };
  catalogVersion: string;
  adapterVersion: string;
}

export interface GameModule {
  descriptor: GameDescriptor;
  catalog: CardCatalogAdapter;
  search?: CardSearchAdapter;
  recommendations?: RecommendationAdapter;
  decks?: DeckRulesAdapter;
  cube?: CubeRulesAdapter;
  prices?: PriceAdapter;
  ingest?: IngestionAdapter;
}
```

These are conceptual contracts; adapt names and signatures to existing code. At startup or build time validate unique slugs, declared capability/adapter agreement, supported schema versions, route availability, required branding assets, and no duplicate game IDs. Registry lookups must distinguish `unknown`, `disabled`, `not supported`, and `temporarily unavailable` without leaking internal information. A disabled game must not expose public navigation or APIs, and a capability-disabled page must show a valid not-available experience rather than a crash.

### 20.1 New-game onboarding acceptance test

A second game must be addable by creating a descriptor, catalog adapter, fixture data, minimal rules adapter, assets, and tests, without editing the implementation of generic card search, card detail, global navigation, collection, or recommendation page templates. Some registry wiring or generated manifest updates are acceptable. Prove this with a test-only synthetic game fixture before onboarding a real second game.

### 20.2 Mechanics isolation

Avoid global assumptions about mana, colors, rarity, card sides, resource systems, zones, deck sizes, legality, factions, leaders, energy, evolution, rotation, and card uniqueness. Use game-specific `attributes` plus typed adapter selectors that convert mechanics to shared display models. A missing attribute is not zero, false, or empty string unless explicitly specified by the game's rules.

### 20.3 Identity rules

Distinguish game, logical card, printing, face, variant, set, and external provider IDs. A card may have multiple printings and prices; a printing may have multiple images or faces. Never assume names are unique or stable identifiers. Support aliases and canonical redirects. If existing MTG tables are already normalized differently, introduce mapping layers rather than re-keying MTG records.

## 21. Data model and migration blueprint

### 21.1 Logical entities

| Entity               | Key fields / constraints                             | Notes                                   |
| -------------------- | ---------------------------------------------------- | --------------------------------------- |
| Game                 | id, slug unique, status, config version              | Stable identifiers                      |
| Card                 | internal id, game id, provider IDs, normalized name  | Unique by scoped provider key, not name |
| Printing             | id, card id, set id, collector no., language, finish | Preserve printing distinctions          |
| CardFace             | printing/card link, order, image refs, rules text    | Optional per game                       |
| Set                  | id, game id, provider code, release date             | Unique per game and source              |
| Format               | id, game id, rules version                           | Game-specific legality                  |
| Deck                 | id, game id, owner id, format id, revision           | Permission-controlled                   |
| DeckEntry            | deck id, card/printing id, zone, quantity            | Validate rules and uniqueness           |
| Cube                 | id, game id, owner id, revision                      | MTG capability only initially           |
| CubeEntry            | cube id, card/printing id, quantity                  | No destructive backfill                 |
| CollectionEntry      | owner, game, printing, quantity, condition           | Ownership is private                    |
| RecommendationRun    | game, context hash, model version, created           | Auditability and reproducibility        |
| RecommendationResult | run, candidate, score, explanation                   | Immutable historical outputs            |
| PriceOffer           | game, printing, seller, currency, amount, timestamp  | Staleness and seller source             |
| ShoppingList         | owner, game or explicit multi-game scope             | Versioned edits                         |
| ShoppingEntry        | list, printing/card, quantity, preference            | No forced exact printing                |
| Job                  | type, game, payload schema version, status, retries  | Legacy payload compatibility            |

### 21.2 Migration protocol

1. Inspect actual schema, constraints, indexes, triggers, and query plans.
2. Write a reversible, additive migration and a dry-run plan; do not assume rollback can safely remove populated columns.
3. Add nullable game scopes or mapping tables where needed; introduce a stable MTG game record.
4. Backfill in bounded, resumable batches with checkpoints and row counts.
5. Verify counts, foreign-key integrity, orphan rates, uniqueness, and a sample of representative MTG records.
6. Deploy dual-read or compatibility-read support before switching writers if necessary.
7. Switch writes behind flags; compare shadow reads; keep old reads available during observation.
8. Add non-null/unique constraints only after verification and explicit deployment approval.
9. Document forward fix and recovery plan; test restore on nonproduction data.

**Never** use a default game ID in generic new-game API calls. Legacy MTG endpoints may intentionally infer MTG as a compatibility behavior, but new endpoints must require explicit game scope. Every compound index for game-aware lookups should begin with game scope where query patterns warrant it. Confirm with actual query plans rather than guessing.

### 21.3 Concurrency and consistency

Use optimistic revision checks for deck/cube/collection/shopping-list edits; return a typed conflict response with current revision when stale. Transactions should atomically write the aggregate and revision. Imports must be idempotent using stable deduplication keys. Background recomputation should not overwrite newer user edits. Deletion should follow existing retention policies and never cascade across unrelated games or users.

## 22. API contract and error model

### 22.1 Request/response discipline

Use runtime schema validation (existing library preferred), typed DTOs, server-side permission checks, explicit pagination, deterministic ordering, documented filter semantics, and structured errors. Preserve legacy MTG endpoint shapes; introduce versioned new endpoints if a shape must change. Never return ORM rows directly as public contracts.

```ts
interface ApiError {
  error: {
    code:
      | "VALIDATION"
      | "UNAUTHORIZED"
      | "FORBIDDEN"
      | "NOT_FOUND"
      | "UNSUPPORTED_CAPABILITY"
      | "CONFLICT"
      | "RATE_LIMITED"
      | "DEPENDENCY_UNAVAILABLE"
      | "INTERNAL";
    message: string;
    requestId: string;
    details?: unknown; // safe, non-sensitive validation details only
  };
}
interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  totalEstimate?: number;
}
```

### 22.2 Endpoint behavior checklist

For each new endpoint specify: HTTP method, canonical route, required auth, roles, game scope, request schema, response schema, cache behavior, idempotency, rate limit, errors, audit events, and contract tests. Use POST for mutations, prevent CSRF where relevant to existing auth, and avoid sensitive query parameters. Avoid embedding personal collection data in publicly cacheable HTML or CDN responses.

### 22.3 Long-running analysis

Deck/cube optimization and large imports may require jobs. Return a job reference, expose authorized status polling or streaming consistent with current infrastructure, and allow retry/cancel where supported. Model `queued`, `running`, `succeeded`, `failed`, `cancelled`, and `expired` states without mapping failures to empty recommendations. Use retryable/nonretryable error classes and dead-letter visibility.

## 23. Recommendation engine: deep specification

### 23.1 Pipeline stages

1. Validate game, requested operation, target, format, budget, and context.
2. Resolve stable card identities and game-specific legality/rules.
3. Build candidate pool using existing MTG methods where available.
4. Apply hard constraints (game, legality, colors, rarity, owned-only, exclusions, availability if requested).
5. Compute modular signals with explicit missing-value semantics.
6. Apply runtime context adjustments (deck/cube archetype, synergy, color balance, user goals).
7. Rank deterministically with tie-breakers and explainability metadata.
8. Optionally diversify results without violating hard constraints.
9. Persist model version, request hash, source versions, and diagnostics as permitted.
10. Return scored candidates and human-readable explanations without exposing sensitive internals.

### 23.2 Vector modularity

Price, power, functional similarity, color, rarity, synergy, legality, archetype fit, curve fit, availability, and novelty must be independently configurable signals. Adding one signal must not change unrelated signal implementations or require rerunning all embeddings when only a scoring weight changes. Separate immutable source features from runtime features. Each signal has `id`, `version`, `input contract`, `range`, `direction`, `missing policy`, `cache policy`, and `explanation formatter`. Preserve existing MTG score interpretation until a versioned rollout explicitly changes it.

### 23.3 Context schema

```ts
type RecommendationGoal =
  | "upgrade"
  | "replacement"
  | "budget"
  | "synergy"
  | "power-down"
  | "color-swap";
interface RecommendationContext {
  gameId: GameId;
  goal: RecommendationGoal;
  targetCardId: string;
  deckId?: string;
  cubeId?: string;
  expectedRevision?: number;
  formatId?: string;
  desiredColorOrFaction?: string[];
  maxUnitPrice?: { amount: number; currency: string };
  ownedOnly?: boolean;
  excludedCardIds?: string[];
  requestedSignals?: Record<string, number>;
  modelVersion?: string;
}
```

Do not trust client-provided deck/cube membership or ownership; resolve authorized server-side context. A forced color change is a **hard constraint when requested**, not merely a soft preference. For color-sensitive formats, apply the game's identity/legality rules rather than a generic color filter. Budget comparisons must be currency-aware and price timestamps visible.

### 23.4 Explainability and stability

Each result should provide primary reasons, tradeoffs, unmet preferences, score confidence/coverage, and model version. Avoid claiming strict upgrades when cards are context-dependent. Return no-results guidance showing which constraints caused filtering, without silently relaxing user-selected hard constraints. Stable test fixtures should assert rank order, invariants, and acceptable score tolerances rather than brittle full-response snapshots alone.

### 23.5 Versioning and offline evaluation

Persist evaluation datasets containing curated MTG pairs, expected upgrades, known counterexamples, color-swap cases, price boundaries, cube archetype cases, and negative examples. Compare candidate model to baseline using precision@K, NDCG where labels exist, constraint violation rate, latency, coverage, and per-archetype slices. Support shadow evaluation without changing live rankings. Record the exact corpus, embeddings, ontology, and scoring versions. Do not promote a model if it regresses critical MTG cases or violates hard constraints.

## 24. Search, indexing, discovery, and catalog semantics

Search must support game-scoped exact names, aliases, full-text rules, filters, sorting, paging, and empty states. Advanced filters are declared by each game adapter; do not render MTG mana/color filters for games without those mechanics. Encode sharable search state in URL parameters, validate on server, and maintain back/forward navigation. Search results must distinguish logical cards from printings and allow switching mode when relevant. Query terms should be debounced client-side, cancel stale requests, and avoid unbounded results. Reindex jobs must be resumable, versioned, and safe for parallel games. Discovery feeds should use explicit editorial/ranking sources, deduplication, freshness, and user controls for dismiss/save; avoid claiming personalization before it exists.

## 25. Design system: detailed implementation tokens

Create tokens through the existing styling system (CSS variables, Tailwind config, design tokens, etc.), not a parallel theme stack. Suggested baseline: deep navy surfaces, mint/teal accents, light content surfaces where mockups call for them, strong contrast, rounded cards, subtle borders, restrained shadows, and clear focus indicators. Define tokens for surface levels, text hierarchy, accent, positive/warning/error, chart series, border, radius, spacing, motion, and typography. Provide game-specific accent overrides without sacrificing WCAG contrast.

| Token family | Requirement                                                  |
| ------------ | ------------------------------------------------------------ |
| Typography   | 4–6 step type scale; readable labels at small widths         |
| Spacing      | Consistent 4/8px-derived scale; avoid arbitrary gaps         |
| Layout       | Max-width content container; responsive gutters and sidebars |
| Cards        | Consistent image aspect ratios and loading skeletons         |
| Actions      | Primary, secondary, destructive, ghost, disabled, loading    |
| Inputs       | Labels, help text, errors, keyboard interactions             |
| Charts       | Accessible legends, labels, table alternatives               |
| Motion       | Respect reduced-motion preference                            |
| Dark/light   | Maintain contrast and coherent brand identity                |

### 25.1 Shared component inventory

GlobalShell, GameShell, AdminShell, TopNavigation, GameSwitcher, GlobalSearch, Breadcrumbs, PageHeading, GameTile, CardTile, CardArt, CardPrice, PriceFreshness, FilterSidebar, FilterChip, SortControl, EmptyState, ErrorState, LoadingSkeleton, Pagination, RecommendationCard, RecommendationReason, ComparisonTable, DeckList, DeckZone, ManaCurveChart (MTG only), GenericDistributionChart, OptimizationIssue, OptimizationSuggestion, CubeCard, CollectionTable, ShoppingListTable, ActivityFeed, StatCard, JobStatusBadge, ConfirmDialog, Toast, PermissionGate, and FeatureUnavailable.

Every component needs documented props, loading/empty/error handling, keyboard behavior, test IDs only when necessary, and no hidden game-specific assumptions. Reuse existing equivalents. Image fallback must never break layout. Interactive card controls need accessible names independent of artwork.

## 26. Accessibility, responsive behavior, and performance budgets

Target WCAG 2.2 AA where applicable. Keyboard navigation, skip links, visible focus, dialogs with focus management, descriptive image alt text, form errors associated with fields, accessible table headers, reduced motion, and non-color-only status are mandatory. At 320px width no horizontal page overflow; dense tables may scroll within labeled regions. At tablet widths, filters become a drawer and primary actions remain reachable. Desktop may use 2–3 columns where appropriate. Avoid layout shift by reserving card-image space.

Establish measurable performance budgets **after baseline measurements**: track Core Web Vitals, server response times, JS payload, card image bytes, and API p95/p99. Paginate large grids, virtualize long editable lists when justified, lazy-load below-fold artwork, prefetch conservatively, cache public catalog data with scoped keys, and invalidate on ingestion updates. Do not cache authenticated responses publicly. Ensure metadata, canonical URLs, sitemap, robots rules, and structured data use only valid game-specific information.

## 27. Page-by-page build contracts (mandatory acceptance details)

Each page below is a full responsive **page template**, not merely a screenshot. Use real service contracts, consistent visual language, and functional navigation. The five rows under each template form its implementation checklist; add screenshot snapshots at desktop/tablet/mobile after actual rendering.

### 27.1 Global Homepage — `/`

- **Layout and modules:** Hero with game-switcher and universal search; featured game grid; core tools; trending content; editorial section; trust/affiliate disclosure; footer.
- **Data dependencies:** Game tiles, search query, featured card, selected game, signed-in status.
- **Interactions and mutations:** Selecting a game routes to its portal; searching requires explicit game or offers grouped results; all featured links resolve.
- **Required edge states:** Unknown game, no featured content, unavailable global search, signed-out personalized modules.
- **Acceptance tests:** Game tile navigates; keyboard game picker; global query does not leak results across games; CTA links valid.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.2 Game Homepage — `/games/[game]`

- **Layout and modules:** Game-specific hero, tool shortcuts, trending cards, sets, decks, editorial cards, capability-aware navigation.
- **Data dependencies:** Game descriptor, catalog counts, available capabilities, feed, featured decks.
- **Interactions and mutations:** Hide unsupported tools; search and recommendation actions carry game scope; remember game preference only with consent.
- **Required edge states:** Disabled game, catalog syncing, empty trends, missing artwork.
- **Acceptance tests:** A synthetic second game renders without editing template; MTG cube link stays MTG-only.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.3 Card Search — `/games/[game]/cards`

- **Layout and modules:** Prominent search, sticky game-aware filters, active chips, sort, results count, responsive card grid/list toggle.
- **Data dependencies:** Catalog search endpoint, filter definitions, cursor, price summaries, card imagery.
- **Interactions and mutations:** Debounce text; sync query params; clear individual/all filters; card links preserve game; pagination resets on filter change.
- **Required edge states:** No results, invalid filters, stale price, network failure, index unavailable.
- **Acceptance tests:** Deep-link filters; stable sort; keyboard drawer; no cross-game cards; legacy MTG searches unchanged.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.4 Card Details — `/games/[game]/cards/[cardIdOrSlug]`

- **Layout and modules:** Large art and printing selector; rules/stat panel; legalities; price offers; recommendations; related decks; purchase CTA.
- **Data dependencies:** Canonical card/printing, format legality, recommendation summaries, offers.
- **Interactions and mutations:** Printing changes price and artwork without changing logical identity; actions require auth when saving; compare and buy routes valid.
- **Required edge states:** Unknown card, missing image, zero prices, ambiguous aliases, multiple faces.
- **Acceptance tests:** Legacy IDs resolve; printing identity retained; safe affiliate links; structured metadata accurate.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.5 Card Recommendations — `/games/[game]/recommendations`

- **Layout and modules:** Target card input; goals and hard constraints; ranked result cards; reason breakdown; comparison and shopping actions.
- **Data dependencies:** Recommendation service, model version, game-specific filters, user context.
- **Interactions and mutations:** Change goal/filters; run or cancel analysis; display reasons and unmet constraints; preserve previous input on error.
- **Required edge states:** No valid candidates, unsupported goal, model unavailable, stale deck revision.
- **Acceptance tests:** Color swap hard constraint; budget boundary; deterministic fixture; no false claims of guaranteed upgrade.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.6 Card Comparison — `/games/[game]/compare`

- **Layout and modules:** Side-by-side cards; shared metrics; highlight differences; recommendation rationale; sticky compare toolbar.
- **Data dependencies:** Selected cards, game-specific comparison schema, prices, legality.
- **Interactions and mutations:** Add/remove/reorder cards; copy sharable URL; show missing metrics as N/A not zero.
- **Required edge states:** Mixed-game selection, >max comparison cards, missing metric, missing price.
- **Acceptance tests:** Reject cross-game compare by default; deep link round-trip; accessible table headers.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.7 Deck Builder — `/games/[game]/decks/[deckId]/edit`

- **Layout and modules:** Deck header; searchable add-card drawer; zones; quantities; validation; save state; curve and breakdown charts.
- **Data dependencies:** Authorized deck, game rules, catalog, deck revision.
- **Interactions and mutations:** Add/remove/drag cards; undo; validate zones/limits; autosave only if existing conventions support it; import/export.
- **Required edge states:** Unsaved changes, concurrent edit, invalid list, unsupported format.
- **Acceptance tests:** Save/reload round-trip; format legality; quantity limits; cross-user 403; import/export stable.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.8 Deck Optimizer — `/games/[game]/decks/[deckId]/optimize`

- **Layout and modules:** Deck score and diagnostics; issue severity; suggested cuts/adds; goal/budget controls; before/after preview.
- **Data dependencies:** Authorized deck revision, optimizer, scoring version, catalog and offers.
- **Interactions and mutations:** Run optimization; inspect rationale; stage suggestions; preview resulting deck; apply atomically with revision check.
- **Required edge states:** No improvements, analysis failure, budget too strict, deck changed during analysis.
- **Acceptance tests:** No mutation before apply; stale revision conflict; deck legality after applying; MTG baseline results.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.9 Cube Dashboard — `/games/mtg/cubes`

- **Layout and modules:** My cubes, import/create, recent activity, cube stats, community cubes; quick actions.
- **Data dependencies:** Authorized MTG cubes, cube summaries, revisions.
- **Interactions and mutations:** Open cube, import, create, filter owned/public, inspect history.
- **Required edge states:** No cubes, invalid import, private cube access, missing analysis.
- **Acceptance tests:** MTG-only capability; owner authorization; cube imports preserve quantities and IDs.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.10 Cube Optimizer — `/games/mtg/cubes/[cubeId]/optimize`

- **Layout and modules:** Health score, color/archetype balance, curve, issue list, candidate swaps, change impact preview.
- **Data dependencies:** Authorized cube, ontology, recommendation model, context vectors, cube revision.
- **Interactions and mutations:** Choose optimization goal; compare candidate swaps; stage multiple changes; apply in single revision-safe transaction.
- **Required edge states:** No candidate, contradictory constraints, model mismatch, stale cube, expensive analysis.
- **Acceptance tests:** Runtime synergy influence; forced color balance; no mutation before confirmation; versioned outputs.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.11 Card Discovery Feed — `/games/[game]/discover`

- **Layout and modules:** Personalized/curated tabs; feed cards; reasons; new-set and hidden-gem modules; save/dismiss controls.
- **Data dependencies:** Public editorial feed plus private preferences where authorized.
- **Interactions and mutations:** Filter by interest; save cards; hide recommendations; follow card detail links.
- **Required edge states:** New user, no feed, stale data, unsupported personalization.
- **Acceptance tests:** Signed-out fallback; feed never claims personal preference without signal; dismiss persistence.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.12 Collection Manager — `/collection/[game]`

- **Layout and modules:** Collection KPIs; owned cards table/grid; filters; quantity/printing editor; import; wishlist; valuation.
- **Data dependencies:** Authorized inventory, printing resolver, price timestamps.
- **Interactions and mutations:** Add/remove/update quantities; bulk import preview; dedupe; filter by game; show valuation provenance.
- **Required edge states:** No cards, unresolved import rows, stale prices, concurrency conflict.
- **Acceptance tests:** Ownership isolation; import idempotency; printing-level quantities; missing prices not treated as zero.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.13 Shopping List — `/shopping-list`

- **Layout and modules:** Item rows with quantity and printing preference; seller/price comparison; estimated total; optimize and outbound buy actions.
- **Data dependencies:** Authorized list, current offers, shipping assumptions if supported, affiliate attribution.
- **Interactions and mutations:** Edit quantities; choose seller; refresh quotes; open safe external checkout; export list.
- **Required edge states:** No offers, stale quote, currency mismatch, no shipping data, seller offline.
- **Acceptance tests:** No fabricated total; external links safe; missing offer handling; ownership checks.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.14 User Dashboard — `/dashboard`

- **Layout and modules:** Greeting, game switcher, my decks/cubes, recommendation highlights, activity, saved cards, shopping alerts.
- **Data dependencies:** Authorized profile, owned resources, feed, jobs.
- **Interactions and mutations:** Navigate to latest work; dismiss modules; select preferred game; resume unfinished optimization.
- **Required edge states:** Signed out, new user, no games, partially unavailable services.
- **Acceptance tests:** No other-user data; empty state useful; cards show correct game; private cache.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

### 27.15 Admin Dashboard — `/admin`

- **Layout and modules:** System KPIs, ingestion/job queue health, game registry, model versions, errors, rollout flags, audit trail.
- **Data dependencies:** Privileged service endpoints, queue stats, model evaluations, audit logs.
- **Interactions and mutations:** Filter jobs; inspect failures; safely retry authorized jobs; compare model runs; toggle flags with confirmation.
- **Required edge states:** Partial outages, no metrics, failed job, permission denied, stale stats.
- **Acceptance tests:** Server-side RBAC; mutation audit; no secrets in payload; job retries idempotent.
- **Shared completion criteria:** page title, semantic headings, responsive layout at 320/768/1440px, skeleton, empty/error recovery, keyboard and screen-reader access, analytics with no sensitive payloads, correct auth and game scope, links validated, and a regression check against existing MTG behavior.

## 28. Testing matrix and runnable test templates

### 28.1 Test categories and ownership

| Category      | Required coverage                                                            | Run cadence          |
| ------------- | ---------------------------------------------------------------------------- | -------------------- |
| Unit          | Game registry, ID resolution, deck rules, filters, score vectors, price math | Every change         |
| Contract      | Legacy MTG DTOs, new game-aware DTOs, provider adapters                      | Every PR             |
| Integration   | DB transaction/revision, cache scoping, auth, job lifecycle, imports         | Every PR             |
| E2E           | Core card/deck/cube/user/shopping flows                                      | Every PR or gated CI |
| Visual        | 15 templates at desktop, tablet, mobile                                      | UI changes           |
| Accessibility | Axe or existing equivalent + keyboard/manual checks                          | UI changes           |
| Migration     | Up/backfill/verify and non-destructive recovery                              | Schema changes       |
| Performance   | Search, detail, optimizer, large lists, build payload                        | Before rollout       |
| Security      | IDOR, RBAC, CSRF, input validation, safe outbound URLs                       | Every API change     |
| Resilience    | Provider outage, retries, stale data, partial service failures               | Service changes      |

### 28.2 High-priority named regression scenarios

- `MTG-001`: existing MTG card ID and Scryfall identity resolve to the same logical card as baseline.
- `MTG-002`: existing card search query and filters return the same representative results and order.
- `MTG-003`: old MTG card-detail URLs, metadata, and printing selectors continue to work.
- `MTG-004`: legacy recommendation input produces unchanged baseline results with old model selected.
- `MTG-005`: price-vector update does not mutate similarity, rarity, or ontology vectors.
- `MTG-006`: a runtime cube double-strike preference changes relevant candidates only.
- `MTG-007`: requested red-to-black swap never returns illegal red candidates.
- `MTG-008`: deck import/export round-trip preserves zones and quantities.
- `MTG-009`: cube import/edit/optimizer apply preserves membership and revision history.
- `MTG-010`: queue job names, payloads, retries, and statuses remain compatible.
- `MULTI-001`: adding a synthetic game does not modify generic page source.
- `MULTI-002`: same card/provider ID in different games cannot collide.
- `MULTI-003`: search, cache, and recommendation requests cannot leak across games.
- `MULTI-004`: unsupported cube capability is absent outside MTG.
- `MULTI-005`: game-specific rules validate decks without assuming MTG mana/colors.
- `SEC-001`: another user's private deck/cube/collection cannot be read or mutated.
- `SEC-002`: unauthenticated or unprivileged admin actions are denied server-side.
- `SEC-003`: external purchase links cannot be turned into arbitrary redirects.
- `DATA-001`: migration backfill is repeatable without duplicate or lost MTG rows.
- `DATA-002`: optimistic lock rejects stale deck/cube/list updates.
- `OPS-001`: a failed background job is observable, retryable where safe, and not reported as successful.

### 28.3 Example pseudocode for adapter tests

```ts
// Illustrative only: map to the repository's existing test framework.
describe("multi-game isolation", () => {
  it("resolves legacy MTG card IDs unchanged", async () => {
    const old = await legacyMtgLookup(MTG_FIXTURE_ID);
    const next = await gameCatalog("mtg").getCard(MTG_FIXTURE_ID);
    expect(toLegacyContract(next)).toEqual(old);
  });
  it("never mixes game-scoped search results", async () => {
    const results = await searchCards({ gameId: "synthetic", query: "test" });
    expect(results.items.every((x) => x.gameId === "synthetic")).toBe(true);
  });
  it("rejects stale aggregate revisions", async () => {
    await expect(
      saveDeck({ id: DECK_ID, expectedRevision: 1, edits: [] }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
```

### 28.4 Baseline evidence protocol

Capture before/after fixture outputs and diff them with field-aware normalization: ignore timestamps and nondeterministic trace IDs, but **never** normalize away identity, game scope, rank order, quantities, prices, legality, or authorization behavior. For intentional differences, document the business reason and secure approval. Do not update snapshots solely to make CI green.

## 29. Detailed staged release and rollback plan

| Stage                 | Allowed production exposure | Entry gate                         | Rollback                       |
| --------------------- | --------------------------- | ---------------------------------- | ------------------------------ |
| 0 Audit               | No product changes          | Baseline recorded                  | Not applicable                 |
| 1 UI shell            | Internal preview only       | Visual and a11y tests              | Flag off                       |
| 2 Game registry       | MTG mapped behind adapter   | Legacy contract tests              | Legacy path switch             |
| 3 Game-aware catalog  | Internal, then small cohort | Search/card parity                 | Disable game routes            |
| 4 Recommendations     | Shadow compare first        | No critical ranking regressions    | Select legacy model            |
| 5 Deck/cube           | Internal + authorized beta  | Import/export and revision tests   | Disable new UI, preserve data  |
| 6 Collection/shopping | Beta                        | Price/ownership checks             | Disable buying UI              |
| 7 Second game         | Internal, then beta         | Synthetic-game and real-game tests | Disable game descriptor        |
| 8 Public rollout      | Gradual cohort              | Monitoring and support readiness   | Feature flags / route fallback |

For every stage specify deploy order, migrations, data verification, observability dashboards, rollback owner, maximum acceptable error budget, and post-deploy smoke tests. Feature flags must be evaluated on the server for security-sensitive capability gates. Rollback must not assume schema rollback is safe once new data exists.

## 30. Security and data governance deep dive

- Use existing authentication and role/permission framework. Enforce object-level authorization in services, not just UI.
- Separate public catalogs from private collections, decks, cubes, recommendation history, and activity.
- Validate all game slugs, IDs, sort fields, filters, import payloads, and outbound URLs.
- Protect imports from oversized payloads, malformed data, formula injection in exports, and resource exhaustion.
- Prevent SSRF through provider URLs and image URLs; allowlist trusted sources or proxy according to existing policy.
- Ensure rate limiting for search, recommendation, import, job creation, and admin retries.
- Sanitize any user-generated deck/cube descriptions and editorial content before rendering.
- Treat price, affiliate, and inventory source data as untrusted and timestamped.
- Log operational identifiers but avoid raw private deck lists or personal data in general-purpose analytics.
- Provide user data deletion/export consistent with existing legal and retention requirements.
- Never make public cards or search unavailable because a nonessential analytics provider fails.

## 31. Ingestion, queues, and recommendation lifecycle

Define versioned job payloads with explicit game scope for new jobs; legacy MTG payloads must remain decodable. Job producers must set idempotency keys and bounded retry policies. Ingestion should distinguish `discovered`, `parsed`, `normalized`, `indexed`, `embedded`, `scored`, and `published` stages, while retaining existing job type names if changing them would break workers. Partial failures should be isolated to a game and set/source partition. Support replay by set, game, date range, card subset, or model version. Expose queue age, pending/running/completed/failed counts, retry attempts, throughput, and dead-letter causes. Recalculation triggered by ontology changes should target only dependent derived features, not unrelated price vectors or all embeddings.

## 32. Price and commerce behavior contracts

All prices require currency, source, observed-at timestamp, and optional condition/printing/finish. Distinguish market price from actual purchasable offer. Display unavailable or stale instead of zero. Shopping optimization must state whether it includes shipping, taxes, seller minimums, and availability; if those data are missing, show an explicitly partial estimate. Allow affiliate links initially without assuming a native cart exists. Preserve attribution disclosures and safe external navigation. Do not introduce native payment flows, seller balances, or order state machines without a separate reviewed specification.

## 33. Analytics and operational event taxonomy

Use privacy-conscious events such as `game_selected`, `card_search_submitted`, `card_detail_viewed`, `recommendation_requested`, `recommendation_result_selected`, `deck_optimization_started`, `deck_change_applied`, `cube_optimization_started`, `collection_import_completed`, `shopping_list_updated`, `outbound_purchase_clicked`, and `job_failed`. Common fields: event version, game ID, anonymized session/user key where permitted, feature flag variant, request ID, and result status. Avoid emitting private card lists, auth tokens, personal names, or payment details. Define dashboards for activation, recommendation usefulness, card-to-purchase click-through, deck/cube completion, search zero-results, provider failures, and p95 latency. Metrics must be broken down by game so one game cannot hide another's failures.

## 34. New-game onboarding: detailed checklist

1. Document the game's terminology, resource system, card types, sets, printings, deck zones, deck size/limits, formats, legality, and unique mechanics.
2. Confirm lawful and reliable catalog/image/price sources and their attribution/licensing requirements.
3. Add stable game descriptor, slug, branding tokens, and capability flags.
4. Implement provider ingestion mapping and canonical card/printing identity.
5. Implement search field definitions and card display view models.
6. Implement deck rule adapter and representative valid/invalid fixtures if decks are supported.
7. Implement recommendation candidate retrieval and scoring adapter only for supported goals.
8. Add optional price and shopping providers with staleness handling.
9. Validate every shared page with missing/unsupported mechanics and artwork.
10. Run cross-game isolation, auth, import, caching, and API contract tests.
11. Populate content and SEO metadata only from verified game data.
12. Enable internal preview, beta cohort, then public exposure with monitoring and rollback.

**Definition of low-friction onboarding:** no database table per new game unless required by exceptional mechanics; no copy-paste page templates; no hard-coded game conditionals in shared navigation; no duplicate auth, shopping, or collection systems; no changes to existing MTG primary keys; all capabilities discoverable through registry configuration.

## 35. Deliverable manifest and agent reporting format

At each milestone, return a structured report containing: objective; existing behavior examined; decisions and deviations; exact files changed; migrations; test commands and results; screenshots/visual diffs where available; performance impact; accessibility results; security review; known risks; rollback instructions; next milestone. Separate `implemented`, `stubbed`, `deferred`, and `blocked` work. Never claim a mock-only page is fully implemented. Do not silently create placeholder functionality.

### Recommended coding-agent kickoff prompt

> Read the full TCGRec specification including Part II. This is an existing Next.js MTG application. **Do not begin feature implementation yet.** Inventory actual routes, modules, database, APIs, queues, recommendation vectors, decks/cubes, auth, components, and tests. Establish reproducible baseline builds and regression fixtures; add characterization tests without changing user-visible behavior. Produce `/docs/tcgrec/` inventory, route map, contract map, architecture decisions, migration proposal, and prioritized vertical slices. Identify contradictions between this specification and the repository and recommend compatibility-preserving resolutions. Stop after Milestone 0 and provide evidence and test results for approval.

---

**Final invariant:** Existing MTG behavior remains correct and accessible while TCGRec gains independent, testable, game-aware capabilities that can be enabled gradually. A new TCG must plug into shared infrastructure without rewriting the platform or corrupting existing MTG data.
