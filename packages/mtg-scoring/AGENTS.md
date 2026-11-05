# AGENTS.md — @repo/mtg-scoring

> Instructions for AI agents working on `packages/mtg-scoring`.
> Read the root `AGENTS.md` first for monorepo-wide rules.

---

## Purpose

`@repo/mtg-scoring` is the composable change-vector scoring engine. It computes replacement scores by applying independent scoring vectors to stored `PairAnalysisDimensions`.

**Source:** `packages/mtg-scoring/src/`

---

## Architecture Invariants (from source comments)

1. **Each vector is an independent module** with a stable ID, version, config schema, and explanation.
2. **Vectors derive scores from stored `PairAnalysisDimensions`** — they do not query the database.
3. **Runtime cube context is applied in the scoring engine** — never baked into stored `PairAnalysis` records.
4. **Adding a new vector leaves existing stored data intact** — no pipeline rerun required.

---

## Key Directories

```
packages/mtg-scoring/src/
├── index.ts                ← Public API: VectorInput, VectorOutput, score functions
└── strategies/
    ├── types.ts            ← Strategy type interfaces
    ├── registry.ts         ← Strategy registry (maps keys to implementations)
    ├── meta.ts             ← Meta-strategy logic
    ├── index.ts            ← Strategy exports
    ├── keyword/            ← Keyword-based scoring vectors
    ├── modifier/           ← Score modifier vectors
    └── replacement/        ← Replacement-specific scoring vectors
```

---

## Public API

```typescript
// From packages/mtg-scoring/src/index.ts
export interface VectorInput {
  dims: PairAnalysisDimensions;
  sourceColors: string[];
  candidateColors: string[];
  priceDelta: number | null;
  sourcePriceUsd: number | null;
  candidatePriceUsd: number | null;
  sourceThemes: string[];
  candidateThemes: string[];
  cubeContext?: RuntimeCubeContext;
}

export interface VectorOutput { /* score + explanation */ }
```

---

## Consumers
- `apps/mtg-api` — applies scoring to compute `ReplacementEdge` data served to clients
- `workers/mtg-analysis-worker` — runs scoring during pipeline processing

## Adding a New Scoring Vector
1. Create a new file in `src/strategies/` following the existing vector module interface
2. Register it in `src/strategies/registry.ts`
3. The vector will be applied to all subsequent scoring runs
4. Existing stored `PairAnalysis` data is unaffected — no pipeline rerun needed

---

## Relevant Documentation
- Architecture: `docs/ARCHITECTURE.md` (ADR-006)
- Type contracts: `packages/mtg-types/AGENTS.md`
