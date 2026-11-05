# Versioned Scoring Strategies and Validation Comparison

**Document status:** Implementation-ready draft  
**Feature:** Replacement-scoring strategies and validation A/B comparison  
**Proposed version:** 1.0  
**Last updated:** October 7, 2026  
**Primary UI:** `http://localhost:4002/validation`  
**Primary services:** `apps/mtg-admin`, `apps/mtg-api`, `workers/mtg-analysis-worker`, `packages/mtg-scoring`, `packages/mtg-db`

---

## 1. Purpose

Create a versioned strategy system for card-replacement scoring, following the registry pattern already used by the strategies under `core-rec/lib/strategies`.

An administrator must be able to select two or more scoring strategies on the validation page, run every case in a selected validation set against the same frozen inputs, and compare the strategies for measurable improvements or regressions in quality.

The system must minimize compute and external data access. Existing cards, card semantics, pair analyses, and prior strategy results must be reused whenever their versioned inputs are still valid. Running a validation comparison must never trigger a Scryfall bulk sync or repull card data merely to rescore an existing pair.

This specification covers:

1. The scoring-strategy contract and registry.
2. Immutable strategy and configuration versioning.
3. Validation dataset synchronization.
4. Batch evaluation and result caching.
5. Quality metrics and pair-level comparison.
6. Changes to `localhost:4002/validation`.
7. The worker, API, persistence, testing, and rollout requirements.

---

## 2. Current-State Assessment

### 2.1 Reusable foundations

The repository already contains useful pieces:

- `core-rec/lib/strategies/meta.ts` defines stable versioned keys, families, labels, versions, and strategy types.
- Registry modules such as `core-rec/lib/strategies/replacement-strategies/index.ts` provide `list...Strategies()` and `resolve...Strategy()` functions.
- `packages/mtg-scoring` contains a deterministic `scoreReplacement()` engine and vector modules.
- `PairAnalysis` stores reusable, direction-independent comparison facts and directional atomic dimensions.
- `ReplacementEdge` stores the currently materialized production score for a source/candidate pair.
- `EvaluationDataset`, `EvaluationCase`, and `EvaluationRun` tables exist, although the execution workflow is incomplete.
- `apps/mtg-admin/src/app/validation` loads static and CSV validation sets and displays live scores and ranks.
- The validation page can enqueue `analyze_pair` and `recalculate_rankings` jobs.

### 2.2 Problems this feature must correct

The implementation must account for the following current limitations:

1. Scoring formulas are split between `packages/mtg-scoring`, `packages/mtg-domain`, and hardcoded SQL in `workers/mtg-analysis-worker/src/processors/ranking.ts`.
2. The SQL ranking processor does not execute a selected active scoring profile and writes a constant scoring version.
3. The current vector registry is keyed only by vector ID; its declared vector version is not used for implementation dispatch.
4. The validation page makes repeated browser-to-API requests for every case instead of creating one reproducible server-side run.
5. The current live check reads mutable `ReplacementEdge` rows. It cannot compare several strategies over the same input snapshot.
6. `ReplacementEdge` is unique by source and candidate, so one strategy overwrites another. It must not be used as storage for historical A/B results.
7. `evaluation_run` jobs are created by the API but no worker processor is registered for that job type.
8. The existing comparison endpoint returns placeholder zero counts.
9. Validation-set card names are repeatedly resolved. Their Oracle IDs and resolution status are not persisted as a dataset snapshot.
10. Request-level scoring profiles are accepted in some API contracts but are not consistently executed.

### 2.3 Required architectural correction

The system must separate these concerns:

```text
External card ingestion (expensive, infrequent)
        |
        v
Canonical Card + CardSemantics records
        |
        v
PairAnalysis facts (expensive, reusable)
        |
        +-------------------------------+
        |                               |
        v                               v
Scoring Strategy A                Scoring Strategy B
(cheap, deterministic)           (cheap, deterministic)
        |                               |
        +---------------+---------------+
                        v
              Evaluation comparison
```

Card ingestion, semantic parsing, embeddings, and pair analysis are facts-producing stages. A scoring strategy consumes those facts but may not retrieve or mutate them.

---

## 3. Goals and Success Criteria

### 3.1 Functional goals

**SSV-G-001** — Define a code-based, versioned replacement-scoring strategy registry similar to the core-rec registries.

**SSV-G-002** — Allow an administrator to select at least two registered strategies and one baseline on `/validation`.

**SSV-G-003** — Execute all selected strategies against the exact same dataset snapshot, candidate universe, thresholds, and pair-analysis inputs.

**SSV-G-004** — Persist run summaries and case-level outputs so results remain inspectable after code, data, or active-production strategy changes.

**SSV-G-005** — Report ranking quality, classification quality, negative-example safety, coverage, performance, and cache utilization.

**SSV-G-006** — Show exactly which validation cases improved, regressed, or remained unchanged between any two selected strategies.

**SSV-G-007** — Reuse existing database records and cached strategy results whenever all versioned inputs match.

**SSV-G-008** — Preserve a safe migration path from the current production scoring behavior.

### 3.2 Performance goals

- A repeated run with the same dataset snapshot and strategy fingerprints should be at least 90% score-cache hits.
- A validation run must load card and pair data in batches, not issue one database query per case or candidate.
- Multiple strategies in the same run must share one hydrated input snapshot in memory.
- No evaluation run may invoke Scryfall APIs, Scryfall bulk sync, embedding generation, or semantic parsing unless a separate explicit preparation operation determines required facts are missing.
- The UI must make one run-submission request and poll one run resource rather than issuing per-case replacement requests.

### 3.3 Quality goals

- Every comparison uses the intersection of cases with valid inputs for both variants when calculating deltas.
- Coverage differences are reported separately so a strategy cannot appear better by skipping difficult cases.
- Each metric includes its numerator, denominator, and evaluated case population.
- Results are deterministic for the same dataset hash, strategy fingerprint, input fingerprint, and thresholds.

---

## 4. Non-Goals

The first release will not:

- Train a machine-learning model.
- Automatically alter strategy code or weights based on evaluation results.
- Automatically promote a candidate strategy to production.
- Compare candidate-discovery or embedding-retrieval algorithms. The candidate universe is frozen so the run isolates scoring quality.
- Replace `PairAnalysis` generation.
- Store multiple production rankings in `ReplacementEdge`; historical evaluation results use separate tables.
- Fetch missing cards directly from Scryfall during an evaluation.
- Treat a composite quality index as the sole promotion criterion.
- Allow arbitrary uploaded executable strategy code.

---

## 5. Product and Technical Decisions

| Decision | Requirement |
|---|---|
| Strategy implementation | Strategies are versioned TypeScript modules registered in `@repo/mtg-scoring`. |
| Strategy identity | A strategy has an immutable key such as `replacement-vector-v1`. Formula changes require a new key/version. |
| Configuration identity | Runtime configuration is validated and hashed. Strategy key plus configuration hash forms the effective strategy fingerprint. |
| Input isolation | Strategies are pure and receive complete read-only input. They may not query the DB, call the network, read environment variables, or use current time/randomness. |
| Evaluation storage | Evaluation outputs are stored separately from `ReplacementEdge`. |
| Candidate universe | All variants in a run score the same candidates derived from reusable `PairAnalysis` rows. |
| Production rows | `ReplacementEdge` remains the materialized output for the active production strategy only. |
| Missing inputs | Missing cards and pair analyses are reported. Preparation is explicit and queues only missing/stale work. |
| Data source | Canonical `Card`, `CardSemantics`, and `PairAnalysis` rows are authoritative. No validation scoring path repulls card data. |
| Comparison | One run may contain 2–10 variants. One variant is designated the baseline. |
| Resolution behavior | Evaluation APIs fail on an unknown strategy key. They must not silently fall back to a default strategy. |
| Immutability | Completed runs and case results are immutable. A rerun creates or reuses a separately identified run. |
| Explainability | Each outcome includes component scores, classification, confidence, reasons, and diagnostics. |

---

## 6. Terminology

- **Strategy family:** A conceptual scoring approach across versions, such as `replacement-vector`.
- **Strategy key:** An immutable registered implementation, such as `replacement-vector-v1`.
- **Strategy variant:** A strategy key plus validated configuration used in one evaluation run.
- **Strategy fingerprint:** A deterministic hash of strategy key, input contract version, and canonical configuration.
- **Input fingerprint:** A deterministic hash of every fact that can affect scoring for a source/candidate direction.
- **Dataset snapshot:** An immutable set of resolved cases identified by a content hash.
- **Candidate universe:** The fixed candidates scored for each source card in a run.
- **Labeled pair:** The expected source and candidate pair from a validation case.
- **Preparation:** Resolving cards and generating only missing/stale reusable pair facts.
- **Evaluation:** Applying strategies to existing facts; evaluation itself performs no card ingestion or pair analysis.

---

## 7. Scoring Strategy Framework

### 7.1 Location

Add the strategy framework under:

```text
packages/mtg-scoring/src/strategies/
├── types.ts
├── meta.ts
├── registry.ts
├── replacement-vector-v1.ts
├── replacement-legacy-ranking-v1.ts
└── index.ts
```

Do not import scoring strategies from `core-rec`; that would violate the analysis service boundary. Reuse the pattern, not the package dependency. Shared metadata may later move to a neutral package if desired.

### 7.2 Metadata contract

```ts
export type ScoringStrategyMeta = {
  key: string;                 // replacement-vector-v1
  family: string;              // replacement-vector
  version: string;             // v1
  label: string;
  description: string;
  strategyType: "replacement-scoring";
  inputContractVersion: "replacement-scoring-input-v1";
  outputContractVersion: "replacement-scoring-output-v1";
  createdAt: string;
  updatedAt: string;
  deprecated?: boolean;
};
```

The registry must reject duplicate keys at module initialization. Metadata dates and version strings are descriptive; `key` is the persisted identity.

### 7.3 Input contract

```ts
export type ScoringCardSnapshot = {
  oracleId: string;
  name: string;
  manaCost: string | null;
  manaValue: number;
  colors: readonly string[];
  colorIdentity: readonly string[];
  typeLine: string;
  oracleText: string;
  power: string | null;
  toughness: string | null;
  keywords: readonly string[];
  dataVersion: string;
  priceUsd: number | null;
  priceSnapshotId: string | null;
};

export type DirectionalPairSnapshot = {
  pairAnalysisId: string;
  sourceOracleId: string;
  candidateOracleId: string;
  dimensions: PairAnalysisDimensions;
  parserVersion: string;
  analysisVersion: string;
  modelVersion: string | null;
  analyzedAt: string;
};

export type ReplacementScoringInputV1 = {
  source: Readonly<ScoringCardSnapshot>;
  candidate: Readonly<ScoringCardSnapshot>;
  pair: Readonly<DirectionalPairSnapshot>;
  runtimeContext: Readonly<RuntimeCubeContext> | null;
};
```

Validation runs in this specification pass `runtimeContext: null`. The field remains in the contract so the same strategy can later be used by cube optimization.

### 7.4 Output contract

```ts
export type ReplacementScoringOutputV1 = {
  eligible: boolean;
  exclusionCodes: string[];
  scores: {
    replacement: number;
    sameColor: number;
    crossColor: number;
    power: number;
    budget: number | null;
    theme: number | null;
  };
  classification:
    | "STRICT_UPGRADE"
    | "NEAR_STRICT_UPGRADE"
    | "ROLE_UPGRADE"
    | "SIMILAR"
    | "UNSURE";
  confidence: number;
  reason: ReplacementReason;
  components: Array<{
    key: string;
    version: string;
    rawValue: number | string | boolean | null;
    contribution: number;
    explanation: string;
  }>;
  diagnostics: Record<string, unknown>;
};
```

All numeric scores must be finite. Scores exposed as 0–100 must be clamped to that range. An ineligible result remains a persisted result and receives no rank.

### 7.5 Strategy module contract

```ts
export interface ReplacementScoringStrategy<TConfig> {
  readonly meta: ScoringStrategyMeta;
  readonly configSchema: z.ZodType<TConfig>;
  readonly defaultConfig: Readonly<TConfig>;
  score(
    input: Readonly<ReplacementScoringInputV1>,
    config: Readonly<TConfig>,
  ): ReplacementScoringOutputV1;
}
```

Required behavior:

- `score()` is synchronous, deterministic, and side-effect free.
- The orchestrator parses configuration once before scoring cases.
- Inputs and default configuration are deep-frozen in tests.
- A strategy must not mutate arrays or nested objects.
- A strategy must return structured explanations; logs are not an output contract.
- Exceptions are captured as case-level strategy errors and do not erase results from other variants.

### 7.6 Registry contract

```ts
listReplacementScoringStrategies(): ScoringStrategyDescriptor[]
getReplacementScoringStrategy(key: string): ReplacementScoringStrategy<unknown> | undefined
requireReplacementScoringStrategy(key: string): ReplacementScoringStrategy<unknown>
```

`requireReplacementScoringStrategy()` must throw a typed `UNKNOWN_SCORING_STRATEGY` error. Evaluation and production job processors use the strict resolver.

### 7.7 Initial registered strategies

The first implementation must include:

1. **`replacement-legacy-ranking-v1`**
   - Reproduces the current `ranking.ts` SQL behavior exactly.
   - Exists only as a trustworthy historical baseline.
   - Its parity suite compares TypeScript results with the current SQL expressions.

2. **`replacement-vector-v1`**
   - Wraps the existing `scoreReplacement()` behavior in the new strategy contract.
   - Moves all defaults into one validated config object.
   - Records each vector contribution and classification reason.

Do not silently call one implementation from the other. Their differences must remain visible in the comparison UI.

### 7.8 Versioning rules

1. Never modify scoring behavior behind an existing strategy key after it has produced a persisted run.
2. Bug fixes that change any score, eligibility decision, classification, or tie-break create a new versioned key.
3. Documentation-only changes may update `updatedAt` without changing the key.
4. Configuration changes do not require a new strategy key, but they create a different configuration hash and strategy fingerprint.
5. The effective fingerprint is:

```text
SHA-256(
  strategyKey + "\n" +
  inputContractVersion + "\n" +
  canonicalJson(validatedConfig)
)
```

6. Canonical JSON recursively sorts object keys and preserves array order.
7. Persist the strategy key, full validated configuration, configuration hash, and effective fingerprint with every variant result.

---

## 8. Validation Dataset Model

### 8.1 Dataset sources

The current sources remain supported:

- Inline `TRAINING_SET_1`.
- CSV files under `apps/mtg-admin/src/data/validation`.

The admin application continues parsing those files, but it must synchronize a normalized snapshot to the API before running an evaluation.

### 8.2 Stable dataset identity

Each set receives:

- `externalKey`, using the current UI key such as `set-1` or `csv-2`.
- `label`.
- `schemaVersion`, initially `validation-dataset-v1`.
- `contentHash`, calculated from canonical normalized cases, not file timestamps.
- `sourceType`: `INLINE`, `CSV`, or `MANUAL`.

If an `externalKey` already exists with the same content hash, synchronization returns the existing snapshot. If its contents changed, create a new immutable dataset revision or snapshot; do not mutate cases used by completed runs.

### 8.3 Case contract

```ts
export type ValidationCaseV1 = {
  externalCaseKey: string;       // stable within the dataset
  sourceName: string;
  candidateName: string;
  sourceOracleId?: string;
  candidateOracleId?: string;
  expectedLabel:
    | "strict"
    | "strict_with_type_caveat"
    | "strict_contextual"
    | "near_strict"
    | "equivalent_reference"
    | "not_strict_reference";
  includeInStrictTraining: boolean;
  expectedClassificationSet: string[];
  relevanceGrade: 0 | 1 | 2 | 3;
  notes?: string;
  metadata: Record<string, unknown>;
};
```

Default relevance grades:

| Label | Grade | Ranking expectation |
|---|---:|---|
| `strict` | 3 | Expected candidate should rank highly. |
| `strict_with_type_caveat` | 2 | Expected candidate should rank, with classification caveat. |
| `strict_contextual` | 2 | Expected candidate is relevant but may not be universally strict. |
| `near_strict` | 1 | Expected candidate should be discoverable; lower rank is acceptable. |
| `equivalent_reference` | 0 | May be similar, but must not be called a strict upgrade. |
| `not_strict_reference` | 0 | Must not be called an upgrade. |

The original CSV classification value must be retained in `metadata.rawClassification`. Do not repeat the current lossy behavior that maps every non-strict CSV row to `near_strict` without retaining its original meaning.

### 8.4 Card resolution

Dataset synchronization resolves names in one batched database operation:

1. Normalize whitespace and case for lookup only.
2. Prefer an exact canonical card-name match.
3. Support exact front-face names for double-faced cards using existing canonical aliases if available.
4. Never choose a fuzzy match silently.
5. Store `RESOLVED`, `AMBIGUOUS`, or `NOT_FOUND` plus candidate matches.
6. Persist resolved Oracle IDs with the immutable dataset snapshot.

Unresolved cases remain visible and count against input coverage. The operator may fix the source data and create a new dataset snapshot.

---

## 9. Persistence Model

The following is a logical Prisma design. Exact relation names may follow repository conventions, but all fields and uniqueness guarantees are required.

### 9.1 Extend datasets and cases

```prisma
model EvaluationDataset {
  id            String   @id @default(cuid())
  externalKey   String?
  revision      Int      @default(1)
  name          String
  description   String?
  sourceType    String   @default("MANUAL")
  schemaVersion String   @default("validation-dataset-v1")
  contentHash   String
  createdById   String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  cases         EvaluationCase[]
  runs          EvaluationRun[]

  @@unique([externalKey, revision])
  @@unique([externalKey, contentHash])
}

model EvaluationCase {
  id                        String   @id @default(cuid())
  datasetId                 String
  externalCaseKey           String
  caseType                   String   @default("replacement")
  sourceName                 String
  candidateName              String
  sourceOracleId             String?
  candidateOracleId          String?
  resolutionStatus           String
  expectedLabel              String
  expectedClassificationSet  String[]
  relevanceGrade             Int
  includeInStrictTraining     Boolean  @default(false)
  metadata                    Json
  notes                       String?
  createdAt                   DateTime @default(now())

  dataset EvaluationDataset @relation(fields: [datasetId], references: [id], onDelete: Cascade)

  @@unique([datasetId, externalCaseKey])
  @@index([datasetId, resolutionStatus])
  @@index([sourceOracleId])
}
```

Existing evaluation rows must be migrated without data loss. Old nullable fields may remain temporarily during rollout, then be removed after the new UI no longer reads them.

### 9.2 Evaluation run

```prisma
model EvaluationRun {
  id                    String   @id @default(cuid())
  datasetId             String
  datasetContentHash    String
  status                String   @default("PENDING")
  mode                  String   @default("RANKING") // RANKING | PAIR_ONLY
  baselineVariantKey    String
  requestHash           String
  thresholds            Json
  candidateUniverseHash String?
  inputSummary          Json?
  comparisonSummary     Json?
  progress              Int      @default(0)
  errorMessage          String?
  startedAt             DateTime?
  completedAt           DateTime?
  createdAt             DateTime @default(now())

  dataset EvaluationDataset       @relation(fields: [datasetId], references: [id], onDelete: Restrict)
  variants EvaluationVariantResult[]

  @@index([datasetId, createdAt])
  @@index([status])
  @@index([requestHash])
}
```

`requestHash` covers dataset content hash, ordered variant fingerprints, baseline key, mode, thresholds, and candidate-universe policy. A completed matching run may be returned instead of recomputed unless `forceRecompute` is true.

### 9.3 Variant and case results

```prisma
model EvaluationVariantResult {
  id                    String   @id @default(cuid())
  runId                 String
  variantKey            String
  strategyKey           String
  strategyFamily        String
  strategyVersion       String
  strategyFingerprint   String
  configHash            String
  config                Json
  status                String   @default("PENDING")
  metrics               Json?
  durationMs            Int?
  scoredPairCount       Int      @default(0)
  cacheHitCount         Int      @default(0)
  cacheMissCount        Int      @default(0)
  errorMessage          String?
  completedAt           DateTime?

  run         EvaluationRun        @relation(fields: [runId], references: [id], onDelete: Cascade)
  caseResults EvaluationCaseResult[]

  @@unique([runId, variantKey])
  @@index([strategyFingerprint])
}

model EvaluationCaseResult {
  id                    String   @id @default(cuid())
  variantResultId       String
  evaluationCaseId      String
  status                String   // SCORED | EXCLUDED | INPUT_MISSING | ERROR
  score                 Float?
  rank                  Int?
  eligibleCandidateCount Int?
  classification        String?
  confidence            Float?
  classificationCorrect Boolean?
  rankPass              Boolean?
  scorePass             Boolean?
  output                Json?
  inputFingerprint      String?
  cacheHit              Boolean  @default(false)
  durationMicros        Int?
  errorCode             String?
  errorMessage          String?

  variant EvaluationVariantResult @relation(fields: [variantResultId], references: [id], onDelete: Cascade)

  @@unique([variantResultId, evaluationCaseId])
  @@index([evaluationCaseId])
  @@index([status])
}
```

### 9.4 Score memoization

```prisma
model StrategyScoreCache {
  id                  String   @id @default(cuid())
  strategyFingerprint String
  inputFingerprint    String
  sourceOracleId      String
  candidateOracleId   String
  output              Json
  createdAt           DateTime @default(now())
  lastUsedAt          DateTime @default(now())
  hitCount            Int      @default(0)

  @@unique([strategyFingerprint, inputFingerprint])
  @@index([sourceOracleId, candidateOracleId])
  @@index([lastUsedAt])
}
```

The cache is an optimization, not historical evidence. Completed evaluation case results are immutable evidence and must not be deleted when the memoization cache is pruned.

### 9.5 Production strategy profile

Evolve the existing `ScoringVersion` model into an unambiguous profile record by adding:

- `strategyKey`
- `config`
- `configHash`
- `strategyFingerprint`
- `inputContractVersion`

Deprecate the ambiguous use of `vectorConfigs` as both an array and an entire profile. Existing fields may be migrated into the config for `replacement-vector-v1`.

---

## 10. Input Fingerprints and Cache Invalidation

### 10.1 Pair input fingerprint

For each directional pair, calculate:

```text
SHA-256(canonicalJson({
  inputContractVersion,
  pairAnalysisId,
  sourceOracleId,
  candidateOracleId,
  pairAnalysisVersion,
  parserVersion,
  modelVersion,
  analyzedAt,
  sourceCardDataVersion,
  candidateCardDataVersion,
  sourcePriceSnapshotId,
  candidatePriceSnapshotId,
  runtimeContextHash
}))
```

The fingerprint must use the directional dimension projection. Reversing source and candidate is a different input.

### 10.2 Cache hit rule

A cached result is reusable only when both values match exactly:

- `strategyFingerprint`
- `inputFingerprint`

No TTL is required for correctness. Versioned input changes naturally invalidate entries. A maintenance job may prune entries not used for a configurable period, initially 90 days.

### 10.3 Data reuse hierarchy

For every evaluation case, reuse work in this order:

1. Reuse a completed identical `EvaluationRun` by request hash.
2. Reuse `StrategyScoreCache` by strategy and input fingerprints.
3. Score from existing `PairAnalysis` and `Card` rows.
4. If pair facts are missing, mark the case `INPUT_MISSING` or use explicit preparation.
5. Never fall through to external card retrieval during evaluation.

### 10.4 Staleness

A pair is stale when any required contract version differs from the run policy. Stale data is not silently recomputed inside evaluation. It is reported in `inputSummary.stalePairs` and may be repaired by preparation.

---

## 11. Candidate Universe and Ranking

### 11.1 Isolation rule

Scoring comparisons are valid only if every strategy sees the same candidates. The worker constructs and freezes one candidate universe per source card before invoking any strategy.

### 11.2 Candidate source

For `RANKING` mode:

1. Find every existing `PairAnalysis` containing the source Oracle ID.
2. Project the correct A-to-B or B-to-A dimensions.
3. Exclude the source itself.
4. Deduplicate candidates by Oracle ID.
5. Apply only strategy-independent run policy filters, such as banned candidate IDs or an explicitly configured candidate cap.
6. Sort the universe by candidate Oracle ID before scoring to make execution deterministic.
7. Persist a hash of source-to-candidate IDs as `candidateUniverseHash`.

Do not use `ReplacementEdge.replacementScore` to select the universe; that would bias the comparison toward the currently active strategy.

### 11.3 Ranking

For each strategy and source:

1. Score every candidate in the frozen universe.
2. Remove only candidates for which that strategy returns `eligible: false`.
3. Sort descending by `scores.replacement`.
4. Break equal scores by candidate Oracle ID ascending.
5. Assign one-based ordinal ranks.
6. Copy the labeled candidate's rank and eligible candidate count into its case result.

In `PAIR_ONLY` mode, score only labeled pairs and leave rank metrics null. This mode is intended for rapid formula debugging, not promotion decisions.

### 11.4 Missing labeled pair

If the source and candidate resolve but no `PairAnalysis` exists, the result is `INPUT_MISSING`, not a strategy failure and not rank infinity. Input coverage reports this separately.

---

## 12. Worker Execution

### 12.1 New processor

Add:

```text
workers/mtg-analysis-worker/src/processors/evaluation-run.ts
```

Register `evaluation_run` in `PROCESSORS` in the worker entry point.

### 12.2 Job payload

```ts
type EvaluationRunJobPayload = {
  runId: string;
};
```

The database run record is the source of truth. Do not duplicate the full dataset or strategy configuration in the job payload.

### 12.3 Execution algorithm

The processor must:

1. Atomically claim a `PENDING` run and mark it `RUNNING`.
2. Load the immutable dataset cases.
3. Strictly resolve and validate all requested strategy variants before scoring anything.
4. Bulk-load all referenced cards in one or a small bounded number of queries.
5. Bulk-load all relevant pair analyses for all unique source cards.
6. Build directional immutable input snapshots and the frozen candidate universe.
7. Bulk-read applicable cache entries by strategy fingerprint and input fingerprints.
8. For each source, score cache misses once per variant/candidate and retain outputs in memory for all cases using that source.
9. Bulk-upsert new cache entries.
10. Calculate deterministic ranks.
11. Persist variant case results in bounded batches.
12. Calculate metrics and comparisons from persisted or in-memory results.
13. Mark each variant and the run `COMPLETED`, or `PARTIAL` when some inputs are missing.

Use bounded batches so a large dataset does not require loading the full global pair table. The implementation should target batches of 250–1,000 rows, configurable by environment variable.

### 12.4 Progress

Suggested progress allocation:

- 0–10%: load and validate run.
- 10–25%: hydrate cards and pair facts.
- 25–75%: score variants and candidates.
- 75–90%: rank and persist case results.
- 90–100%: calculate metrics and comparisons.

Progress writes must be rate-limited; do not write once per case.

### 12.5 Idempotency and retries

- Unique database constraints prevent duplicate variant and case results.
- Retrying a failed job resumes or safely replaces only incomplete variant results.
- A completed run is never mutated by retry.
- If one variant fails, other variants may complete and the overall run becomes `PARTIAL`.
- Strategy errors include the strategy key and case ID but must not include secrets or full environment values.

### 12.6 Preparation workflow

Add a separate `evaluation_prepare` job or equivalent orchestration endpoint. Preparation:

1. Resolves dataset cards from the existing `Card` table.
2. Checks required card semantics and pair analyses.
3. Queues only missing or stale `analyze_pair` work for labeled pairs.
4. Does not queue a global ranking recalculation.
5. Does not run `scryfall_sync`.
6. Reports counts for reused, queued, unresolved, and stale inputs.

Preparation and evaluation are separate user actions. Evaluation may return `PARTIAL` immediately rather than unexpectedly spending compute.

---

## 13. Quality Metrics

### 13.1 Case populations

Metrics must name their population:

- **Resolved cases:** Both cards resolved.
- **Scorable cases:** A directional pair snapshot exists.
- **Positive ranking cases:** `relevanceGrade > 0`.
- **Strict cases:** Label is `strict`, `strict_with_type_caveat`, or `strict_contextual`.
- **Negative safety cases:** Label is `equivalent_reference` or `not_strict_reference`.
- **Common comparison cases:** Scorable under both compared variants.

### 13.2 Coverage metrics

- Card resolution coverage.
- Pair-analysis coverage.
- Strategy completion coverage.
- Eligible-output coverage.
- Candidate-universe size: min, median, mean, max.

Coverage is never hidden inside an accuracy metric.

### 13.3 Ranking metrics

Calculate over positive ranking cases:

- Hit rate at 1, 3, 5, 10, 20, and 50.
- Mean reciprocal rank (MRR), treating excluded labeled candidates as reciprocal rank 0.
- Median rank for ranked labeled candidates.
- Mean rank for ranked labeled candidates.
- Graded NDCG@10 using `relevanceGrade` where the dataset supplies more than one acceptable candidate for a source.

### 13.4 Classification metrics

The dataset's `expectedClassificationSet` determines correctness. Report:

- Exact/acceptable-set accuracy.
- Macro precision, recall, and F1.
- Per-class precision, recall, and F1.
- Confusion matrix.
- Strict-upgrade precision and recall.
- Upgrade-family precision and recall, where the upgrade family is strict, near-strict, or role upgrade.
- Negative specificity.
- False-positive rate on `equivalent_reference`.
- False-positive rate on `not_strict_reference`.

### 13.5 Score metrics

- Mean, median, standard deviation, and distribution by human label.
- Positive/negative score separation.
- ROC-AUC and PR-AUC for strict-training positive versus negative cases, when both classes are present.
- Pass rate at the run's score threshold.

The replacement score is not automatically a calibrated probability. Do not report Brier score or expected calibration error unless a later strategy explicitly declares probabilistic output.

### 13.6 Operational metrics

- Wall-clock duration.
- Strategy execution time.
- Scored pairs per second.
- Cache hit and miss counts and hit rate.
- Database rows loaded.
- Strategy error count.

### 13.7 Quality index

Provide a summary index for sorting, but always show component metrics beside it:

```text
QualityIndex = 100 * (
  0.30 * StrictHitAt10 +
  0.20 * StrictMRR +
  0.20 * ClassificationMacroF1 +
  0.15 * StrictPrecision +
  0.15 * NegativeSpecificity
)
```

The index is calculated only when every component has a valid denominator. Otherwise it is `null` with missing-component reasons.

### 13.8 Comparison rules

For baseline versus candidate, calculate metrics on common comparison cases and show:

- Absolute value for both variants.
- Absolute delta.
- Relative delta where meaningful.
- Numerator and denominator.
- Improved/regressed/unchanged case counts.

A case is classified as improved or regressed using this precedence:

1. Classification changes from incorrect to correct: improved; correct to incorrect: regressed.
2. For positive cases with equal classification correctness, a lower rank is improved and a higher rank is regressed.
3. For negative cases with equal correctness, movement away from the upgrade threshold is improved; movement toward or above it is regressed.
4. Score changes smaller than 0.5 points and identical ranks/classes are unchanged.

Persist a list of reason codes for every case delta, such as `CLASSIFICATION_FIXED`, `RANK_IMPROVED`, `NEGATIVE_FALSE_POSITIVE`, or `EXPECTED_CANDIDATE_EXCLUDED`.

### 13.9 Default promotion gates

The UI may display a recommendation, never an automatic promotion:

- Candidate input coverage must equal baseline input coverage.
- Candidate negative false-positive rate may not worsen by more than 1 percentage point.
- Candidate strict precision may not worsen by more than 1 percentage point.
- Candidate Hit@10 may not worsen by more than 1 percentage point.
- Candidate Quality Index must improve by at least 1 point to receive `RECOMMENDED`.
- Any gate with an invalid denominator produces `INSUFFICIENT_DATA`.

Thresholds are stored with each run and may be changed by an administrator before submitting a new run.

---

## 14. API Contract

All endpoints require the existing admin authorization unless explicitly exposed later.

### 14.1 List strategies

`GET /v1/admin/scoring/strategies`

Response:

```json
{
  "items": [
    {
      "key": "replacement-vector-v1",
      "family": "replacement-vector",
      "version": "v1",
      "label": "Replacement Vector v1",
      "description": "...",
      "input_contract_version": "replacement-scoring-input-v1",
      "default_config": {},
      "config_schema": {},
      "deprecated": false
    }
  ]
}
```

The JSON schema representation must be safe for UI form generation. If schema conversion is deferred, return documented config fields instead.

### 14.2 Synchronize a validation dataset

`POST /v1/evaluations/sync`

```json
{
  "external_key": "csv-2",
  "name": "Set 2 — CSV Dataset",
  "source_type": "CSV",
  "schema_version": "validation-dataset-v1",
  "content_hash": "sha256:...",
  "cases": []
}
```

Response includes dataset ID, revision, resolution counts, unresolved cases, and whether the snapshot was reused or created.

### 14.3 Prepare a dataset

`POST /v1/evaluations/:datasetId/prepare`

```json
{
  "required_analysis_version": "1.0",
  "queue_missing_pairs": true
}
```

Response: `202` with job ID and reused/queued estimates.

### 14.4 Submit a comparison run

Replace the current two-version request with a variant list:

`POST /v1/evaluations/:datasetId/runs`

```json
{
  "baseline_variant_key": "legacy",
  "mode": "RANKING",
  "variants": [
    {
      "variant_key": "legacy",
      "strategy_key": "replacement-legacy-ranking-v1",
      "config": {}
    },
    {
      "variant_key": "vector-v1-tuned",
      "strategy_key": "replacement-vector-v1",
      "config": {
        "weights": {
          "power": 0.6,
          "sameColor": 0.4
        }
      }
    }
  ],
  "thresholds": {
    "score": 60,
    "rank": 10
  },
  "candidate_policy": {
    "max_candidates_per_source": 500
  },
  "force_recompute": false
}
```

Response: `202` for a new run or `200` with `reused: true` for an identical completed run.

Validation rules:

- 2–10 variants.
- Unique `variant_key` values.
- Baseline key must exist in variants.
- All strategy keys must be registered.
- Configuration must pass the selected strategy's schema.
- `RANKING` and `PAIR_ONLY` are the only initial modes.

### 14.5 Run status and summary

`GET /v1/evaluations/runs/:runId`

Returns status, progress, input coverage, candidate-universe hash, variant metrics, comparison summary, cache statistics, and errors.

### 14.6 Case results

`GET /v1/evaluations/runs/:runId/cases`

Query parameters:

- `baseline_variant_key`
- `candidate_variant_key`
- `change=improved|regressed|unchanged|input_missing|error`
- `label`
- `classification_correct=true|false`
- `search`
- `page`
- `page_size`
- `sort=rank_delta|score_delta|source_name|case_key`

Each item returns the human label plus both variant outputs and computed delta reason codes.

### 14.7 Comparison

`GET /v1/evaluations/runs/:runId/compare?baseline=legacy&candidate=vector-v1-tuned`

Return actual persisted comparison metrics. Remove the current placeholder response.

### 14.8 Admin proxy routes

Add matching server-side proxy routes in `apps/mtg-admin/src/app/api/validation`. Browser code must not call `mtg-api` directly or receive the admin API key.

---

## 15. Validation Page UX

### 15.1 Existing route

Enhance the existing `apps/mtg-admin/src/app/validation` page. Do not create a disconnected second validation UI.

### 15.2 Dataset header

For the selected set, show:

- Dataset label and local case count.
- Synced revision and content hash prefix.
- Resolved, unresolved, scorable, and stale counts.
- `Sync Dataset` when local content differs.
- `Prepare Missing Inputs` when pair facts are absent or stale.

Rename the current `Bootstrap Pairs` concept to `Prepare Missing Inputs`. It must queue only missing/stale facts and must not run a global ranking recalculation.

### 15.3 Strategy controls

The Live Check tab becomes `Strategy Comparison` and contains:

- Multi-select list of registered strategies.
- Baseline radio selection.
- Optional editable configuration per selected strategy.
- Stable user-entered variant label/key for multiple configurations of the same strategy.
- Score and rank thresholds.
- `RANKING` or `PAIR_ONLY` mode selector.
- `Run Comparison` button.
- `Force recompute` checkbox, off by default.

Deprecated strategies are hidden by default but may be shown for historical comparisons.

### 15.4 Run state

After submission, the page polls the single run endpoint and displays:

- Current stage and progress.
- Cases and candidate pairs processed.
- Cache hit rate.
- Elapsed time.
- Partial/missing input warnings.
- Per-variant failure state without hiding successful variants.

Reloading the page with `?run=<id>` restores the run.

### 15.5 Summary comparison

Display one column per strategy variant and a delta column against baseline for:

- Quality Index.
- Hit@1/3/5/10.
- MRR.
- Classification accuracy and macro-F1.
- Strict precision and recall.
- Negative specificity and false-positive rates.
- Pair/input coverage.
- Duration and cache hit rate.

Color deltas by semantic direction, not by sign alone. A lower false-positive rate is green; a lower Hit@10 is red.

### 15.6 Case comparison table

Each validation case row shows:

- Source card and expected candidate.
- Human label and expected classification set.
- For each selected variant: score, rank, classification, confidence, eligibility, and cache status.
- Baseline-to-candidate score and rank deltas.
- `Improved`, `Regressed`, `Unchanged`, `Missing Input`, or `Error` verdict.
- Expandable component contributions and reasons.

Filters must include human label, verdict, classification correctness, missing inputs, and text search.

### 15.7 External card access

Evaluation and comparison must use card data already returned from the database. Card hover previews should prefer stored `imageUri`. A missing image may use the existing UI fallback, but image display must never be part of scoring or block a run.

### 15.8 Historical runs

Show recent runs for the selected dataset with:

- Timestamp.
- Dataset revision/hash.
- Baseline and variants.
- Quality delta.
- Status.
- Link to reopen.

---

## 16. Production Scoring Integration

Validation strategy support must be built first without changing production scores. After parity tests pass, route production scoring through the same registry.

### 16.1 Pair analysis processor

`pair-analysis.ts` should continue calculating atomic facts. If it also materializes an active production edge, it must:

- Resolve the active profile's `strategyKey` through the registry.
- Validate its config.
- Store the effective strategy fingerprint in `ReplacementEdge.scoringVersion` or a newly named fingerprint field.
- Never retain an active profile only for process lifetime without invalidation. Use a short TTL, version check, or job-supplied fingerprint.

### 16.2 Ranking processor

Replace duplicated hardcoded ranking SQL with the registered strategy execution path.

An optimized strategy may later provide a bulk SQL implementation only if:

- It declares the same strategy key and version.
- A required parity suite proves identical eligibility, score, classification, and tie behavior against the TypeScript implementation.
- It honors job-supplied strategy fingerprint and configuration.

Until then, correctness and version traceability take precedence over SQL-only speed.

### 16.3 Recalculation job

The payload becomes:

```ts
{
  oracle_ids?: string[];
  strategy_profile_id: string;
  expected_strategy_fingerprint: string;
}
```

The worker must fail if the profile fingerprint no longer matches. It may not silently score with whichever profile is active at execution time.

### 16.4 Activation

Activating a production strategy profile must:

1. Validate the registered strategy and config.
2. Create or select an immutable profile.
3. Atomically set the active profile.
4. Queue an explicit recalculation job for the requested scope.
5. Expose activation and recalculation status in the admin UI.

Evaluation results never activate a strategy automatically.

---

## 17. Compatibility and Migration

### 17.1 Existing validation page

- Keep the overview, pair list, and coverage tabs.
- Replace client-side live checking with persisted evaluation runs.
- Existing score/rank threshold defaults remain 60 and 10.
- Existing training-set keys remain stable.

### 17.2 Existing evaluation API

- Migrate `baseVersionId` and `candidateVersionId` to variant child records.
- During one release, accept the old request shape only if it can be unambiguously translated.
- The admin proxy currently sends `baseline_version` while the API expects `base_version_id`; remove this mismatch as part of the migration.

### 17.3 Existing scoring configuration

- Convert the current active vector configuration into a `replacement-vector-v1` profile.
- Preserve the old row and notes for audit history.
- Backfill existing `ReplacementEdge.scoringVersion = "1.0"` as a legacy fingerprint label only; do not claim it represents a new strategy fingerprint.

### 17.4 Existing replacement edges

Do not backfill evaluation case results from mutable replacement edges. The first evaluation run must score from pair facts so every variant uses a consistent process.

---

## 18. Testing Requirements

### 18.1 Strategy contract tests

Every registered strategy must pass shared tests:

- Unique key and valid versioned naming.
- Default config passes its schema.
- Invalid config fails with field-level errors.
- Deterministic repeated output.
- No input mutation.
- Finite and bounded scores.
- Valid classification and explanation structure.
- Forward and reverse directions are handled independently.

### 18.2 Legacy parity tests

For a representative fixture set, assert exact parity between `replacement-legacy-ranking-v1` and current ranking SQL for:

- Power score.
- Replacement score.
- Same-color and cross-color scores.
- Classification.
- Boundary values at confidence and score thresholds.
- Rounding and clamping.

Any existing divergence between SQL and `@repo/mtg-scoring` must be captured as an explicit fixture, not normalized away.

### 18.3 Cache tests

- Same strategy and input fingerprints hit cache.
- Config change misses cache.
- Strategy version change misses cache.
- Pair `analyzedAt` or analysis version change misses cache.
- Card data version change misses cache.
- Reversing direction misses cache.
- Cached output and freshly computed output serialize identically.

### 18.4 Evaluation tests

- All variants receive the same candidate universe hash.
- Deterministic tie-breaking.
- Missing labeled pair is `INPUT_MISSING`, not a failed strategy.
- Ineligible candidate receives no rank.
- Partial variant failure does not remove successful outputs.
- Metrics use correct populations and denominators.
- Comparison uses common cases and reports coverage separately.
- Request hash reuses an identical completed run.
- `forceRecompute` creates a new run but may still use score-cache entries.

### 18.5 API tests

- Unknown strategy key returns 400 with `UNKNOWN_SCORING_STRATEGY`.
- Invalid config returns structured 400 errors.
- Unauthorized calls are rejected.
- Dataset synchronization is idempotent by key and content hash.
- Run submission validates baseline and variant uniqueness.
- Case-result filters and pagination are stable.

### 18.6 UI tests

- Select multiple variants and one baseline.
- Submit and restore a run by URL.
- Show progress and partial status.
- Render metric deltas in the correct semantic color.
- Filter regressions and open component explanations.
- Show unresolved and missing-pair cases.
- Repeated run visibly reports cache reuse.

### 18.7 Performance test

Using the largest checked-in validation set and at least two strategies:

- Assert there are no per-case card lookup queries.
- Assert pair facts are batch-loaded.
- Record cold-run and warm-run duration.
- Assert warm-run cache hit rate is at least 90% when inputs are unchanged.

---

## 19. Observability and Operations

Structured logs must include:

- `runId`
- `datasetId`
- `datasetContentHash`
- `variantKey`
- `strategyKey`
- `strategyFingerprint`
- stage
- cache hits/misses
- processed source/candidate counts
- duration
- error code

Do not log complete card text or full strategy configuration on every case. Persist explanations in results and log only identifiers.

Expose aggregate counters for completed, partial, and failed evaluation runs, cache hit rate, cases scored, strategy errors, and duration by strategy key.

---

## 20. Security and Access

- All strategy management, dataset synchronization, preparation, and evaluation endpoints are admin-only.
- Strategy config is validated JSON, never executable code.
- Dataset text is treated as untrusted input and escaped in the UI.
- API credentials remain in server-side admin proxy routes.
- Limit dataset size, variant count, and candidate universe size to prevent accidental resource exhaustion.
- Suggested initial limits: 5,000 cases, 10 variants, 500 candidates per source, and one active evaluation job per client unless overridden.

---

## 21. Implementation Sequence

### Phase 1 — Strategy foundation

1. Add strategy types, metadata helper, registry, and strict resolver to `packages/mtg-scoring`.
2. Implement the legacy and vector-v1 adapters.
3. Add shared contract and legacy parity tests.
4. Add strategy-list API.

### Phase 2 — Persistence and dataset sync

1. Add Prisma migration for dataset revisions, variants, case results, and score cache.
2. Add dataset normalization and content hashing.
3. Add batched exact card resolution.
4. Add synchronization and preparation endpoints.

### Phase 3 — Evaluation worker

1. Implement and register `evaluation_run`.
2. Implement batch hydration and directional pair projection.
3. Implement candidate-universe freezing.
4. Implement memoization, ranking, metrics, and comparison.
5. Add idempotency and partial-failure behavior.

### Phase 4 — Validation UI

1. Add admin proxy routes.
2. Add dataset sync/preparation state.
3. Add strategy and baseline selection.
4. Replace client-side live check with run submission and polling.
5. Add summary metrics, pair diffs, filters, explanations, and run history.

### Phase 5 — Production integration

1. Migrate active scoring configuration to immutable strategy profiles.
2. Route pair-edge scoring through the registry.
3. Route ranking recalculation through the registry.
4. Remove or quarantine duplicate hardcoded SQL after parity verification.
5. Add explicit activation and recalculation workflow.

Each phase must be independently testable. Do not change production scoring behavior in Phases 1–4.

---

## 22. Acceptance Criteria

The feature is complete when all of the following are true:

1. At least two versioned scoring strategies appear on `localhost:4002/validation`.
2. An administrator can select a validation set, select multiple strategies, designate a baseline, and submit one comparison run.
3. The run is processed by the worker and survives page reloads.
4. Both strategies score the same frozen candidate universe.
5. The page displays per-strategy scores, ranks, classifications, explanations, quality metrics, and baseline deltas.
6. The page can filter to regressed cases.
7. Completed results remain unchanged if the active production strategy later changes.
8. An identical repeated run reuses the completed run or cached score outputs and reports cache usage.
9. Evaluation performs no Scryfall sync, external card lookup, embedding generation, or semantic parsing.
10. Preparing a dataset queues only missing/stale pair work and reuses existing cards and pair analyses.
11. Missing input coverage is reported separately from strategy quality.
12. Unknown strategy keys and invalid configuration fail explicitly without default fallback.
13. Legacy parity tests document and preserve the current ranking behavior.
14. The placeholder evaluation comparison response is replaced by real persisted metrics.
15. No evaluation run writes strategy-specific historical results into `ReplacementEdge`.

---

## 23. Definition of Done for the Implementing AI

The implementing agent must:

- Treat this document as the source of truth.
- Inspect current repository conventions before naming migrations and routes.
- Preserve unrelated worktree changes.
- Implement schema migrations rather than editing generated database clients directly.
- Add tests for every acceptance criterion that can be automated.
- Run type checking and the relevant package/app test suites.
- Report any deliberate deviation from this specification with the exact reason and affected requirement IDs.
- Avoid opportunistic production scoring changes before the validation framework and parity suite are complete.

