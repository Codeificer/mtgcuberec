# Authentication

> Authentication reference for core-rec. Update when providers, roles, or session behavior changes.

---

## Provider

**Library:** NextAuth.js v4 (`next-auth@^4.24.5`)  
**Adapter:** `@auth/prisma-adapter` pointing at the core-rec PostgreSQL database  
**Session strategy:** JWT (not database sessions)  
**JWT expiry:** 30 days  
**Config:** `mtg-main/server/auth.ts`
**Shared package:** `packages/mtg-auth`

---

## Authentication Providers

core-rec uses **OTP-only authentication** — no passwords, no OAuth.

### Email OTP

- Provider ID: `email-otp`
- User sends email → API generates 6-digit OTP → stores in Redis with 10-min TTL at `otp:<email>`
- User submits OTP → verified against Redis → Redis key deleted
- New users are auto-created with a unique slug derived from their email local-part
- Shared OTP lifecycle: `@repo/mtg-auth` (`createOtpService`)
- Shared SMTP adapter: `@repo/email` (`createEmailService`)
- Delivery adapter: `mtg-main/server/otp.ts`
- Fallback: If SMTP is unavailable outside production, the OTP is logged to the MTGCubeRec console for local development

### SMS OTP (Twilio)

- Provider ID: `sms-otp`
- Same flow as email OTP but keyed at `otp:<phone>`
- New users auto-created with slug derived from phone digits
- Shared send helper with the MTGCubeRec Twilio adapter: `mtg-main/server/otp.ts`
- Implementation: `lib/sms/twilio.ts`

### OTP Security Notes

- OTPs are single-use (deleted from Redis on first successful use)
- OTPs expire after 10 minutes
- No rate limiting is documented in the auth helpers — rate limiting should be applied at the API route level

---

## User Roles

Defined as a Prisma enum `UserRole`:

| Role        | Access                                                                                               |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| `USER`      | Standard access to their own cubes, drafts, community features                                       |
| `ADMIN`     | Full access including admin routes, moderation, strategy management                                  |
| `MODERATOR` | Site-scoped access granted at `VIEWER`, `CONTENT_MODERATOR`, `USER_MODERATOR`, or `SITE_ADMIN` level |

### Role Enforcement

**Middleware (`apps/core-rec/middleware.ts`):**

- Routes matching `/admin/:path*`, `/lists/:path*`, `/interactions/:path*` require `role === 'ADMIN'`
- Routes matching `/cubes/:path*`, `/drafts/:path*`, `/profile`, `/inspiration/:path*`, `/learn/new`, `/learn/:slug/edit` require any authenticated session
- Unauthenticated requests to protected routes are redirected to sign-in

**tRPC procedures (`server/trpc.ts`):**

- `publicProcedure` — no auth required
- `protectedProcedure` — requires valid session; verifies user still exists in DB
- `adminProcedure` — requires `role === 'ADMIN'`

### Role Changes

Role changes take effect without requiring sign-out. The JWT callback re-fetches the user's role from the database on every request when `token.id` is present.

Site moderation grants do not replace the platform role: an account must have
the `MODERATOR` role and an active `SiteModerationGrant` for the relevant site.
The shared `@repo/moderation-policy` package maps levels to capabilities and
enforces strict hierarchy. A moderator cannot act on themselves or on an
equal/higher authority. Platform `ADMIN` accounts have full cross-site authority.

`UserSiteBan` records are enforced independently for `MTGCUBEREC` and `TCGREC`.
A site ban may expire or be explicitly revoked. The shared credentials callback
rejects global bans, while MTGCubeRec suppresses its normal session and rejects
fresh protected-procedure access for an MTGCubeRec site ban. TCGRec rejects its
banned users before forwarding a verified session cookie and hides an
already-established blocked session from its local session endpoint. The legacy
`User.bannedAt` field remains a platform-wide ban across both sites.

---

## Session Object

```typescript
session.user = {
  id: string;       // cuid from User table
  role: string;     // 'USER' | 'ADMIN' | 'MODERATOR'
  email?: string;
  phone?: string;
  name?: string;
  image?: string;
}
```

---

## Auth Pages

| Route           | Purpose                 |
| --------------- | ----------------------- |
| `/auth/signin`  | Sign-in page            |
| `/auth/signout` | Sign-out page           |
| `/auth/error`   | Auth error display      |
| `/auth/verify`  | OTP verification prompt |

### TCGRec account bridge

`tcg-main` does not maintain a second user store or authentication provider.
Its `/auth/signin` and `/auth/signup` routes render a native TCGRec OTP form. The
browser posts to TCGRec routes, which use `@repo/mtg-auth` to call MTGCubeRec's
stable `/api/auth/otp/send` account endpoint and NextAuth credential callbacks
server-side, then forward the resulting shared session cookie. After successful
TCGRec authentication, its local boundary refreshes expiring, HMAC-protected
account-risk signals for the IP, IP network, device cookie, and optional browser
fingerprint. A deterministic HMAC supports equality search; the exact value is
separately encrypted with the server-only risk secret, expires with the signal,
and is available only in authorized account review. The same package
validates identifiers, normalizes return paths, implements the injected OTP
store/delivery lifecycle, and reads the shared session. TCGRec's read-only
`/api/auth/session` route forwards the incoming cookie through the account
client's site-neutral `/api/auth/shared-session` identity endpoint so its header
can show the same account without inheriting MTGCubeRec's site-specific ban.
MTGCubeRec's ordinary NextAuth session remains unavailable to an account banned
from MTGCubeRec. MTGCubeRec remains the only user store, OTP delivery adapter,
session validator, and authorization authority.
`MTGCUBEREC_URL` configures this server-only account-service boundary and defaults
to port 3001 locally. TCGRec pages, redirects, and callbacks remain on port 3003.

TCGRec also offers WebAuthn passkeys alongside OTP. Registration and assertion
options are requested through same-origin TCGRec proxy routes; `mtg-main` remains
the relying-party authority, stores public-key credentials, verifies the browser
response, and issues the shared NextAuth JWT. A successful passkey assertion
refreshes the same bounded device-risk record as OTP and grants the ten-minute
step-up window. Removing a passkey requires a fresh step-up proof.

Sensitive TCGRec account changes use a signed, httpOnly, ten-minute step-up
cookie bound to the current user ID. OTP reverification or a verified passkey
assertion can issue it. Saved-address, recovery-channel, passkey, device,
data-export, and account-deletion endpoints reject stale or missing proof.
Recovery email or phone channels are persisted only after their OTP is verified.
The sign-in form can then run a dedicated recovery ceremony: the authority
matches one verified backup channel to its original shared user, consumes the
OTP without creating a second identity, and issues that user's normal session.
Recovery identities must be unique across TCGRec accounts.
Revoking a device marks its hashed device signal revoked; subsequent TCGRec
session reads and marketplace mutations reject that browser until a new
successful authentication clears the revocation.

Marketplace mutations add a narrow service boundary after session validation.
TCGRec re-reads the shared user, verified-email state, active TCGREC/global
bans, and feature restrictions before a marketplace mutation. Buying restrictions
block cart changes and checkout; selling restrictions block seller onboarding,
inventory, listing, upload, scan, and fulfillment mutations. TCGRec then signs a
5–60 second HMAC assertion containing only the user ID,
request ID, audience, issue time, and expiry. Medusa verifies that assertion and
resource ownership; all browser mutations remain same-origin and require an
idempotency key. The server-only secret must match `tcg-main`, `tcg-admin`, and
`apps/medusa-backend`.

### TCGRec admin authorization

`apps/tcg-admin` is a separate administration surface on loopback port 3004. It
uses the same `@repo/mtg-auth` OTP and session authority, but a valid session by
itself never grants console access. Middleware performs an initial session and
role gate, and each protected Server Component, route handler, and Server Action
re-checks the current user, site grants, and site bans through `@repo/core-db`.
A platform `ADMIN` has full console access; when `TCG_ADMIN_EMAILS` is non-empty,
the normalized administrator email must also appear in that allowlist. A
`MODERATOR` may enter only with at least one active, unblocked site grant and
sees only the user-moderation surface.

Each page checks authorization before starting its own database or service work;
it does not rely on a parent layout redirect because App Router segments may
execute in parallel. Mutations only accept same-origin requests, validate their
inputs, enforce the `@repo/moderation-policy` capability and strict-rank rules,
prevent self-moderation, and append a `TcgAdminAuditLog` record for each material
change. A `USER_MODERATOR` may ban users only on assigned sites. A `SITE_ADMIN`
may assign or revoke lower levels on that site; only a platform administrator may
assign `SITE_ADMIN`. The app sends no-store, no-index, clickjacking, MIME-sniffing,
referrer, permissions, opener/resource, and Content Security Policy headers.
Binding to loopback is an additional network boundary, not a substitute for
role authorization. A production reverse proxy should add its own private-network
or identity-aware access control.

Global administrators can open a signed-in TCGRec bug report's reported page in
a read-only support session as its reporter. The admin app creates an audited,
60-second signed handoff to the configured TCGRec origin; TCGRec replaces that
handoff with an httpOnly, 15-minute product-local impersonation cookie and logs
activation and explicit exit events. The shared NextAuth cookie is never
replaced, so the administrator remains signed in to the console. TCGRec shows a
persistent support banner and middleware rejects every non-safe request except
the same-origin exit action. Globally or TCGRec-banned targets cannot be viewed.
Production requires the same 32+ character `TCG_IMPERSONATION_SECRET` in
`tcg-admin` and `tcg-main`.

---

## New User Flow

1. User enters email or phone
2. OTP sent and stored in Redis
3. User submits OTP
4. If user not found in DB → new `User` record created with `emailVerified` or `phoneVerified` set to `now()`
5. A successful TCGRec sign-in refreshes its bounded account-risk signals without blocking authentication if telemetry storage fails
6. New users trigger a Plunk contact upsert and `new-user` event (via `server/auth.ts` `signIn` event)

---

## External Integrations

- **Shared auth core:** validation, OTP lifecycle, account client — `packages/mtg-auth`
- **Account-risk utilities:** keyed signal hashing plus deterministic name, address, and inventory similarity — `packages/account-risk`
- **Browser signal:** self-hosted `@fingerprintjs/fingerprintjs` with package monitoring disabled; its client-supplied result is advisory and is never trusted as authentication
- **Redis:** OTP storage adapter — `mtg-main/lib/redis.ts`, env var `REDIS_URL`
- **Email package:** `@repo/email` configures Nodemailer from `EMAIL_SERVER` and `EMAIL_FROM`; browser code may import only its `@repo/email/html` helper subpath
- **Twilio:** SMS delivery — `lib/sms/twilio.ts`, env var `SMS_SERVICE_API_KEY`
- **Plunk:** New-user contact tracking — `lib/plunk.ts`, env vars `PLUNK_API_URL`, `PLUNK_SECRET_API_KEY`

---

## Security Notes

- Never expose `NEXTAUTH_SECRET` — it signs all JWTs
- The `protectedProcedure` in tRPC verifies the user still exists in the database, preventing stale JWTs from causing FK constraint errors after database resets
- Admin routes are protected at both middleware and tRPC procedure levels
- Platform-wide and site-specific bans are rechecked from the database at protected server boundaries
- TCGRec admin routes are protected independently in middleware and again at every server-side data/mutation boundary
- Administrator IP/device searches hash the supplied value with the same account-risk secret and compare only active hashes; raw identifiers are never stored in the account database
- Do not add secrets, credentials, or tokens to documentation
