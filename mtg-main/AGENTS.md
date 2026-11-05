# AGENTS.md — core-rec

> App-specific instructions for AI agents working on `apps/core-rec`.
> Read the root `AGENTS.md` first for monorepo-wide rules.

---

## App Purpose

`apps/core-rec` (package name: `mtgcuberec`) is the public-facing MTG Cube Recommendation Platform. It provides cube management, draft simulation, community features, analytics, and content discovery for MTG cube players.

**Stack:** Next.js 14, App Router, tRPC 10, Prisma 5, NextAuth v4, Tailwind CSS, Radix UI, React Query

---

## Key Directories

```
apps/core-rec/
├── app/                    ← Next.js App Router pages and API routes
│   ├── api/trpc/           ← tRPC handler (do not modify directly)
│   ├── admin/              ← Admin-only pages (ADMIN role required)
│   ├── cubes/              ← Cube pages
│   ├── drafts/             ← Draft session pages
│   ├── auth/               ← Sign-in, sign-out, OTP verify pages
│   └── ...                 ← Other feature pages
├── components/             ← App-specific React components
│   └── ui/                 ← Re-exports from @repo/mtg-ui (do not add new primitives here)
├── server/
│   ├── auth.ts             ← NextAuth config, OTP send helpers
│   ├── trpc.ts             ← tRPC init, procedure types
│   ├── root.ts             ← AppRouter (all routers registered here)
│   └── routers/            ← Individual tRPC routers
├── lib/
│   ├── db.ts               ← Prisma client singleton
│   ├── redis.ts            ← Redis client
│   ├── mtg-analysis-client.ts ← MTG API client (only integration point with mtg-api)
│   ├── strategies/         ← Local replacement strategy fallbacks
│   └── ...                 ← Business logic utilities
├── hooks/                  ← Custom React hooks
├── prisma/schema.prisma    ← core-rec database schema (authoritative)
└── middleware.ts           ← NextAuth route protection
```

---

## Important Patterns

### Adding a New tRPC Route

1. Create `server/routers/<feature>.ts`
2. Export a router using `createTRPCRouter`
3. Register it in `server/root.ts`
4. Use `protectedProcedure` for auth-required routes, `adminProcedure` for admin-only

### Adding a New Page

- Use App Router conventions: `app/<path>/page.tsx`
- If the page requires auth, add the path pattern to `middleware.ts`
- Default to Server Components; add `'use client'` only when needed

### Using Shared UI Components

```typescript
// Do NOT import from components/ui/* files — import from @repo/mtg-ui directly
import { Button, Card } from '@repo/mtg-ui';
// OR via re-export (both work)
import { Button } from '@/components/ui/button';
```

`components/ui/*` are thin re-exports. Add new primitives in `packages/mtg-ui/src/`.

### Accessing the Database

```typescript
import { db } from '@/lib/db';
// Never create a new PrismaClient
```

### Accessing the MTG Analysis Service

```typescript
import { getMtgApiClient, fetchMtgReplacements } from '@/lib/mtg-analysis-client';
// Returns null if MTG_API_URL is not configured — handle gracefully
```

### Sending OTPs

```typescript
import { sendEmailOTP, sendSMSOTP } from '@/server/auth';
```

---

## Authentication Requirements

| Middleware pattern                | Requirement            |
| --------------------------------- | ---------------------- |
| `/admin/:path*`                   | ADMIN role             |
| `/lists/:path*`                   | ADMIN role             |
| `/interactions/:path*`            | ADMIN role             |
| `/cubes/:path*`                   | Any authenticated user |
| `/drafts/:path*`                  | Any authenticated user |
| `/profile`                        | Any authenticated user |
| `/inspiration/:path*`             | Any authenticated user |
| `/learn/new`, `/learn/:slug/edit` | Any authenticated user |

Public routes (no auth): `/`, `/cards/*`, `/search`, `/discover`, `/auth/*`

---

## Shared Packages Used

| Package                   | Used for                                                      |
| ------------------------- | ------------------------------------------------------------- |
| `@repo/mtg-api-client`    | HTTP client for mtg-api replacement recommendations           |
| `@repo/mtg-auth`          | Shared OTP lifecycle and TCGRec account client                |
| `@repo/feedback`          | Shared bug/feature validation and feedback client             |
| `@repo/cms-client`        | Shared Strapi request/response handling                       |
| `@repo/cookie-consent`    | Consent records, expiry, GPC handling, and storage cleanup    |
| `@repo/commerce-links`    | Marketplace URL and mass-entry payload builders               |
| `@repo/core-db`           | Singleton client for this app's Prisma schema                 |
| `@repo/moderation-policy` | Shared site-ban, capability, hierarchy, and delegation policy |
| `@repo/email`             | SMTP transport and safe email helpers                         |
| `@repo/mtg-deck-import`   | Deck-list parsing primitives                                  |
| `@repo/mtg-scryfall`      | Scryfall contracts, image selection, gameplay hash            |
| `@repo/object-storage`    | S3-compatible/R2 storage adapter                              |
| `@repo/web-utils`         | Slug and local-return-path helpers                            |
| `@repo/mtg-ui`            | UI primitives (Button, Card, Input, etc.)                     |
| `@repo/mtg-video`         | Video composition types and templates                         |

---

## Application-Specific Constraints

1. **Do not import `@repo/mtg-db`** — core-rec does not access the MTG analysis database directly.
2. **Do not add new UI primitives to `components/ui/`** — extend `packages/mtg-ui/src/` instead.
3. **All tRPC inputs must be validated with Zod** — no raw unvalidated inputs.
4. **`lib/db.ts` exports the only app-facing Prisma client instance** — it delegates singleton creation to `@repo/core-db`; do not create additional instances.
5. **Always handle the case where `getMtgApiClient()` returns null** — the analysis service is optional.
6. **Draft turn actions must use a client-generated idempotency key** (`actionId`) to prevent duplicate submissions.
7. **Behavior changes require tests.** Add focused assertions at the lowest useful layer and a regression test for bug fixes.
8. **Do not maintain manual static-page or Storybook test lists.** The quality suite discovers new static routes and stories automatically; add explicit fixtures only for dynamic or authenticated journeys.
9. **Run `npm run test:core-rec` from the repository root** before completing changes that affect localhost:3001, or document which external prerequisite prevented a layer from running.
10. **Use descriptive root-level public landing URLs.** Game/product landing pages use readable slugs such as `/magic-the-gathering`; never place them under `/games`, expose opaque IDs/keys in those URLs, or create duplicate alias pages. Preserve old paths with redirects and implement short aliases with Next.js rewrites to the canonical page.
11. **Enforce MTGCubeRec site access from fresh database state.** OTP authorization,
    protected procedures, and administrative procedures must reject both a global
    ban and an active `MTGCUBEREC` site ban. Use `@repo/moderation-policy` for
    active-ban semantics rather than duplicating them.

---

## Relevant Documentation

- Architecture: `docs/ARCHITECTURE.md`
- Database schema: `docs/DATABASE.md` and `mtg-main/prisma/schema.prisma`
- Auth system: `docs/AUTHENTICATION.md`
- tRPC API map: `docs/API.md`
- Conventions: `docs/CONVENTIONS.md`
- Testing and CI: `docs/TESTING.md`
