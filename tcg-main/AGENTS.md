# AGENTS.md — TCGRec

> Read the repository-root `AGENTS.md` before changing this app.

## Purpose

`tcg-main` is the public multi-game TCGRec website. It runs on port 3003 and is
fully self-contained for browser navigation, authentication UI, game landings,
and its multi-game tools. It may call MTGCubeRec server-to-server for shared
account and MTG catalog data, but it never sends the browser to that app.
TCGRec administration lives in the separate, loopback-bound `apps/tcg-admin`
application and must never be linked from the public header or footer.

## Stack and conventions

- Next.js 14 App Router, React 18, TypeScript strict mode, and **plain CSS** (`app/globals.css`).
- No Tailwind, no Radix UI, no `@repo/mtg-ui`. Use the existing CSS design tokens.
- Prefer Server Components. Use `"use client"` only for stateful browser UI.
- Shared display data lives in `lib/site-data.ts`.
- All navigation links must resolve to a real route within this app.
- Individual game hubs use descriptive root-level slugs such as `/pokemon-tcg`; never
  link them beneath `/games` or expose opaque IDs/keys. Preserve legacy paths with
  redirects and implement short aliases as rewrites, not duplicate pages.
- Game-specific tools use hierarchical routes such as `/pokemon-tcg/deck-builder`
  and `/magic-the-gathering/shop`. Never encode the selected game, page, resource,
  or other durable navigation context in query parameters. Reserve query parameters
  for search text, filters, sorting, and pagination. Redirect legacy `?game=...`
  URLs to the matching canonical path and remove the obsolete selector parameter.
- On game-neutral pages, the same shared components may be reached through generic
  routes such as `/cards` or `/shop` and render without a game filter. Once a game
  is active, every top-navigation and tool link must stay under `/{game-slug}`.
  The header retains that selected game across neutral routes and browser reloads;
  only selecting another supported game replaces the stored navigation context.
- Browser-visible links, redirects, rewrites, form actions, and auth callbacks must
  remain on TCGRec's origin (port 3003 locally). `MTGCUBEREC_URL` and port 3001 are
  exclusively server-to-server boundaries and must never appear in client navigation.
- New behavior requires a focused test in `tests/`.
- Run `npm test`, `npm run type-check`, and `npm run build` before completion.
- Keep development output in `.next-dev` and production builds in `.next`; this
  isolation allows the required build check to run without corrupting a live dev
  server's generated chunks.

## Design system

- TCGRec uses an **ink-and-mint** visual system: `--ink`, `--paper`, `--mint`,
  `--mint-dark`, `--mint-pale`, `--muted`, `--line` — all defined in
  `app/globals.css` as CSS custom properties.
- Use the existing CSS classes: `.button`, `.button--outline`, `.button--small`,
  `.form-card`, `.auth-shell`, `.field`, `.form-note`, `.eyebrow`, `.eyebrow--mint`.
- High-contrast accessible text is required. Maintain usable layouts at 360px,
  768px, and desktop widths.
- Keep artwork local. Original abstract artwork is the default; explicitly approved
  game imagery must be stored in `public/`, credited in the UI, and never hotlinked.

## Cross-app component reuse policy

TCGRec and MTGCubeRec share **logic and patterns** — not component libraries.

| What to share                             | How                                                                                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Authentication _flow_ (OTP, passwordless) | Replicate the pattern with TCGRec-styled components                                                                          |
| Session reading                           | `/api/auth/session` checks TCGRec access after reading the shared cookie through `mtg-main`'s site-neutral identity endpoint |
| OTP send / verify                         | Proxy routes (`/api/auth/otp/send`, `/api/auth/otp/verify`) forward to `mtg-main`                                            |
| Passkey options / verify                  | Same-origin proxies forward WebAuthn ceremonies to the shared `mtg-main` relying-party authority                             |
| Card data (MTG CardCache)                 | `@repo/mtg-catalog-client` calls `GET /api/cards/search` on `mtg-main`; TCGRec renders results with its own CSS              |
| CMS, mail, commerce, URLs, deck imports   | Use the corresponding framework-neutral `@repo/*` package through a thin local adapter where app defaults differ             |
| Public site settings                      | Use the validated `@repo/tcg-config` contract; never consume arbitrary admin JSON in a component                             |
| Site bans and moderation hierarchy        | Use `@repo/moderation-policy`; never duplicate ban-state or capability rules                                                 |
| Page structure, navigation patterns       | Write fresh components styled with TCGRec CSS                                                                                |

**Never import** from `mtg-main`, `@repo/mtg-ui`, or any shared package that pulls
in Tailwind/Radix. Framework-neutral shared packages are the default owners of
cross-app logic. Both apps keep entirely separate component trees and styling systems.

## Authentication

TCGRec has native sign-in, sign-up, and account pages that stay on `localhost:3003`.
They do **not** redirect users to `mtg-main`.

| Route                            | File                                    | Behaviour                                                       |
| -------------------------------- | --------------------------------------- | --------------------------------------------------------------- |
| `/auth/signin`                   | `app/auth/signin/page.tsx`              | Renders `OtpForm` (mode=signin)                                 |
| `/auth/signup`                   | `app/auth/signup/page.tsx`              | Renders `OtpForm` (mode=signup)                                 |
| `/auth/account`                  | `app/auth/account/page.tsx`             | Native account page; reads session via API bridge               |
| `POST /api/auth/otp/send`        | `app/api/auth/otp/send/route.ts`        | Proxies OTP send to `mtg-main`; server-side only                |
| `POST /api/auth/otp/verify`      | `app/api/auth/otp/verify/route.ts`      | Proxies OTP verify; forwards Set-Cookie                         |
| `POST /api/auth/signout`         | `app/api/auth/signout/route.ts`         | Proxies sign-out; clears local cookie                           |
| `GET /api/auth/session`          | `app/api/auth/session/route.ts`         | Reads the shared session from `mtg-main`                        |
| `POST /api/auth/passkey/*`       | `app/api/auth/passkey/**`               | Proxies passkey ceremonies; forwards Set-Cookie                 |
| `POST /api/auth/recovery/verify` | `app/api/auth/recovery/verify/route.ts` | Recovers the original account through a verified backup channel |
| `GET/PATCH /api/account`         | `app/api/account/route.ts`              | Account controls, export, and sensitive mutations               |

**Key rules:**

- `MTGCUBEREC_URL` is a server-only env var. Never expose it to the browser or
  prefix it with `NEXT_PUBLIC_`.
- `OtpForm` (`components/otp-form.tsx`) is the single client component for all auth
  entry-points. Both sign-in and sign-up use it — the OTP flow is identical for both.
- `lib/shared-auth.ts` provides `normalizeReturnPath` and `requestOrigin` helpers.
  It does **not** build cross-origin redirect URLs.
- OTP verification and session reads must enforce the current user's `TCGREC`
  site ban through `lib/site-access.ts` before exposing a local session cookie or
  authenticated session. The legacy global ban remains authoritative as well.
- Passkeys are an additional credential for the same shared account, never a
  second user store. Registration and account-security mutations require the
  signed ten-minute step-up proof from `lib/step-up.ts`.
- A revoked device must fail both session reads and marketplace identity checks
  until a later successful OTP or passkey authentication refreshes its risk row.

## Key files

| File                                                                                                            | Purpose                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/site-data.ts`                                                                                              | All game, card, and article data                                                                                                                           |
| `lib/persona-landings.ts`                                                                                       | Reviewed ad-landing copy and internal conversion paths for supported personas                                                                              |
| `lib/game-routes.ts`                                                                                            | Root-level game, game-tool, and descriptive card paths                                                                                                     |
| `lib/game-preference.ts`                                                                                        | Validated browser persistence for the selected header game                                                                                                 |
| `lib/shared-auth.ts`                                                                                            | Thin TCGRec configuration of `@repo/mtg-auth`                                                                                                              |
| `components/product-feedback-form.tsx`                                                                          | Account-aware, TCGRec-styled bug and feature-request form used by `/feedback` and `/sponsored-users`                                                       |
| `app/api/feedback/route.ts`                                                                                     | Same-origin authenticated proxy through `@repo/feedback` to MTGCubeRec's feedback authority                                                                |
| `lib/card-search-client.ts`                                                                                     | Thin server-only adapter over `@repo/mtg-catalog-client`                                                                                                   |
| `lib/medusa-store.ts`                                                                                           | Server-only fetch client for the Medusa v2 Store API (catalog, cart, shipping, checkout, orders, gift cards). Prices are major units — never divide by 100 |
| `lib/cart-session.ts`                                                                                           | Server-only cart/order cookie helpers, same-origin guard, and generic error responses for the cart/checkout API routes                                     |
| `lib/storefront.mjs`                                                                                            | Pure, browser-safe storefront helpers (money, quantities, id validation, cookie options, same-origin check, checkout validation)                           |
| `lib/site-admin.ts`                                                                                             | Read-only server adapter for validated public configuration from the shared application database                                                           |
| `lib/privacy-preferences.mjs`                                                                                   | TCGRec catalog and thin adapter over `@repo/cookie-consent`                                                                                                |
| `components/cookie-consent-banner.tsx`                                                                          | TCGRec-styled site-wide banner and footer settings control                                                                                                 |
| `components/otp-form.tsx`                                                                                       | Reusable OTP authentication UI                                                                                                                             |
| `components/account-control-center.tsx`, `lib/account-controls.ts`, `lib/step-up.ts`                            | Native notification, address, accessibility, passkey, device, recovery, export/deletion, and step-up account controls                                      |
| `components/seller-operations-console.tsx`, `app/api/marketplace/seller-tools/route.ts`                         | TCGRec seller-operations UI and thin authenticated proxy to Medusa                                                                                         |
| `lib/referrals.mjs`, `lib/referral-server.ts`, `app/api/referrals/**`                                           | First-party member invite attribution, privacy-preserving visit counts, new-account conversion, and referral dashboard API                                 |
| `app/referrals/page.tsx`, `app/refer/[code]/page.tsx`                                                           | Signed-in referral performance dashboard and public invitation landing                                                                                     |
| `components/site-header.tsx`                                                                                    | Navigation with session-aware sign-in link                                                                                                                 |
| `components/site-footer.tsx`                                                                                    | Footer with game links                                                                                                                                     |
| `components/shopping-list-provider.tsx`                                                                         | Privacy-aware browser shopping-list state shared by shop and card pages                                                                                    |
| `components/shopping-list-page.tsx`                                                                             | Neutral and game-context shopping-list UI, estimates, exports, and internal TCGRec offer actions                                                           |
| `components/gear-catalog.tsx`, `gear-detail.tsx`, `gear-art.tsx`                                                | Medusa-backed gear catalog, product page, and local SVG product art (no hotlinked images)                                                                  |
| `components/add-to-cart-form.tsx`, `cart-view.tsx`, `checkout-form.tsx`, `shop-pages.tsx`                       | Add-to-cart, cart, checkout, and order-confirmation UI                                                                                                     |
| `app/orders/page.tsx`, `components/seller-workspace.tsx`, `app/api/marketplace/orders/unpacking-video/route.ts` | Buyer delivery tracking, verified feedback/cases, and authorized unpacking-video evidence uploads                                                          |
| `app/gift-cards/**`, `components/gift-card-purchase-form.tsx`                                                   | Digital gift-card purchase, private print delivery, and paid-activation UI                                                                                 |
| `app/api/cart/**`, `app/api/checkout/route.ts`                                                                  | Same-origin cart badge, line-item, and checkout endpoints; the cart id lives only in an httpOnly cookie                                                    |
| `app/cards/page.tsx`                                                                                            | Neutral cross-game card-search entry point; it must not render MTG-only filters                                                                            |
| `components/mtg-card-search-page.tsx`                                                                           | Catalog-backed Magic search reused by the canonical game route and `/mtg/*` rewrite                                                                        |
| `app/cards/filters.tsx`                                                                                         | `CardSearchFilters` client component for advanced Magic filter UX                                                                                          |
| `app/api/contact/route.ts`                                                                                      | Persists the contact queue and independently attempts SMTP delivery                                                                                        |
| `app/globals.css`                                                                                               | Single CSS file — all design tokens and utility classes                                                                                                    |
