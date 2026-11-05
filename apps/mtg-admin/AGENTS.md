# AGENTS.md — mtg-admin

> App-specific instructions for AI agents working on `apps/mtg-admin`.
> Read the root `AGENTS.md` first for monorepo-wide rules.

---

## App Purpose

`apps/mtg-admin` is an **internal-only** Next.js 14 admin UI for reviewing and tuning the MTG Analysis Service pipeline. It is not a public-facing application and has no user authentication layer.

**Stack:** Next.js 14, App Router, Tailwind CSS, `@repo/mtg-ui`, `@repo/mtg-types`, `@repo/mtg-domain`  
**Port:** 4002

> ⚠️ This app has no authentication. It must only be accessible on internal networks. Do not expose it publicly without adding authentication.

---

## Key Directories

```
apps/mtg-admin/src/
├── app/
│   ├── page.tsx            ← Dashboard home
│   ├── cards/              ← Card data browsing and review
│   ├── evaluation/         ← Scoring evaluation UI
│   ├── keyword-synergies/  ← Keyword synergy management
│   ├── mechanics/          ← MTG mechanics/keywords
│   ├── review/             ← Replacement result review queue
│   ├── scoring/            ← Scoring preview and configuration
│   ├── sets/               ← Set management and reprocessing
│   └── validation/         ← Validation dashboards
├── components/             ← Admin-specific UI components
├── data/                   ← Static data / constants
└── lib/                    ← Utilities and API client helpers
```

---

## Shared Packages Used

| Package | Used for |
|---------|---------|
| `@repo/mtg-types` | Type contracts for analysis data |
| `@repo/mtg-domain` | Shared domain logic and Zod schemas |
| `@repo/mtg-ui` | UI primitives |
| `@repo/mtg-api-client` | Authenticated transport for every mtg-api call |

This app communicates with `apps/mtg-api` for all data — it does not access any database directly.

---

## Key Conventions

- **All data comes from mtg-api** — never import `@repo/mtg-db` or `@repo/mtg-scoring` here
- Pages are Server Components by default; add `'use client'` only when needed
- No NextAuth or user session — the app assumes the caller is a trusted internal user
- API calls to mtg-api should use `src/lib/api.ts`, which configures
  `@repo/mtg-api-client` from `MTG_API_URL`; do not create parallel fetch wrappers

---

## Relevant Documentation
- Architecture: `docs/ARCHITECTURE.md`
- mtg-api routes: `docs/API.md`
- Analysis database schema: `docs/DATABASE.md`
