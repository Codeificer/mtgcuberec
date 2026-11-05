# AGENTS.md — TCGRec Admin

> Read the repository-root `AGENTS.md` before changing this app.

## Purpose

`tcg-admin` is TCGRec's internal administration surface. It runs on
`127.0.0.1:3004` in development and is never linked from the public TCGRec UI.

## Security requirements

- Every page and mutation is deny-by-default and requires either a fresh global
  `ADMIN` role or an active site moderation grant with the capability needed by
  that operation. Global administrators retain unrestricted console access.
- Middleware is only a first gate. Each page must authorize before starting its
  own data/service work because App Router layouts and pages may execute in
  parallel; Server Actions and route handlers must also authorize again.
- When `TCG_ADMIN_EMAILS` is configured, both the `ADMIN` role and membership in
  that allowlist are required for global administrator access. Site moderators
  authenticate through their active grants and do not bypass capability checks.
- Site-scoped moderation must use `@repo/moderation-policy`. Do not duplicate its
  hierarchy, site list, capability checks, assignment rules, or ban-state logic.
- Moderators may act only on assigned sites and only below their effective
  authority. Never allow self-moderation or action against an equal/higher-level
  moderator. Only global administrators may assign `SITE_ADMIN`.
- Non-admin moderators may view only their assigned site panels and the activity
  belonging to those sites; do not expose another site's moderation state or
  product-specific activity through shared user pages.
- Mutations require a same-origin request and validated input, and material
  changes must create an audit-log row.
- Never expose `MTGCUBEREC_URL`, database credentials, API keys, raw health-check
  responses, or other server configuration to the browser.
- Do not add public TCGRec navigation to this application.

## UI and implementation

- Next.js 14 App Router, React 18, strict TypeScript, and plain CSS.
- Use the TCGRec ink-and-mint visual language without importing `@repo/mtg-ui`,
  Tailwind, or Radix.
- Use `@repo/mtg-auth`, `@repo/core-db`, and `@repo/moderation-policy`; do not
  duplicate authentication, database client, or authorization policy logic.
- Add focused tests in `tests/` for every page feature, component interaction,
  utility function, route-handler branch, authorization rule, and mutation.
  Keep `tests/source-inventory.test.mjs` synchronized so any new source module
  or named function is assigned to a focused test; discovery failures must be
  resolved by adding meaningful assertions, never by weakening the inventory.
- Notification controls must render the `@repo/notifications` registry directly.
  Do not maintain a second trigger list in this app; policy mutations remain
  global-admin-only, same-origin validated, and audited.
- The administrator-only `/site-map` page is the maintained route inventory for
  both `tcg-main` and this console. Update `src/lib/site-map.mjs` whenever either
  application adds, removes, relocates, redirects, or rewrites a page route.
- From the repository root, run `npm run test:tcg-admin` before every task is
  completed, including tasks outside this app. This is the required aggregate
  gate for the complete test suite, strict type checking, and production build.
