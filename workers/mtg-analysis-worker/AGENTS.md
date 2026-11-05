# AGENTS.md — mtg-analysis-worker

> Instructions for AI agents working on `workers/mtg-analysis-worker`.
> Read the root `AGENTS.md` first for monorepo-wide rules.

---

## Purpose

`workers/mtg-analysis-worker` is a long-running Node.js process that executes the MTG card analysis pipeline. It processes Scryfall card data, computes pair analyses, scores replacements, and writes results to the MTG analysis database.

**Stack:** Node.js, TypeScript, `@repo/mtg-db`, `@repo/mtg-scoring`, `@repo/mtg-domain`, `@repo/mtg-types`  
**Memory:** Requires `NODE_OPTIONS="--max-old-space-size=8192"` (8 GB heap) for full corpus runs

---

## Key Directories

```
workers/mtg-analysis-worker/src/
├── index.ts                ← Entry point, job dispatch loop
├── error-log.ts            ← Persistent error logging
├── webhook-dispatcher.ts   ← Outbound webhook notifications
├── pipeline/               ← Pipeline stages (parse, embed, score, etc.)
└── processors/             ← Per-job-type processors
```

---

## Shared Packages Used

| Package | Used for |
|---------|---------|
| `@repo/mtg-db` | Reading/writing the MTG analysis database |
| `@repo/mtg-scoring` | Scoring replacement relationships |
| `@repo/mtg-domain` | Domain logic and Zod schemas |
| `@repo/mtg-types` | Type contracts |
| `@repo/mtg-scryfall` | Raw Scryfall contracts, image resolution, and gameplay hashes |
| `@repo/mtg-video-renderer` | Shared render processor for video jobs |

---

## Key Constraints

1. **This worker owns the MTG analysis database** — it is the only writer of analysis results.
2. **Never import from `apps/core-rec`** — the worker has no knowledge of the consumer app.
3. **Schema changes to `packages/mtg-db/prisma/schema.prisma`** must be reflected in pipeline processors.
4. **Add new job types** to the contract/schema in `@repo/mtg-types` and
   `@repo/mtg-domain`, then register the processor in `src/index.ts`.
5. **Run database migrations before deploying** — the worker does not auto-migrate.

---

## Relevant Documentation
- Architecture: `docs/ARCHITECTURE.md`
- MTG analysis database: `docs/DATABASE.md`
- Scoring engine: `packages/mtg-scoring/AGENTS.md`
