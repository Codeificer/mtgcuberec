import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("admin support view uses a signed, short-lived, audited handoff", () => {
  const startRoute = read("app/api/auth/impersonation/start/route.ts");
  assert.match(startRoute, /verifyTcgImpersonationToken/);
  assert.match(startRoute, /kind: "handoff"/);
  assert.match(startRoute, /actor\.role !== "ADMIN"/);
  assert.match(startRoute, /isSiteBanActive/);
  assert.match(startRoute, /feedback\.see-as-user\.activate/);
  assert.match(startRoute, /TCG_IMPERSONATION_SESSION_TTL_SECONDS/);
  assert.match(startRoute, /httpOnly: true/);
  assert.match(startRoute, /sameSite: "lax"/);
  assert.match(startRoute, /Referrer-Policy/);
});

test("support view resolves the target identity but blocks mutations", () => {
  const identity = read("lib/impersonation.ts");
  const marketplace = read("lib/marketplace-server.ts");
  const session = read("app/api/auth/session/route.ts");
  const middleware = read("middleware.ts");

  assert.match(identity, /kind: "session"/);
  assert.match(identity, /claims\.targetUserId/);
  assert.match(identity, /user\.bannedAt/);
  assert.match(identity, /isSiteBanActive/);
  assert.match(marketplace, /getActiveTcgImpersonation/);
  assert.match(marketplace, /impersonation\?\.user\.id/);
  assert.match(session, /impersonated: true/);
  assert.match(middleware, /Support user view is read-only/);
  assert.match(middleware, /\["GET", "HEAD", "OPTIONS"\]/);
  assert.match(middleware, /api\/auth\/impersonation\/stop/);
});

test("support view remains visible and can be ended safely", () => {
  const layout = read("app/layout.tsx");
  const styles = read("app/globals.css");
  const stopRoute = read("app/api/auth/impersonation/stop/route.ts");

  assert.match(layout, /Viewing as/);
  assert.match(layout, /Read-only support session/);
  assert.match(layout, /api\/auth\/impersonation\/stop/);
  assert.match(styles, /\.impersonation-banner/);
  assert.match(stopRoute, /rejectCrossOrigin/);
  assert.match(stopRoute, /feedback\.see-as-user\.stop/);
  assert.match(stopRoute, /maxAge: 0/);
});
