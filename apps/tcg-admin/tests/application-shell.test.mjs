import assert from "node:assert/strict";
import test from "node:test";

import { assertContainsAll, readSource } from "./support/source.mjs";

test("root layout prevents indexing of the restricted console", async () => {
  const source = await readSource("app/layout.tsx");
  assertContainsAll(
    assert,
    source,
    [
      /default: "TCGRec Admin"/,
      /Restricted TCGRec administration console/,
      /robots: \{ index: false, follow: false, nocache: true \}/,
      /<html lang="en">/,
    ],
    "root layout",
  );
});

test("development does not inject the floating Next.js build indicator", async () => {
  const source = await readSource("../next.config.js");
  assert.match(
    source,
    /devIndicators:\s*\{\s*buildActivity:\s*false,?\s*\}/,
  );
});

test("protected layout authorizes and supplies the fresh identity to the shell", async () => {
  const source = await readSource("app/(protected)/layout.tsx");
  assertContainsAll(
    assert,
    source,
    [
      /dynamic = "force-dynamic"/,
      /await requireConsoleAccess\(\)/,
      /<AdminShell user=\{user\}>/,
    ],
    "protected layout",
  );
});

test("marketplace layout keeps workspace navigation on every marketplace page", async () => {
  const source = await readSource("app/(protected)/marketplace/layout.tsx");
  assertContainsAll(
    assert,
    source,
    [/<MarketplaceNav \/>/, /\{children\}/],
    "marketplace layout",
  );
});

test("database and marketplace adapters use shared package boundaries", async () => {
  const [database, marketplace] = await Promise.all([
    readSource("lib/db.ts"),
    readSource("lib/marketplace.ts"),
  ]);
  assertContainsAll(
    assert,
    database,
    [/getCoreDb/, /export const db = getCoreDb\(\)/],
    "database adapter",
  );
  assertContainsAll(
    assert,
    marketplace,
    [
      /createMarketplaceClient/,
      /MEDUSA_BACKEND_URL/,
      /MARKETPLACE_ASSERTION_SECRET/,
      /AdminIdentity/,
      /userId: actor\.id/,
      /requestId: randomUUID\(\)/,
    ],
    "marketplace adapter",
  );
});
