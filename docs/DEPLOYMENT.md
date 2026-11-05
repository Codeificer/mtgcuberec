# Deployment

> Deployment reference for all services. Update when infrastructure, Docker config, or env vars change.
> Detailed deployment guide for core-rec also exists at `apps/core-rec/DEPLOYMENT.md`.

---

## Local Development

### Prerequisites

- Node.js ≥ 20, npm ≥ 10
- Docker Desktop (for databases and services)
- FFmpeg (for video-render-worker only)

### Start All Services

```bash
# From repo root — starts Docker services, then all Turborepo apps
npm run dev

# All apps except the heavy analysis worker
npm run dev:all
```

The root development runner checks every fixed application port and then makes an
HTTP request that validates the expected service response. It reports an existing
stack as reusable only when every requested application is healthy. An open port
that returns an error (including a Next.js HTTP 500) is reported as unhealthy; a
partial or unhealthy stack exits before starting Docker migrations, workers, or
Turbo tasks. The runner never kills an existing process automatically.

After that preflight, the runner creates/starts the dedicated Medusa database and
auto-starts `mtgcuberec-postgres`, `mtgcuberec-redis`,
`mtgcuberec-mtg-postgres`, and `mtgcuberec-medusa-postgres`. This applies to
`dev`, `dev:all`, and `dev:shop`. The hook waits for the Medusa database and
runs its idempotent schema migrations before Turborepo starts the applications.
The runner then calls `scripts/bootstrap-medusa.mjs`, which is idempotent and
never blocks startup: it re-runs the Medusa seed (region, shipping, products,
and a publishable API key created if missing), creates the admin user from
`MEDUSA_ADMIN_EMAIL` / `MEDUSA_ADMIN_PASSWORD` in `apps/medusa-backend/.env` when
absent, and writes the publishable key into `tcg-main/.env.local` so the TCGRec
gear shop works with only `npm run dev`.
It also retries the shared application database's checked-in Prisma migrations,
including the TCGRec contact and admin-audit tables. Readiness uses the configured
`DATABASE_URL`, so a deliberate SSH tunnel works as well as the local container.
For the Turbo child processes, the runner forwards only `DATABASE_URL` from
`mtg-main/.env` when that variable is not already present in the shell. It does
not copy the auth secret or other MTGCubeRec credentials into sibling apps. The
Turbo `dev` task explicitly allowlists that variable so strict environment
filtering cannot remove it before `tcg-admin` starts.
Both root development commands include TCGRec on port 3003 and its protected
administration app on loopback port 3004.
The development quick-launch panel at <http://localhost:4999> links to both the
MTG main app on port 3001, TCGRec on port 3003, and TCGRec Admin on port 3004,
plus the supporting services. The admin card is a development convenience; the
public TCGRec application contains no admin navigation.
MTGCubeRec binds explicitly to port 3001 so Next.js cannot silently move it to
another port and break TCGRec's server-side account-service boundary. If port
3001 is already occupied, stop that conflicting listener before starting the
workspace.

MTGCubeRec and TCGRec write `next dev` output to their respective `.next-dev`
directories while `next build` uses `.next`. This prevents a production build
verification from replacing chunks used by either running development server.
Keeping MTGCubeRec's artifacts separate also protects the account-service OTP
routes that TCGRec uses for sign-in.

### Per-App Dev Ports

| App                         | Port                 |
| --------------------------- | -------------------- |
| `apps/core-rec`             | 3001                 |
| `tcg-main`                  | 3003                 |
| `apps/tcg-admin`            | 3004 (loopback only) |
| `apps/mtg-api`              | 4001                 |
| `apps/mtg-admin`            | 4002                 |
| `packages/mtg-ui` Storybook | 6007                 |
| `apps/core-rec` Storybook   | 6006                 |
| `apps/medusa-backend`       | 9000                 |

The `mtg-admin` development command clears npm's inherited workspace mode for
Next.js child-process registry checks. This prevents npm 10 from printing a
non-fatal `ENOWORKSPACES` error while the admin server starts.

---

## Docker Services (Local)

Managed via `mtg-main/docker-compose.yml`:

| Container                    | Image                    | Purpose                             | Port       |
| ---------------------------- | ------------------------ | ----------------------------------- | ---------- |
| `mtgcuberec-postgres`        | `postgres:15-alpine`     | core-rec database                   | 5432       |
| `mtgcuberec-redis`           | `redis:7-alpine`         | OTP storage, caching                | 6379       |
| `mtgcuberec-mtg-postgres`    | `pgvector/pgvector:pg15` | MTG analysis database               | 5433       |
| `mtgcuberec-medusa-postgres` | `postgres:15-alpine`     | Medusa commerce database            | 5434       |
| `mtgcuberec-plunk-postgres`  | `postgres:15-alpine`     | Plunk email service DB              | internal   |
| `mtgcuberec-plunk`           | `driaug/plunk:latest`    | Transactional email dashboard / API | 8080, 8081 |
| `mtgcuberec-pgadmin`         | `dpage/pgadmin4:latest`  | DB admin UI                         | 5050       |

The `mtg-postgres-anon` volume is an external Docker volume (must be created separately before first run).
Before using the standalone `npm run docker:pgadmin` helper, copy
`mtg-main/pgadmin.env.example` to the ignored `mtg-main/pgadmin.env` file and
`mtg-main/pgadmin-connections.example` to the ignored
`mtg-main/pgadmin-connections`
file, then replace their placeholder passwords.

---

## Environment Variables

All required vars are templated in `mtg-main/.env.example`. Copy it to
`mtg-main/.env` for local development.

### Required for core-rec

| Variable          | Purpose                                                  |
| ----------------- | -------------------------------------------------------- |
| `DATABASE_URL`    | core-rec PostgreSQL connection                           |
| `REDIS_URL`       | Redis connection                                         |
| `NEXTAUTH_URL`    | Full public URL of core-rec                              |
| `NEXTAUTH_SECRET` | JWT signing secret (generate: `openssl rand -base64 32`) |
| `EMAIL_FROM`      | Sender address for OTP emails                            |

### Optional / Feature-Gated

| Variable                                                         | Enables                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MTG_API_URL`                                                    | MTG Analysis Service integration (defaults to local fallback)                                                                                                                                                                                  |
| `MTG_API_KEY`                                                    | API key for mtg-api auth                                                                                                                                                                                                                       |
| `MTG_DATABASE_URL`                                               | Direct MTG analysis DB access (only for mtg-api, worker)                                                                                                                                                                                       |
| `MEDUSA_DATABASE_URL`                                            | Medusa commerce DB; defaults locally to the dedicated PostgreSQL service on port 5434                                                                                                                                                          |
| `MEDUSA_BACKEND_URL`, `MEDUSA_PUBLISHABLE_KEY`                   | Unified TCGRec Shop (server-side only; never `NEXT_PUBLIC_`). Without the key platform products show an unavailable state                                                                                                                      |
| `TCGAPI_KEY`, `TCGAPI_URL`                                       | Server-only card identity, printing metadata, and image catalog for all supported TCGRec games. Provider prices/listing counts are discarded; costs come only from TCGRec seller offers. Production use requires an appropriate provider plan. |
| `MEDUSA_REGION_ID`                                               | Optional `tcg-main` region override; defaults to the first region serving the US                                                                                                                                                               |
| `MARKETPLACE_ASSERTION_SECRET`                                   | Shared 32+ character HMAC secret for `tcg-main`, `tcg-admin`, and Medusa; required in production                                                                                                                                               |
| `MARKETPLACE_ASSERTION_AUDIENCE`                                 | Assertion audience; defaults to `tcgrec-medusa-marketplace` in all three services                                                                                                                                                              |
| `MARKETPLACE_SANDBOX_MODE`                                       | Must remain `true`; this increment rejects non-sandbox marketplace checkout                                                                                                                                                                    |
| `GIFT_CARD_ENCRYPTION_KEY`                                       | Medusa-only 32+ character secret used to encrypt gift-card codes and print tokens; required in production                                                                                                                                      |
| `MARKETPLACE_FEE_BPS`                                            | Integer platform fee in basis points; defaults to 1000                                                                                                                                                                                         |
| `MARKETPLACE_RESERVATION_MINUTES`                                | Stock hold duration; defaults to 15 minutes                                                                                                                                                                                                    |
| `EASYPOST_API_KEY`                                               | Medusa-only platform credential for live carrier rates and shipping-label purchases. Sellers do not supply carrier credentials.                                                                                                                |
| `EMAIL_SERVER`                                                   | SMTP URL — if unset, OTPs logged to console                                                                                                                                                                                                    |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | Existing Twilio transport for OTP and verified-recipient product notifications                                                                                                                                                                 |
| `CRON_SECRET`                                                    | Shared secret for internal scheduled analysis and notification delivery routes                                                                                                                                                                 |
| `R2_*`                                                           | Cloudflare R2 object storage through `@repo/object-storage` (card images, buyer unpacking videos, seller packing videos, video renders)                                                                                                        |
| `OPENAI_API_KEY`                                                 | AI-assisted content moderation, feature requests, and optional marketplace case-risk summaries; deterministic risk signals remain available when unset                                                                                         |
| `FEEDBACK_AI_MODEL`                                              | Optional OpenAI model for administrator-generated bug/roadmap issue drafts; defaults to `gpt-4o-mini`                                                                                                                                          |
| `GITHUB_FEEDBACK_TOKEN`                                          | Server-only GitHub token with issue-write access for the configured feedback repository                                                                                                                                                        |
| `GITHUB_FEEDBACK_REPOSITORY`                                     | GitHub issue destination in `owner/repository` form; `GITHUB_REPOSITORY` is accepted as a fallback                                                                                                                                             |
| `GITHUB_FEEDBACK_LABELS`                                         | Optional comma-separated existing GitHub labels attached to generated feedback issues                                                                                                                                                          |
| `TCGREC_URL`                                                     | Public TCGRec origin used by `tcg-admin` for signed support-view handoffs; defaults to `http://localhost:3003`                                                                                                                                 |
| `TCG_IMPERSONATION_SECRET`                                       | Shared 32+ character HMAC secret for audited, read-only `tcg-admin` → `tcg-main` support sessions; required in production in both applications                                                                                                 |
| `MARKETPLACE_RISK_MODEL`                                         | Optional Responses API model for case-risk summaries; defaults to `gpt-5.6-terra` and never controls enforcement                                                                                                                               |
| `STRAPI_URL`, `STRAPI_API_TOKEN`                                 | Shared Strapi CMS for MTGCubeRec Learn content and TCGRec company/legal/landing pages                                                                                                                                                          |
| `TCGREC_CMS_PAGE_COLLECTION`                                     | Optional TCGRec Strapi collection API ID; defaults to `site-pages`                                                                                                                                                                             |
| `TCGREC_CMS_LANDING_COLLECTION`                                  | Optional TCGRec landing-page collection API ID; defaults to `landing-pages`                                                                                                                                                                    |
| `CONTACT_EMAIL`                                                  | Destination address for MTGCubeRec and TCGRec contact forms; defaults to `EMAIL_FROM`                                                                                                                                                          |
| `TCGREC_PUBLIC_URL`                                              | Optional public TCGRec origin used in phone-camera QR links; required when the request origin is not reachable from the phone                                                                                                                  |
| `CARD_SCAN_SESSION_TTL_SECONDS`                                  | TCGRec phone-pairing lifetime in seconds; defaults to 600 and is clamped to 120–1800                                                                                                                                                           |
| `CARD_RECOGNITION_URL`                                           | Optional server-side card OCR/visual-recognition endpoint; scan UI retains manual catalog hints when unset                                                                                                                                     |
| `CARD_RECOGNITION_API_KEY`                                       | Optional bearer credential for `CARD_RECOGNITION_URL`; never exposed to the browser                                                                                                                                                            |
| `TCG_ADMIN_EMAILS`                                               | Optional comma-separated defense-in-depth allowlist for TCGRec admins; role is still required                                                                                                                                                  |
| `ACCOUNT_RISK_HASH_SECRET`                                       | Shared 32+ character HMAC secret for TCGRec sign-in risk signals and TCGRec Admin exact-value lookup; required in production                                                                                                                   |
| `ACCOUNT_RISK_RETENTION_DAYS`                                    | TCGRec account-risk retention in days; defaults to 180 and is clamped to 30–730                                                                                                                                                                |
| `NODEBB_URL`, `NODEBB_API_TOKEN`                                 | NodeBB forum integration                                                                                                                                                                                                                       |
| `SENTRY_*`                                                       | Error monitoring                                                                                                                                                                                                                               |
| `NEXT_PUBLIC_GA_ID`                                              | Google Analytics                                                                                                                                                                                                                               |
| `NEXT_PUBLIC_UMAMI_*`                                            | Umami self-hosted analytics                                                                                                                                                                                                                    |
| `PLUNK_*`                                                        | Transactional/broadcast email service                                                                                                                                                                                                          |

SMTP consumers configure the shared `@repo/email` adapter with `EMAIL_SERVER`
and `EMAIL_FROM`; the package does not read environment variables itself.
Medusa also needs those SMTP values for gift-card email delivery and uses
`TCGREC_PUBLIC_URL` to build the recipient's private print link. Rotate
`GIFT_CARD_ENCRYPTION_KEY` only with a migration that re-encrypts every active
card; changing it in place makes existing codes and print links unreadable.
The notification dispatcher must call `POST /api/cron/notifications/deliver`
with `x-cron-secret` at least as often as the desired immediate-delivery latency
(every minute is recommended). Daily rows remain queued until their configured
UTC hour and are then grouped by site and recipient.

The paired continuous card camera uses `getUserMedia`, which mobile browsers
permit only in a secure context. Production `TCGREC_PUBLIC_URL` must therefore
be HTTPS. A phone opening a raw LAN `http://` development URL can still use the
native camera/file picker fallback, but it cannot use the continuous preview.

The root development commands apply pending MTGCubeRec Prisma migrations both
when starting services and when reusing an already healthy stack. This keeps a
long-running local stack aligned with newly added application tables without
starting duplicate servers.

For trusted local phone testing, stop the normal development stack and run
`npm run dev:https`. The HTTPS runner discovers a private LAN IPv4 address,
creates a localhost/LAN certificate through Next.js, binds TCGRec on all
interfaces, and supplies the matching HTTPS `TCGREC_PUBLIC_URL` to QR pairing.
Set `TCGREC_DEV_HOST` to override the selected private IPv4 address. Generated
keys and certificates remain ignored under `tcg-main/certificates/`; transfer
only `tcgrec-dev-root-ca.crt` to a development phone, enable certificate trust,
and remove it when testing is complete. Never distribute the generated private
key. `dev:all:https` and `dev:shop:https` provide the same setup for the smaller
root stacks.

TCGRec scan identification photos are held only in the TCGRec server process for
the short pairing lifetime. A production deployment must keep a pairing session
on the same TCGRec instance (a single instance or sticky routing). Only photos a
seller explicitly promotes after confirming a catalog match are written through
the existing `R2_*`/`S3_*` object-storage configuration. The recognition service
must accept multipart `front` and optional `back` files and return JSON card
attributes such as `title`, `set`, `collectorNumber`, `variant`, and `confidence`.

### Analysis Worker

See `workers/mtg-analysis-worker/.env.example` for worker-specific vars.

### Video Render Worker

See `workers/video-render-worker/.env.example` for render worker vars.

---

## Build

```bash
# Build all packages and apps in dependency order
npm run build

# Type-check all
npm run type-check

# Lint all
npm run lint
```

### TCGRec standalone website

`tcg-main` is exposed to the Turborepo workspace through the `apps/tcg-main`
symlink. Root `npm run dev` and `npm run dev:all` start it automatically, while
the source app can still be run and deployed independently without changing
`mtg-main` or the service applications.

```bash
cd tcg-main
npm run dev        # http://localhost:3003
npm run dev:https  # trusted HTTPS on localhost and the selected LAN address
npm test
npm run type-check
npm run build
```

Public browsing has no required environment variables or backing services.
Admin-managed announcements and persisted contact triage use the existing
application `DATABASE_URL`; failures fall back safely for public configuration,
while contact email delivery remains independent. `STRAPI_URL` and
`STRAPI_API_TOKEN` optionally connect company/legal pages and composable landing
templates to the shared Strapi service; reviewed local copy remains available
for company/legal pages, while missing landing entries return 404.
`EMAIL_SERVER`, `EMAIL_FROM`, and `CONTACT_EMAIL` enable real Contact-page SMTP
delivery; without `EMAIL_SERVER`, development submissions are accepted without
external delivery. With the
dev server running, `npm run test:browser` runs the desktop and mobile
interaction smoke suite.

Marketplace seller and buyer mutations require Medusa, the shared application
database, and identical `MARKETPLACE_ASSERTION_SECRET` values in TCGRec and
Medusa. Apply the custom marketplace and gift-card module migrations with
`npm run db:migrate -w medusa-backend`. The reservation-expiry job runs inside
Medusa. Keep `MARKETPLACE_SANDBOX_MODE=true` until payment capture, payouts,
refund/dispute webhooks, tax operations, and the production compliance review
are complete. Seller photos and buyer unpacking videos use the existing
`R2_*`/`S3_*` object-storage configuration. Uploads are proxied through the
authenticated TCGRec boundary and content-signature checked before storage;
seller photos allow 5 MB JPG/PNG/WebP files, while buyer-owned unpacking videos
and seller-owned packing videos allow 100 MB MP4/WebM/MOV/M4V files. Medusa
authorizes the matching order participant before storage and keeps packing videos
private from buyers unless the seller explicitly shares them. Apply the marketplace
migrations before exposing either upload control. `EASYPOST_API_KEY` may use a test
key in sandbox; a production key purchases real postage through the platform account.
Marketplace cases always receive a deterministic, explainable risk score from
order, buyer-history, and seller-history aggregates. When `OPENAI_API_KEY` is
configured in Medusa, the Responses API adds a structured reviewer summary using
`MARKETPLACE_RISK_MODEL`; raw account contact details and shipping addresses are
not sent. Model output is advisory and cannot change cases, accounts, payouts,
or orders.

### TCGRec administration

```bash
npm run dev -w tcg-admin       # http://127.0.0.1:3004
npm run test:tcg-admin         # tests, strict type-check, production build
```

Copy `apps/tcg-admin/.env.example` to an environment-specific, uncommitted env
file. `DATABASE_URL` and the shared MTGCubeRec auth authority are required for
authenticated operation. Marketplace operations also require
`MEDUSA_BACKEND_URL` and the matching assertion secret. Set `TCG_ADMIN_EMAILS`
in production to require both an
`ADMIN` role and an explicit email allowlist match. The default start command
binds only to `127.0.0.1`; remote production access should be exposed solely
through a private network or identity-aware reverse proxy with TLS. Do not make
port 3004 directly Internet-accessible. The admin app disables Next.js's
floating development build indicator so framework chrome is not rendered over
the console UI.

---

## Database Setup

### core-rec database

```bash
cd apps/core-rec
npm run db:migrate:deploy   # Apply all pending migrations
npm run db:generate         # Regenerate Prisma client
```

The TCGRec admin/contact migration is part of this same application schema and
must be deployed before enabling the admin app.

### Medusa commerce database

```bash
npm run db:migrate -w medusa-backend
```

This applies Medusa core migrations plus the custom marketplace and gift-card module migrations.
Back up the dedicated Medusa database before production upgrades.

For local marketplace page testing, seed the shared test identities and Medusa
inventory together from the repository root after both databases are available:

```bash
npm run seed:marketplace-samples
```

This development-only command uses Joseph's existing account plus ten
`+tcgrec-seller-NN` Gmail aliases, all of which deliver to the same mailbox. It
creates sandbox seller profiles, active card offers, and two fulfillment orders
per seller across paid, processing, shipped, and delivered states. Each order
also receives a deterministic payout covering pending, held, ready, paid,
failed, and reversed review states. Eight customer cases span every case status
and priority, with participant conversations, completed resolutions, and
deterministic sample risk summaries for admin UI review. Five seller portfolios
share the exact Unhinged printing of `Ach! Hans, Run!` for multi-seller card-page
testing. It can be rerun safely
without duplicating orders, payouts, cases, or messages.

### MTG analysis database

```bash
# From repo root (uses packages/mtg-db schema):
npm run db:push

# Or directly:
cd packages/mtg-db
npx prisma migrate deploy
```

### Rebuild performance indexes (after bulk data loads)

```bash
npm run rebuild-edge-indexes
```

---

## Deployment Options

### core-rec

- **Docker:** `apps/core-rec/Dockerfile` — multi-stage build, outputs standalone Next.js. Runs on port 3001.
- **Vercel:** Supported. See `apps/core-rec/DEPLOYMENT.md` for full Vercel deployment guide.

### mtg-api

```bash
cd apps/mtg-api
npm run build
npm run start
```

### mtg-analysis-worker

```bash
cd workers/mtg-analysis-worker
npm run build
NODE_OPTIONS="--max-old-space-size=8192" npm run start
```

Note: 8 GB heap required for large corpus processing.

### video-render-worker

```bash
cd workers/video-render-worker
npm run build
npm run start
```

Requires FFmpeg installed on the host.

---

## Production Checklist

- [ ] `NEXTAUTH_SECRET` set to a secure random value
- [ ] `MTG_API_KEY` set and matching between core-rec and mtg-api
- [ ] `R2_*` vars configured for image and video storage
- [ ] Database migrations applied
- [ ] `TCG_ADMIN_EMAILS` configured and TCGRec admin reachable only through a private/TLS access layer
- [ ] Redis accessible
- [ ] Sentry DSN configured for error monitoring
- [ ] `PLUNK_AWS_*` credentials configured for transactional email
- [ ] FFmpeg installed on video-render-worker host
