import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("account center exposes delivery, addresses, passkeys, sessions, data, accessibility, badges, step-up, and recovery", () => {
  const source = read("components/account-control-center.tsx");
  for (const phrase of [
    "Delivery by trigger",
    "Saved shipping addresses",
    "Passwordless devices",
    "Recent sign-ins",
    "Export or delete",
    "Display profile",
    "Trusted account signals",
    "Reverify sensitive changes",
  ])
    assert.match(source, new RegExp(phrase, "i"));
  assert.match(read("app/api/account/route.ts"), /step_up_required/);
  assert.match(read("app/api/auth/passkey/verify/route.ts"), /verifyPasskey/);
  assert.match(read("app/api/auth/recovery/verify/route.ts"), /recoverWithOtp/);
  assert.match(read("components/otp-form.tsx"), /recovery email or phone/i);
  assert.match(read("components/shop-pages.tsx"), /defaultAddress/);
  assert.match(read("components/checkout-form.tsx"), /defaultAddress/);
  assert.match(
    read("components/marketplace-checkout-form.tsx"),
    /defaultAddress/,
  );
});
