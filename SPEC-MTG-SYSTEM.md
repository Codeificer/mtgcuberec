# MTG Card Replacement & Cube Optimization System
## Product & Technical Specification (v1.0)

**Version:** 1.0  
**Status:** Approved Specification  
**Initial Focus:** MTG Cubes  
**Key Architecture Goal:** Explainable scoring, composable change vectors, incremental new-set ingestion, and strict service boundary isolation.

---

## 1. Executive Summary

The **MTG Card Replacement & Cube Optimization System** is a persistent, explainable engine and service platform that analyzes every unique Magic: The Gathering Oracle card, identifies functionally similar cards, scores possible 1-for-1 replacements, and provides context-aware recommendations for individual cards and complete cubes.

Unlike naive scoring systems or black-box embeddings, the system distinguishes same-color upgrades from cross-color alternatives and supports multi-objective optimization vectors (e.g., raw power, budget/price ceilings, creature type/mechanic themes, color balance, and collection constraints).

### Key Architectural Invariants
1. **Incremental $O(N \times K)$ Ingestion:** New card sets are parsed, embedded, indexed, and evaluated only against plausible candidate neighbors ($K$) and affected historical cards. No full corpus retraining ($O(N^2)$) is required.
2. **Decoupled Architecture:** Card-level semantic parsing and atomic pair comparisons are stored independently from runtime scoring formulas and cube-specific context.
3. **Strict Service Boundary:** The engine runs as an independent backend service (`mtg-api` + worker pool) accessed via a versioned HTTP REST/OpenAPI contract, consumed by `core-rec` and third-party sites via a typed client package (`@repo/mtg-api-client`).
4. **Human-in-the-Loop Operations:** Every manual intervention (reviewing uncertain comparisons, correcting semantic parses, tuning scoring weights, resolving new mechanics) has a dedicated Web UI; no database edits or CLI scripts are required for regular operations.
5. **Full Explainability:** Recommendations are backed by auditable, atomic dimensions (mana efficiency, effect magnitude, speed, target flexibility, drawbacks, price delta, and theme alignment).

---

## 2. Core Product Requirements

- **Full Corpus Coverage:** Score every unique Oracle card in MTG history, not just newly released cards.
- **Ranked Replacement Candidates:** Maintain precomputed same-color and cross-color candidate rankings for every card.
- **Complete Cube & Deck Swaps:** Evaluate full cube lists (e.g., 360/540/720 cards) and recommend 1-for-1 swaps balancing power, curve, color ratios, budget, and archetype synergy.
- **Multi-Vector Configuration:** Support custom user/admin weightings across power, price, theme, color constraints, and accessibility.
- **Incremental Processing:** New set releases execute in worker queues, updating only new edges and affected historical card rankings.
- **Deterministic & Auditable:** All scores trace back to specific ontology versions, parser versions, scoring profiles, and human overrides.
- **Zero-Code Human Admin:** UI workflows for review queues, semantic inspections, mechanic corrections, scoring presets, and evaluation benchmarks.

---

## 3. Product Concepts & Classification

### 3.1 Replacement Classifications

Each directional pair relationship $A \rightarrow B$ ($B$ replaces $A$) is classified into one of:
- **`STRICT UPGRADE`:** $B$ is strictly no worse on any relevant gameplay dimension and strictly better on at least one (e.g., *Shock* $\rightarrow$ *Lightning Bolt*, *Cancel* $\rightarrow$ *Counterspell*).
- **`NEAR-STRICT UPGRADE`:** $B$ is functionally superior in standard gameplay, but rare corner cases or fringe interactions prevent an absolute mathematical claim (e.g., creature type nuances, fringe non-basic land drawbacks).
- **`ROLE UPGRADE`:** $B$ fulfills the same primary role more effectively but introduces a distinct, meaningful tradeoff (e.g., mana cost vs. additional utility, sorcery vs. instant with extra effects).
- **`SIMILAR / NOT AN UPGRADE`:** Cards share functional roles or mechanics, but $B$ is not a clear improvement over $A$ (sidegrades, lateral alternatives).
- **`UNSURE / NEEDS REVIEW`:** Automated parsing or confidence falls below threshold ($\tau_{conf}$), routing the pair to the human review queue.

### 3.2 Replacement Modes
- **Same-Color Ranking:** Filters candidates strictly matching or compatible with the source card's color/identity requirements without altering deck color balance.
- **Cross-Color Ranking:** Identifies cards fulfilling the same functional role in other colors (e.g., *Swords to Plowshares* as a replacement for *Infernal Grasp*), applying a configurable color-shift penalty.
- **Directed Color Replacement:** Hard-filtered candidate selection targeting specific color shifts (e.g., swapping a Red removal spell specifically for a Black removal spell to rebalance cube colors).

### 3.3 Composable Change Vectors
Recommendations are multi-objective combinations of independent vector modules:
1. **Power & Efficiency:** Mana value vs. effect magnitude, speed (instant vs. sorcery), reliability, stats.
2. **Color Policy & Balance:** Same-color lock, cross-color willingness, or targeted color shifts.
3. **Price & Budget:** Lowest legal printing price, per-card price ceiling, total cube budget delta, and improvement-per-dollar ratios.
4. **Theme & Flavor:** Creature types (e.g., Goblins, Elves), mechanical archetypes (+1/+1 counters, Flashback, Madness), setting/plane flavor, and custom tags.
5. **Complexity & Accessibility (Future-ready):** Word count, rules complexity, keyword density.
6. **Rarity & Legality Constraints:** Rarity caps (Pauper/Peasant cube compatibility), format legality.

---

## 4. Semantic Card Representation & Effect Ontology

### 4.1 Card Identity & Storage
- **Canonical Gameplay Identity:** Identified by Scryfall `oracle_id`. Gameplay logic operates strictly at the Oracle level.
- **Printing & Market Data:** Stored in separate relational tables linked by `oracle_id` (supporting time-stamped price snapshots across finishes, sets, and editions).

### 4.2 Effect Ontology (v1.0)
Normalized gameplay semantics extract structured effect primitives:

```yaml
Card: Shock
ManaCost: "{R}"
ManaValue: 1
TypeLine: "Instant"
Effects:
  - Primitive: DAMAGE
    Amount: 2
    Targets:
      - Class: ANY_TARGET
        Subsets: [CREATURE, PLAYER, PLANESWALKER, BATTLE]
    Timing: INSTANT
    Conditions: []
    AdditionalCosts: []
```

#### Core Effect Primitives
- `DAMAGE`, `DESTROY`, `EXILE`, `COUNTER`, `DRAW`, `DISCARD`, `MILL`
- `LIFE_GAIN`, `LIFE_LOSS`, `PUMP`, `DEBUFF`, `BOUNCE`, `TAP`, `UNTAP`
- `RAMP`, `MANA`, `TUTOR`, `REANIMATE`, `TOKEN_CREATE`, `COPY`, `SACRIFICE`
- `PROTECTION`, `PREVENT_DAMAGE`, `GRANT_KEYWORD`, `ADD_COUNTER`, `REMOVE_COUNTER`, `CONTROL_CHANGE`

#### Target Class Hierarchy
The target ontology models relational containment:
$$\text{ANY\_TARGET} \supset \text{PERMANENT} \supset \text{CREATURE\_OR\_PLANESWALKER} \supset \text{CREATURE}$$

#### Mana Cost Partial Ordering
Mana comparisons preserve colored pips, hybrid, Phyrexian, and alternate costs:
- $\{R\} < \{1\}\{R\}$ (Strictly cheaper)
- $\{R\}\{R\} \not\le \{1\}\{R\}$ (Incomparable / context-dependent)

---

## 5. Pair Analysis, Retrieval & Scoring Architecture

```
All Oracle Cards
   │
   ▼
[ Semantic Parser ] ──► [ Card Semantics (Machine + Override) ]
   │
   ▼
[ Embedding Model ] ──► [ pgvector HNSW Index ]
   │
   ▼
[ Candidate Retrieval (Top-K ANN + Compatibility Filter) ]
   │
   ▼
[ Pair Analysis Engine ] ◄──► [ Optional LLM Judge for Ambiguous Pairs ]
   │
   ▼
[ Directional Replacement Edges (Atomic Dimensions & Scores) ]
   │
   ▼
[ Runtime Scoring / Cube Optimizer ] ──► [ Versioned API / Consumers ]
```

### 5.1 Pipeline Stages
1. **Candidate Generation (ANN):** Generates embeddings from structured card semantics. Queries a vector index (pgvector HNSW) to retrieve top $K$ ($K \approx 50$) plausible candidates, filtered by broad type, effect family, and mana range.
2. **Pair Semantic Analysis:** Deterministically computes atomic comparison dimensions ($A \leftrightarrow B$):
   - Functional similarity score $[0, 100]$
   - Mana efficiency delta & pip flexibility
   - Effect magnitude delta (e.g., +1 damage, +1 card drawn)
   - Target flexibility delta
   - Speed / timing advantage (e.g., Instant vs. Sorcery)
   - Conditions, drawbacks, and additional costs
   - Permanent stats (power/toughness) and evergreen keyword delta
   - Confidence score $[0.0, 1.0]$
3. **Directional Scoring:** Evaluates $A \rightarrow B$ and $B \rightarrow A$ independently from atomic metrics.
4. **Runtime Multi-Objective Scoring:** Combines pair metrics with request-time vector weights and cube context without modifying base pair records.

---

## 6. Monorepo Architecture & Service Boundaries

```
core-rec-monorepo/
├── apps/
│   ├── core-rec/              # Existing Next.js consumer web application
│   ├── mtg-admin/             # Next.js human-review, mechanic & scoring admin UI
│   └── mtg-api/               # Fastify/Hono standalone HTTP REST API service
├── workers/
│   └── mtg-analysis-worker/   # Background processing (ingestion, vector ANN, pair scoring)
└── packages/
    ├── mtg-api-client/        # Isomorphic typed SDK used by core-rec & external clients
    ├── mtg-domain/            # Core business logic, ontology & change-vector modules
    ├── mtg-scoring/           # Deterministic pair comparison & ranking algorithms
    ├── mtg-db/                # Prisma/pgvector schema, migrations & data access
    └── mtg-types/             # Shared TypeScript interfaces & OpenAPI contracts
```

### 6.1 Service Boundary Rules
- **No Direct Engine Imports:** `core-rec` and consumer apps interact with MTG Analysis strictly via `@repo/mtg-api-client` or versioned HTTP endpoints.
- **Database Isolation:** Analysis tables (`card_semantics`, `pair_analysis`, `replacement_edges`, `cube_projects`, `review_items`) belong exclusively to `mtg-api` and `mtg-analysis-worker`.
- **Independent Scaling & Deployments:** The heavy analysis workers scale independently from the low-latency API and web frontends. Worker jobs execute asynchronously via job queues (BullMQ/Redis or PostgreSQL-backed queues).

---

## 7. Versioned API Contracts (`/v1`)

### 7.1 Public Read & Query Endpoints
- `GET /v1/cards/{oracle_id}` — Get canonical card metadata, semantics, and tags.
- `GET /v1/cards/{oracle_id}/replacements` — Query ranked replacements with vector parameters (`same_color=true`, `power_weight=1.0`, `budget_max=15.00`, `theme=goblins`).
- `GET /v1/cards/{oracle_id}/replaces` — Query cards that this card can replace.
- `POST /v1/replacements/query` — Advanced replacement query with runtime cube context and hard color filters.

### 7.2 Cube & Deck Analysis Endpoints
- `POST /v1/analyses/cube` — Submit asynchronous cube optimization job (accepts card list, locked cards, required cards, target budget, theme weights). Returns `analysis_id` with `202 Accepted`.
- `GET /v1/analyses/{analysis_id}` — Retrieve cube analysis status and progress.
- `GET /v1/analyses/{analysis_id}/recommendations` — Fetch proposed 1-for-1 swaps with multidimensional explanations.
- `POST /v1/analyses/{analysis_id}/decisions` — Accept, reject, or pin proposed swaps and trigger re-optimization.

### 7.3 Admin & Pipeline Endpoints
- `POST /v1/admin/scryfall/sync` — Trigger Scryfall bulk synchronization and diffing.
- `POST /v1/admin/sets/{set_code}/ingest` — Ingest new set release incrementally.
- `POST /v1/admin/ontology/effects` — Add or modify effect ontology definitions.
- `POST /v1/admin/evaluations/run` — Execute evaluation benchmark comparison between scoring versions.

---

## 8. Human-in-the-Loop & Admin Workflows

| Admin Interface | Primary Capabilities |
| :--- | :--- |
| **Review Queue** | Side-by-side card comparison for low-confidence pairs ($\tau_{conf} < 0.85$); one-click classification override (Strict, Near-Strict, Role, Not Upgrade); structured tagging of disagreement reason. |
| **Semantic Inspector** | Inspect machine-parsed card ASTs vs. human overrides; visual rule editor for effects, targets, and costs; targeted re-parsing trigger. |
| **Mechanics Manager** | Identify unparsed/new keywords from new sets; assign effect mappings and target rules; bulk re-process affected cards. |
| **Scoring Configurator** | Interactive sliders for change-vector weights; real-time preview of ranking diffs on benchmark sets; versioned configuration publishing. |
| **Evaluation Lab** | Run candidate scoring algorithms against human-labeled benchmark cards; track regression vs. improvement metrics before production promotion. |

---

## 9. Verification & Acceptance Criteria

1. **Deterministic Upgrades:** Verified against canonical pairs (e.g., *Shock* $\rightarrow$ *Lightning Bolt* classified as `STRICT UPGRADE` with score $\ge 98$).
2. **Color Filtering:** Requests with `same_color_only=true` exclude cross-color options; targeted color shifts ($R \rightarrow B$) return only eligible Black candidates.
3. **Incremental Ingestion:** New set addition executes in $< 60$ seconds, creating bidirectional candidate edges without full-corpus re-runs.
4. **Multi-Objective Cube Swaps:** Submitting a 360-card cube with budget constraint ($\le \$50$ total addition) successfully suppresses expensive upgrades in favor of budget-optimal role upgrades.
5. **Zero-Code Operation:** All overrides, reviews, and scoring weight adjustments can be executed end-to-end via the Admin UI.
