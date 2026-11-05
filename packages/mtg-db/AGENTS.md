# AGENTS.md — @repo/mtg-db

> Instructions for AI agents working on `packages/mtg-db`.
> Read the root `AGENTS.md` first for monorepo-wide rules.

---

## Purpose

`@repo/mtg-db` provides the Prisma client and schema for the **MTG analysis database** (PostgreSQL + pgvector). It is the data access layer for the analysis service — not for `apps/core-rec`.

**Schema:** `packages/mtg-db/prisma/schema.prisma`  
**Client output:** `../node_modules/.prisma/mtg-client` (separate from the default Prisma client)

---

## Permitted Consumers

| Consumer | Permitted |
|----------|-----------|
| `apps/mtg-api` | ✅ Yes |
| `workers/mtg-analysis-worker` | ✅ Yes |
| `apps/core-rec` | ❌ Never |
| `apps/mtg-admin` | ❌ No (use mtg-api HTTP API instead) |

This constraint is documented in the schema header and in `docs/ARCHITECTURE.md`.

---

## Schema Conventions

- Uses `pgvector`, `pg_trgm`, and `unaccent` extensions (declared in `datasource`)
- Client is generated to a custom output path to avoid conflicting with core-rec's Prisma client
- Model-level comments explain the purpose and constraints of each table

## Schema Changes

```bash
cd packages/mtg-db
npx prisma migrate dev    # Create migration
npx prisma migrate deploy # Apply in production
npx prisma generate       # Regenerate client after schema changes
```

Or from repo root:
```bash
npm run db:generate   # Regenerates MTG analysis Prisma client
npm run db:push       # Push schema without migration history
```

**After schema changes:** Rebuild this package and all consumers:
```bash
turbo run build --filter=@repo/mtg-db...
```

---

## Important Tables

| Table | Purpose |
|-------|---------|
| `component_versions` | Version tracking for analysis pipeline components |
| `analysis_runs` | Audit trail for ingestion/reprocessing runs |
| `Job` (job queue) | Database-backed job queue for the worker |
| `MtgCard` | Canonical oracle-level card data |
| `PairAnalysis` | Atomic scoring dimensions per card pair |
| `ReplacementEdge` | Scored replacement relationship between two cards |

Performance indexes on `replacement_edges` — rebuild with `npm run rebuild-edge-indexes` from the repo root after bulk loads.

---

## Relevant Documentation
- Database reference: `docs/DATABASE.md`
- Architecture boundary: `docs/ARCHITECTURE.md`
