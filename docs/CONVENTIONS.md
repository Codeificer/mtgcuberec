# Conventions

> Code conventions established in this repository. Update when patterns change significantly.

---

## Language & Runtime

- **TypeScript** throughout — strict mode enabled
- **Node.js ≥ 20** required
- **npm ≥ 10** as package manager (not yarn, not pnpm)
- Formatter: **Prettier** (config: `apps/core-rec/.prettierrc`, root `.prettierignore`)
- Linter: **ESLint** (Next.js config for Next.js apps, base TS config elsewhere)

---

## Monorepo Conventions

### Package Naming

Internal packages use the `@repo/` scope: `@repo/mtg-types`, `@repo/mtg-ui`, etc.

### Build Order

Turborepo resolves build order via `dependsOn: ["^build"]`. Packages must be built before apps that consume them. Do not run `tsc` in packages manually during dev — `turbo run dev` handles this.

### Adding a Shared Package

1. Create `packages/<name>/package.json` with `"name": "@repo/<name>"`
2. Add to the workspace in the root `package.json` (already covered by `"packages/*"`)
3. Add `build` and `type-check` scripts
4. Consumers reference it with `"@repo/<name>": "*"` in their `dependencies`
5. Add focused package tests and preserve established consumer behavior with
   characterization tests before moving the implementation

### Shared Ownership Is the Default

Before adding logic to an app or worker, search `packages/`. Code used by more
than one workspace belongs in a framework-neutral `@repo/*` package when it is a
contract, client, parser, infrastructure adapter, or deterministic utility.
Keep app adapters thin and keep page composition, styling, and app-only policy
local. Compatibility re-exports are acceptable during migrations, but the
package must be the source of truth.

Use `@repo/typescript-config` as the base for app and worker `tsconfig.json`
files. Keep only workspace-specific aliases, output paths, and framework options
in the consumer config.

---

## Next.js (core-rec and mtg-admin)

### App Router

Both Next.js apps use the **App Router** (`app/` directory). Do not use Pages Router patterns.

### Component Location

- **`apps/core-rec/components/ui/`** — Re-exports from `@repo/mtg-ui`. Do not add new UI primitives here; add them in `packages/mtg-ui/src/` instead.
- **`apps/core-rec/components/`** — App-specific composed components
- **`packages/mtg-ui/src/`** — Shared primitives consumed by both Next.js apps

### Shared UI Pattern

`apps/core-rec/components/ui/*` and `apps/core-rec/lib/utils.ts` are thin re-exports:

```typescript
// Re-exported from shared package — source of truth is packages/mtg-ui/src/...
export * from "@repo/mtg-ui";
```

When modifying UI primitives, edit `packages/mtg-ui/src/` — not the re-export files.

### Tailwind

- Config: `apps/core-rec/tailwind.config.ts`
- Uses `tailwind-merge` via `cn()` utility for conditional class names
- Design tokens follow shadcn/ui conventions (`--background`, `--foreground`, etc.)
- `tailwindcss-animate` for animations

### Server vs Client Components

- Default to Server Components
- Add `'use client'` only when the component needs browser APIs, event handlers, or React hooks
- tRPC hooks (`api.*.useQuery`) require client components

---

## tRPC (core-rec)

- All procedures live in `apps/core-rec/server/routers/`
- Use `protectedProcedure` for any mutation or query that requires authentication
- Use `adminProcedure` for admin-only operations
- Input validation with **Zod** — always validate inputs, never trust raw query params
- Transformers: **superjson** (handles Dates, BigInts, etc. automatically)
- Do not put business logic in route handlers; extract to `lib/` functions

---

## Database Access (core-rec)

- Import the `db` singleton from `@/lib/db`
- Do not create new `PrismaClient` instances
- Use `select` to return only needed fields (avoid `include` with deep nesting in hot paths)
- For cascading deletes, rely on Prisma `onDelete: Cascade` — do not manually delete related records
- Use `@@index` for fields queried frequently (add via schema migrations, not raw SQL)

---

## Zod Schemas

- All external inputs (tRPC, API routes, form validation) must use Zod schemas
- Domain-level schemas shared across services live in `@repo/mtg-domain`
- App-specific schemas stay in the app's `lib/` or inline in router files
- Use `.parse()` to throw on invalid input, `.safeParse()` when you need error handling

---

## Environment Variables

- Template: `apps/core-rec/.env.example` — always keep in sync when adding new vars
- Public (browser-exposed) vars must be prefixed `NEXT_PUBLIC_`
- Server-only vars must never be prefixed `NEXT_PUBLIC_`
- Type-safe env: `@t3-oss/env-nextjs` (if used in new code, follow existing patterns)
- Never commit `.env` or `.env.local` files

---

## Error Handling

- tRPC errors: use `TRPCError` with appropriate codes (`UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `BAD_REQUEST`)
- Hono errors: use the `errorHandler` middleware in `apps/mtg-api/src/middleware/error-handler.ts`
- Client-side: use the toast system (`hooks/use-toast.ts`) for user-facing errors
- Never swallow errors silently in mutations — always surface them

---

## Testing

- **Jest** with `jest-environment-jsdom` for unit/component tests (core-rec)
- **Testing Library** (`@testing-library/react`) for component tests
- **Playwright** for e2e tests
- **axe-core** with Playwright for accessibility checks
- **Prisma validate** plus discovery guards for schema and API contracts
- Test files: `mtg-main/__tests__/`, `mtg-main/tests/`, and `mtg-main/tests/browser/`
- Static pages and Storybook stories are discovered automatically; dynamic and authenticated routes require explicit fixtures.
- Any behavior change needs a focused test at the lowest useful layer plus a regression test when fixing a bug.
- Run the complete localhost:3001 gate with `npm run test:core-rec` from the repository root.
- The localhost:3004 admin suite keeps an explicit source/function inventory in
  `apps/tcg-admin/tests/source-inventory.test.mjs`; every new feature or named
  function needs focused assertions and an inventory assignment.
- Run `npm run test:tcg-admin` from the repository root before completing every
  repository task. This aggregate gate includes the admin tests, type-check,
  and production build.
- See [`TESTING.md`](./TESTING.md) for category commands, visual-baseline policy, performance budgets, load limits, and CI behavior.

---

## Imports

- Use `@/` path alias within each app (maps to the app root)
- Use `@repo/<package>` for cross-package imports
- Do not use relative `../../` paths across application boundaries
- Keep imports sorted: external → internal → relative (Prettier handles this automatically)

---

## Naming

- **Files:** `kebab-case.ts` for non-component files, `PascalCase.tsx` for React components (except in `app/` where Next.js dictates `page.tsx`, `layout.tsx`, etc.)
- **Components:** PascalCase
- **Hooks:** `use-kebab-case.ts`
- **Types/interfaces:** PascalCase
- **Constants:** `SCREAMING_SNAKE_CASE` for truly constant values
- **Database IDs:** cuid() (not uuid)
