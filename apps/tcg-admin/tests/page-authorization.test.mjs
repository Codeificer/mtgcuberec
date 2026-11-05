import assert from "node:assert/strict";
import test from "node:test";

import { discoverSourceFiles, readSource } from "./support/source.mjs";

test("every protected page authorizes before starting database or service work", async () => {
  const protectedPages = (await discoverSourceFiles()).filter(
    (file) => file.startsWith("app/(protected)/") && file.endsWith("page.tsx"),
  );
  assert.ok(protectedPages.length > 0);
  for (const relativePath of protectedPages) {
    const source = await readSource(relativePath);
    const adminAuthorization = source.indexOf("await requireAdmin(");
    const consoleAuthorization = source.indexOf("await requireConsoleAccess(");
    const marketplaceAuthorization = source.indexOf(
      "await requireMarketplaceCapability(",
    );
    const authorization =
      [adminAuthorization, consoleAuthorization, marketplaceAuthorization]
        .filter((position) => position >= 0)
        .sort((a, b) => a - b)[0] ?? -1;
    const databaseWork = source.indexOf("db.");
    const serviceWork = source.indexOf("await Promise.all(");
    const marketplaceWork = source.indexOf("adminMarketplaceClient(");
    const firstProtectedWork = Math.min(
      ...[databaseWork, serviceWork, marketplaceWork].filter(
        (position) => position >= 0,
      ),
    );
    assert.notEqual(
      authorization,
      -1,
      `${relativePath} must authorize console access`,
    );
    assert.ok(
      authorization < firstProtectedWork,
      `${relativePath} must authorize before protected work`,
    );
  }
});
