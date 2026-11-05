# Testing

The public `mtg-main` application on `http://localhost:3001` and the protected
TCGRec admin console on `http://127.0.0.1:3004` have maintained quality gates.
Public test files are discovered by Jest and Playwright globs; public pages and
Storybook stories are additionally discovered from the filesystem. The admin
suite discovers its source, pages, components, server actions, and named
functions so new console behavior cannot be added without an explicit test
contract.

## Test matrix

| Layer              | Command from repository root                   | Coverage                                                               |
| ------------------ | ---------------------------------------------- | ---------------------------------------------------------------------- |
| Unit               | `npm run test:unit -w mtg-main`                | Pure functions, validators, route discovery                            |
| Integration        | `npm run test:integration -w mtg-main`         | Route handlers and subsystem boundaries                                |
| Component          | `npm run test:component -w mtg-main`           | React behavior with Testing Library                                    |
| Schema/contract    | `npm run test:contract -w mtg-main`            | Prisma schema, tRPC registration, API method exports                   |
| Regression         | `npm run test:regression -w mtg-main`          | Fixed bugs and critical-route inventory                                |
| Security           | `npm run test:security -w mtg-main`            | Auth classification, secret naming, redirects, response headers        |
| End-to-end         | `npm run test:e2e -w mtg-main`                 | Automatically discovered public routes and user journeys               |
| Accessibility      | `npm run test:accessibility -w mtg-main`       | No new WCAG 2 A/AA serious or critical axe violations on public routes |
| Performance        | `npm run test:performance -w mtg-main`         | Warm navigation, DOM-ready, transfer, and resource budgets             |
| Visual regression  | `npm run test:visual -w mtg-main`              | Every Storybook story against committed Chromium screenshots           |
| Load               | `npm run test:load -w mtg-main`                | Concurrent HTTP traffic, error rate, throughput, and p95 latency       |
| Complete gate      | `npm run test:core-rec`                        | Every test layer above, with Jest coverage artifacts                   |
| TCGRec admin gate  | `npm run test:tcg-admin`                       | All localhost:3004 feature/function contracts, type-check, and build   |
| Monorepo unit gate | `npm test`                                     | Both web-app regression suites plus every shared package with tests    |
| Dev startup guard  | `node --test scripts/run-development.test.mjs` | Root mode filters plus port and application-health preflight behavior  |

Install the Chromium test runtime once with `npx playwright install chromium`.

## Automatic coverage for new work

- Jest automatically finds `*.test.ts` and `*.test.tsx` outside `tests/browser/`.
- Playwright automatically finds browser `*.spec.ts` files.
- `tests/support/route-inventory.ts` discovers every static `app/**/page.tsx`. New anonymous pages automatically receive e2e and accessibility tests. Dynamic routes need a stable fixture and an explicit journey test.
- `tests/contracts/discovery-contracts.test.ts` discovers API route modules and tRPC router files. A new API route must export an HTTP method; a new router must be registered in `server/root.ts`.
- `tests/security/configuration-security.test.ts` requires each new API route to contain an authentication signal or be deliberately added to the public-route allowlist.
- Visual tests read Storybook's generated `index.json`. A new story automatically becomes a screenshot test.
- GitHub Actions runs the quality workflow whenever `mtg-main`, a consumed shared package, lockfiles, or the workflow changes.

Automatic discovery supplies baseline coverage; it does not replace feature-specific assertions. Add a focused unit, integration, component, or e2e regression whenever behavior changes.

### TCGRec admin coverage

`apps/tcg-admin/tests/source-inventory.test.mjs` assigns every source module and
named function to a focused test. Separate suites exercise pure utilities and
validate every page feature, component interaction, server action, API/auth
boundary, authorization rule, marketplace workspace, notification control,
advertising flow, and site-map contract. Adding or renaming a source module,
page, component, server action, or named function requires updating its focused
assertions and the inventory in the same change.

Run `npm run test:tcg-admin` from the repository root before completing every
repository task. It runs `npm test -w tcg-admin`, the admin TypeScript check, and
the production build. Do not bypass discovery failures by adding an empty
inventory entry without behavior assertions.

The admin test command also writes its latest case-level pass/fail report to the
ignored `apps/tcg-admin/.test-results/tcg-admin.json` file. The protected
`/site-map` page reads that local report and links its pass/fail counts to a
filtered result list. A checkout that has not run the admin suite shows that no
local result is available instead of claiming a test status.

When extracting established behavior into `packages/`, add and run consumer
characterization tests before the move. Add package-level contract tests for the
new owner, then run `npm test` and the affected consumers' type-check/build
commands after migration. Worker-facing packages must also produce JavaScript
that can be loaded by the Node 20 production entry point; a TypeScript-only
development import is not sufficient verification.

## Accessibility baseline

The repository records the current serious and critical axe rule IDs per public route in `tests/browser/accessibility/accessibility-baseline.json`. Tests fail when a route adds a rule that is not in its reviewed baseline. The affected-node counts are retained as review context, but are not compared because card lists and community feeds can change between runs. Fixes that reduce existing debt pass without baseline churn, while a newly discovered route fails until it is reviewed.

After reviewing every reported violation, refresh the baseline intentionally with:

```bash
npm run test:accessibility:update -w mtg-main
```

Do not use baseline updates to accept unexplained regressions.

## Visual baselines

Run this intentionally after reviewing a visual change:

```bash
npm run test:visual:update -w mtg-main
```

Review and commit changes under `tests/visual/__screenshots__/`. CI never updates baselines and fails on missing or changed screenshots. The snapshot path deliberately omits the operating-system suffix so local macOS baselines are also used by Linux CI.

The visual runner serves the built Storybook on isolated port `6106` by default. Set `VISUAL_STORYBOOK_PORT` if that port is already occupied.

## Local services and CI

Browser tests reuse an existing `http://localhost:3001` server locally. If none exists, Playwright starts `npm run dev:test`. CI starts PostgreSQL and Redis, applies the Prisma schema, and starts the app automatically. Test artifacts are written to `mtg-main/.test-artifacts/` and uploaded on CI failures.

The browser suites use one worker by default so route scans do not overwhelm a development server. Performance runs in a separate Playwright invocation with a fresh server, preventing accumulated development-mode compilation from contaminating its measurements. Set `TEST_WORKERS` only when the target environment has enough isolated capacity.

The load runner also starts localhost:3001 when necessary. Defaults are deliberately safe for a development machine: 8 concurrent clients for 10 seconds against `/auth/signin`, p95 under 3 seconds, and at most a 1% server-error rate. Override with:

```bash
LOAD_TEST_URL=http://127.0.0.1:3001/auth/signin \
LOAD_TEST_DURATION_MS=30000 \
LOAD_TEST_CONCURRENCY=20 \
LOAD_TEST_MAX_P95_MS=2000 \
npm run test:load -w mtg-main
```

Do not point the load test at a production environment without explicit authorization.

## Required workflow for changes

1. Add focused assertions for the changed behavior.
2. Run the closest category while developing.
3. Run `npm run test:core-rec` before merging changes that affect localhost:3001.
4. Review accessibility output, performance budgets, and visual diffs rather than updating expectations blindly.
5. When adding a dynamic route, authenticated journey, or external integration, add a deterministic fixture and explicit test because it cannot be inferred safely.
6. Run `npm run test:tcg-admin` before completing every repository task, even
   when the primary change is outside the admin application.

`npm run lint -w mtg-main` and `npm run type-check -w mtg-main` remain separate engineering checks. They currently report pre-existing application debt and are not part of the regression gate until that baseline is cleared; the test gate itself is expected to remain green.
