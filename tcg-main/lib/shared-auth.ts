import { headers } from "next/headers";
export { normalizeReturnPath } from "@repo/mtg-auth";

/**
 * shared-auth.ts
 *
 * Utilities for TCGRec's native authentication pages.
 *
 * TCGRec owns its own sign-in / sign-up UI (OtpForm component) and proxies
 * OTP send/verify requests to mtg-main's API routes.  This file contains only
 * the helpers that support that pattern — it no longer redirects users to
 * another origin for authentication.
 *
 * The session bridge route (/api/auth/session) reads the shared cookie from
 * mtg-main so the header can show the signed-in user without duplicating auth
 * state.  MTGCUBEREC_URL is still used by that bridge and by the OTP proxy
 * routes; it must never be exposed to the browser.
 */

/**
 * Sanitise a `returnTo` query param so it can only point to a path on the
 * current origin — never an external URL.
 */
/**
 * Returns the public origin of the current request (protocol + host).
 * Used by the session bridge to report the correct origin.
 * Server-side only.
 */
export function requestOrigin(): string {
  const requestHeaders = headers();
  const host = (
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    "localhost:3003"
  )
    .split(",")[0]
    .trim();
  const protocol = (
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https")
  )
    .split(",")[0]
    .trim();

  return `${protocol}://${host}`;
}
