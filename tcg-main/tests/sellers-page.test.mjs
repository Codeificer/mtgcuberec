import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(
  new URL("../app/sellers/page.tsx", import.meta.url),
  "utf8",
);
const footer = readFileSync(
  new URL("../components/site-footer.tsx", import.meta.url),
  "utf8",
);

test("seller landing moves visitors into the real seller onboarding flow", () => {
  assert.match(page, /canonical: "\/sellers"/);
  assert.match(page, /Create a seller account/);
  assert.match(page, /auth\/signup\?returnTo=%2Fsell/);
  assert.match(page, /auth\/signin\?returnTo=%2Fsell/);

  for (const step of [
    "Create your account",
    "Open your shop",
    "List your first item",
  ]) {
    assert.match(page, new RegExp(step));
  }

  for (const method of [
    "Search exact cards",
    "Upload a CSV",
    "Pair your phone",
    "Use saved lists",
  ]) {
    assert.match(page, new RegExp(method));
  }

  assert.match(page, /Nothing is listed until you publish it/);
  assert.match(page, /sandbox-only/);
  assert.match(footer, /\["For sellers", "\/sellers"\]/);
});
