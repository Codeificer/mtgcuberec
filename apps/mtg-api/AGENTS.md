# AGENTS.md — mtg-api

> App-specific instructions for AI agents working on `apps/mtg-api`.
> Read the root `AGENTS.md` first for monorepo-wide rules.

---

## App Purpose

`apps/mtg-api` is a standalone Hono HTTP service that exposes card analysis data to consumers (primarily `apps/core-rec`). It reads from the MTG analysis PostgreSQL database and provides replacement recommendations, card data, and job management endpoints.

**Stack:** Hono 4, Node.js, TypeScript, `@repo/mtg-db`, `@repo/mtg-scoring`, `@repo/mtg-domain`, `@repo/mtg-types`  
**Port:** 4001  
**Auth:** API key — `Authorization: Bearer <MTG_API_KEY>`

---

## Key Directories

```
apps/mtg-api/src/
├── index.ts            ← Server entry point, route registration, middleware
├── types.ts            ← Hono app variables type
├── middleware/
│   ├── auth.ts         ← API key verification
│   └── error-handler.ts ← Global error handling
└── routes/
    ├── cards.ts        ← GET /v1/cards/:id (card lookup)
    ├── replacements.ts ← GET /v1/replacements/:oracleId
    ├── sets.ts         ← Set data
    ├── analyses.ts     ← Cube/deck analysis jobs
    ├── jobs.ts         ← Job status and events
    ├── evaluations.ts  ← Scoring evaluations
    ├── output-versions.ts ← Output version management
    ├── admin.ts        ← Admin operations (Scryfall sync, reprocess)
    ├── ontology.ts     ← Ontology inspection, scoring preview, semantic inspector
    └── keyword-synergies.ts ← Keyword synergy management
```

---

## Shared Packages Used

| Package | Used for |
|---------|---------|
| `@repo/mtg-db` | Prisma client for MTG analysis database |
| `@repo/mtg-scoring` | Computing replacement scores |
| `@repo/mtg-domain` | Shared domain logic and Zod validation schemas |
| `@repo/mtg-types` | Public type contracts |

---

## Key Conventions

- **All v1 routes are authenticated** via `authMiddleware` (API key check)
- `/health` and `/openapi.json` are unauthenticated
- Input validation uses `@hono/zod-validator`
- Use the `errorHandler` for consistent error responses
- Do not add session-based auth — this service is machine-to-machine
- Idempotency keys are accepted via the `Idempotency-Key` header (per CORS config)

## Adding a New Route
1. Create or modify a file in `src/routes/`
2. Mount it in `src/index.ts` on the `v1` router (authenticated) or root (if public)
3. Update `docs/API.md` with the new endpoint

---

## Relevant Documentation
- Architecture: `docs/ARCHITECTURE.md`
- MTG analysis database schema: `docs/DATABASE.md`
- API routes reference: `docs/API.md`
