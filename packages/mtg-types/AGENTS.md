# AGENTS.md — @repo/mtg-types

> Instructions for AI agents working on `packages/mtg-types`.
> Read the root `AGENTS.md` first for monorepo-wide rules.

---

## Purpose

`@repo/mtg-types` provides **stable public type contracts** shared across all apps, packages, and workers in the monorepo. It is the lowest-level shared package — every other package depends on it.

**Source:** `packages/mtg-types/src/index.ts`

---

## Public Exports (verified)

| Export | Description |
|--------|-------------|
| `ReplacementClassification` | `STRICT_UPGRADE`, `NEAR_STRICT_UPGRADE`, `ROLE_UPGRADE`, `SIMILAR`, `UNSURE` |
| `ColorRelationship` | Color relationship between two cards |
| `EffectType` | Broad MTG effect ontology primitives (DAMAGE, DRAW, RAMP, etc.) |
| `JobStatus` | `PENDING`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED` |
| `AnalysisStatus` | Pipeline analysis status values |
| `PairAnalysisDimensions` | Atomic scoring dimensions stored per card pair |
| `ReplacementScores` | Composite scores for a replacement relationship |
| `ReplacementReason` | Human-readable reason labels |
| `RuntimeCubeContext` | Context passed at query time for cube-aware scoring |
| `ContextBonus` | Score adjustments applied for cube context |
| `ScoringProfile` | Configuration for how vectors are weighted |
| `ChangeVector` | Individual scoring vector output |

> Verify the complete list in `packages/mtg-types/src/index.ts` before making changes.

---

## Critical Rules

1. **Do not make breaking changes to exported types without updating all consumers.**
   Consumers include: `apps/mtg-api`, `apps/mtg-admin`, `workers/mtg-analysis-worker`, `@repo/mtg-domain`, `@repo/mtg-scoring`, `@repo/mtg-api-client`, and `apps/core-rec`.

2. **This package has no internal dependencies** — it must remain a leaf in the dependency graph. Do not import from other `@repo/*` packages.

3. **Add new types freely; remove or rename with care.** Additive changes are safe. Removals and renames require updating every consumer.

4. **After modifying this package**, run `npm run build` in this package before testing consumers, or run `turbo run build` from the root.

---

## Consumers
All packages and apps in the monorepo. See `docs/ARCHITECTURE.md` for the dependency graph.
