# AGENTS.md — AI Agent Instructions

> **Read this first.** This is the authoritative entry point for AI coding agents.
> Read only documentation relevant to your current task. Do not load everything.

---

## Repository Overview

**core-rec-monorepo** — MTG Cube Recommendation Platform

A Turborepo monorepo containing:

- **`apps/core-rec`** — Public-facing Next.js 14 web app (MTG cube management, drafts, community)
- **`apps/mtg-api`** — Hono HTTP service providing card analysis/replacement APIs (port 4001)
- **`apps/mtg-admin`** — Internal Next.js 14 admin UI for reviewing/tuning the analysis pipeline (port 4002)
- **`apps/tcg-admin`** — Protected Next.js 14 administration UI for TCGRec (loopback port 3004)
- **`workers/mtg-analysis-worker`** — Heavy background processor for card analysis pipeline
- **`workers/video-render-worker`** — FFmpeg-based short-form video renderer

Shared packages in `packages/`:

- **`@repo/mtg-types`** — Stable public type contracts (shared across all apps)
- **`@repo/mtg-domain`** — Shared MTG domain logic and Zod schemas
- **`@repo/mtg-scoring`** — Composable scoring engine (change vectors)
- **`@repo/mtg-db`** — Prisma client + schema for the MTG analysis database
- **`@repo/mtg-api-client`** — Typed HTTP client for `apps/mtg-api`
- **`@repo/mtg-auth`** — Shared OTP contracts, lifecycle, and account-service client
- **`@repo/feedback`** — Shared bug/feature feedback contracts and service client
- **`@repo/cms-client`** — Shared Strapi transport and response normalization
- **`@repo/cookie-consent`** — Shared consent records, expiry, GPC handling, and storage cleanup
- **`@repo/commerce-links`** — Marketplace links, affiliate payloads, shopping-list math, and accessory taxonomy
- **`@repo/core-db`** — Singleton access to the MTGCubeRec application Prisma client
- **`@repo/moderation-policy`** — Shared site-ban, capability, hierarchy, and delegation policy
- **`@repo/account-risk`** — Privacy-preserving account linkage, normalized identity/address comparison, and sell-list similarity
- **`@repo/email`** — Shared SMTP transport and browser-safe HTML escaping
- **`@repo/gift-cards`** — Digital gift-card contracts, validation, and encrypted credential helpers
- **`@repo/notifications`** — Cross-site trigger registry, delivery policy, and daily-digest planning
- **`@repo/mtg-catalog-client`** — Read-only MTGCubeRec card-catalog client
- **`@repo/mtg-deck-import`** — Deck-list detection, parsing, and normalization
- **`@repo/mtg-scryfall`** — Shared Scryfall contracts, images, and gameplay hashing
- **`@repo/tcg-config`** — Framework-neutral TCGRec public configuration contract
- **`@repo/mtg-ui`** — Shared React UI components and design tokens
- **`@repo/mtg-video`** — Short-form video composition types and templates
- **`@repo/mtg-video-renderer`** — Shared FFmpeg render implementation
- **`@repo/object-storage`** — Shared S3-compatible/R2 storage adapter
- **`@repo/typescript-config`** — Base TypeScript configuration for apps and workers
- **`@repo/web-utils`** — URL, return-path, and slug helpers

**Package manager:** npm 10  
**Node requirement:** ≥ 20  
**Monorepo tool:** Turborepo 2

---

## Repository Map

```
/
├── AGENTS.md                    ← You are here
├── docs/                        ← System-wide documentation
│   ├── README.md                ← Docs index
│   ├── ARCHITECTURE.md          ← System architecture & data flows
│   ├── DATABASE.md              ← Both databases, schemas, access patterns
│   ├── AUTHENTICATION.md        ← NextAuth OTP, roles, session strategy
│   ├── API.md                   ← mtg-api Hono routes & auth
│   ├── CONVENTIONS.md           ← Code conventions & patterns
│   ├── DEPLOYMENT.md            ← Docker, env vars, deployment
│   ├── DECISIONS.md             ← Architectural decision records
│   └── CURRENT_STATE.md         ← Implementation status snapshot
│
├── apps/
│   ├── core-rec/
│   │   ├── AGENTS.md            ← Instructions specific to core-rec
│   │   ├── app/                 ← Next.js App Router pages
│   │   ├── components/          ← React components
│   │   ├── server/              ← tRPC router, auth, procedures
│   │   ├── lib/                 ← Business logic, utilities
│   │   ├── prisma/schema.prisma ← core-rec PostgreSQL schema
│   │   └── hooks/               ← React hooks
│   ├── mtg-api/
│   │   └── AGENTS.md            ← Instructions specific to mtg-api
│   ├── mtg-admin/
│   │   └── AGENTS.md            ← Instructions specific to mtg-admin
│   └── tcg-admin/
│       └── AGENTS.md            ← Instructions specific to TCGRec admin
│
├── packages/
│   ├── mtg-types/AGENTS.md      ← Type contract stability rules
│   ├── mtg-auth/                ← Shared OTP core and account client
│   ├── feedback/                ← Shared feedback contracts and service client
│   ├── mtg-scoring/AGENTS.md    ← Scoring engine architecture
│   ├── mtg-db/AGENTS.md         ← MTG analysis DB access rules
│   └── mtg-ui/                  ← Shared UI (no AGENTS.md needed)
│
└── workers/
    ├── mtg-analysis-worker/AGENTS.md
    └── video-render-worker/AGENTS.md
```

---

## Development Rules

1. **Read relevant documentation before making changes.** Start with the app-specific `AGENTS.md`.
2. **Inspect only code relevant to the task.** Use targeted file reads and searches.
3. **Reuse existing shared components.** Check `@repo/mtg-ui` before building new UI primitives in `mtg-main`. For `tcg-main`, use its own plain-CSS component tree — do not import `@repo/mtg-ui` or Tailwind there.
4. **Follow established patterns.** See `docs/CONVENTIONS.md`.
5. **Avoid duplicating functionality.** Search before creating.
6. **Do not modify other applications** unless the task explicitly requires cross-app changes.
7. **Preserve existing functionality** unless a change is explicitly requested.
8. **Verify assumptions against actual code** — never speculate.
9. **Update affected documentation** after implementing changes.
10. **Keep documentation concise and accurate** — targeted edits only.
11. **Use descriptive canonical public URLs.** Game and product landing pages use
    readable root-level slugs such as `/magic-the-gathering`, never `/games/...`
    paths or opaque IDs/keys. Resource identity and durable navigation context
    belong in route segments—for example `/magic-the-gathering/shop`—not in
    selector query parameters such as `?game=MTG`. Query parameters are reserved
    for transient query state such as search text, filters, sorting, and
    pagination. Preserve old URL forms with redirects that remove obsolete
    selector parameters, and implement short aliases as rewrites to the canonical
    implementation rather than as duplicate pages.
12. **Keep `tcg-main` and `mtg-main` separate.** They share auth _logic_ (OTP pattern) and session cookies but have completely independent component trees, styling systems, and page implementations. See `tcg-main/AGENTS.md` for the cross-app reuse policy.
13. **Preserve TCG context in navigation.** On a game-neutral TCGRec page, shared
    tools may use `/cards`, `/deck-builder`, `/recommendations`, `/articles`, and
    `/shop`. Once a game is active, every header and tool link must use the same
    implementation through `/{game-slug}/{tool}` so context is never lost. The
    header must retain the selected game across neutral routes and reloads until
    the user selects a different supported game.
14. **Never send TCGRec browsers to MTGCubeRec.** Browser-visible links, redirects,
    rewrites, form actions, and callback destinations originating on `tcg-main`
    must remain on the TCGRec origin (localhost port 3003 in development). Port
    3001 and `MTGCUBEREC_URL` are server-to-server boundaries only.
15. **Use shared packages by default for cross-app code.** Before adding logic to
    an app or worker, search `packages/` for the owning module. Logic, contracts,
    service clients, infrastructure adapters, parsers, and configuration used by
    more than one workspace belong in an `@repo/*` package; consumers should keep
    only thin compatibility or application-composition adapters. Add focused
    characterization tests before moving established behavior, then run the
    affected package and consumer checks after the move.
16. **Keep application presentation local.** Shared logic does not make the two
    public sites one component tree: `tcg-main` remains plain CSS and must not
    import `@repo/mtg-ui`, Tailwind, Radix, or source files from another app.
17. **Preserve database ownership.** `@repo/core-db` is only the client boundary
    for the MTGCubeRec application schema; `@repo/mtg-db` remains the analysis DB
    package. Moving client construction must never merge schemas or grant a
    consumer access to a database it did not already own.
18. **Start the development stack through the root scripts.** Use `npm run dev`,
    `npm run dev:all`, or `npm run dev:shop` so the shared port preflight runs.
    The preflight validates HTTP responses and service identity, not merely open
    ports. Do not bypass it with a root `turbo run dev`; parallel root stacks can
    create duplicate workers and port collisions.
19. **Register notifications centrally.** Every new user-facing notification
    trigger must be added to `@repo/notifications` before an application emits
    it. Applications publish through a thin local adapter; they must not duplicate
    cadence rules or call SMTP/Twilio directly for product notifications. The
    protected notification control UI is registry-driven, so adding a trigger to
    the shared catalog must make it configurable without a UI-specific edit.
    Reuse the existing `@repo/email` SMTP adapter and configured Twilio service.
    Persist immediate/daily work in the shared outbox and suppress unverified
    contact methods rather than attempting delivery.
20. **Keep the TCGRec site map complete.** Whenever a page is added, removed, or
    relocated in `tcg-main` or `apps/tcg-admin`, update the maintained route
    inventory shown at `/site-map` in the TCGRec admin application. Include new
    canonical page templates and any redirects or rewrites introduced with the
    change; the site-map coverage test must pass before the task is complete.
21. **Always run the TCGRec admin completion gate.** Before completing any
    repository task, run `npm run test:tcg-admin` from the repository root. The
    gate runs the complete localhost:3004 feature/function suite, strict type
    checking, and the production build. If the environment prevents the gate
    from running, report the exact unverified command and reason; do not claim
    completion silently.

---

## Documentation Navigation

| Topic                           | File                             |
| ------------------------------- | -------------------------------- |
| System architecture, data flows | `docs/ARCHITECTURE.md`           |
| Both databases, schemas         | `docs/DATABASE.md`               |
| Auth providers, roles, session  | `docs/AUTHENTICATION.md`         |
| mtg-api HTTP routes             | `docs/API.md`                    |
| Code conventions & patterns     | `docs/CONVENTIONS.md`            |
| Docker, environment, deployment | `docs/DEPLOYMENT.md`             |
| Why decisions were made         | `docs/DECISIONS.md`              |
| What is currently built         | `docs/CURRENT_STATE.md`          |
| core-rec app specifics          | `apps/core-rec/AGENTS.md`        |
| tcg-main (TCGRec) specifics     | `tcg-main/AGENTS.md`             |
| mtg-api specifics               | `apps/mtg-api/AGENTS.md`         |
| mtg-admin specifics             | `apps/mtg-admin/AGENTS.md`       |
| TCGRec admin specifics          | `apps/tcg-admin/AGENTS.md`       |
| Type contract rules             | `packages/mtg-types/AGENTS.md`   |
| Scoring engine rules            | `packages/mtg-scoring/AGENTS.md` |
| MTG DB access rules             | `packages/mtg-db/AGENTS.md`      |

Do not read all documentation before every task. Read only what is relevant.

---

## DOCUMENTATION MAINTENANCE RULE

Whenever an AI agent modifies this repository, it must determine whether the change affects existing documentation.

**If the change affects** architecture, application behavior, APIs, database schemas, authentication, configuration, dependencies, deployment, conventions, or project state — **the agent must update the corresponding documentation as part of the same task.**

Documentation updates are part of the definition of done.

- Never leave documentation knowingly inconsistent with the implemented code.
- Do not update unrelated documentation.
- Do not rewrite entire documentation files when targeted edits are sufficient.
- If a change does not affect documentation, no documentation update is necessary.
- Verify documentation accuracy against the final implementation before completing the task.
- Report which documentation files were updated in the task summary.

---

## AI Documentation Maintenance Protocol

### Before implementing a task

1. Identify which application or package is affected.
2. Read the relevant `AGENTS.md` for that app/package.
3. Consult only documentation relevant to the task.
4. Inspect necessary source files.
5. Verify that documentation matches the current implementation.

### During implementation

1. Follow documented architecture unless the task requires changing it.
2. Avoid changes outside the affected subsystem.
3. Track significant architectural or behavioral changes that require documentation updates.

### After implementation

1. Review the completed changes.
2. Identify documentation affected by those changes.
3. Update the relevant documentation.
4. Remove or correct outdated statements.
5. Update `docs/CURRENT_STATE.md` when significant functionality changes.
6. Record significant architectural decisions in `docs/DECISIONS.md`.
7. Verify documentation matches the final code.
8. Report which documentation files were updated.

The agent must not claim documentation is updated unless the files were actually modified.
