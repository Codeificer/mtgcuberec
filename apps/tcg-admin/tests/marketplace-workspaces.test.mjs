import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../src/app/(protected)/marketplace/", import.meta.url);

test("marketplace operations are separated into focused, searchable queues", () => {
  const workspaces = [
    "support",
    "cases",
    "sellers",
    "listings",
    "orders",
    "payouts",
    "reports",
    "audit",
  ];
  for (const workspace of workspaces) {
    const source = readFileSync(new URL(`${workspace}/page.tsx`, root), "utf8");
    assert.match(source, /requireMarketplaceCapability\(\s*"VIEW_MARKETPLACE"/);
  }

  const overview = readFileSync(new URL("page.tsx", root), "utf8");
  assert.match(overview, /Find a marketplace case/);
  assert.match(overview, /Priority work/);
});

test("high-volume marketplace queues preserve server-side search and pagination", () => {
  const queueHelper = readFileSync(
    new URL("../src/lib/marketplace-admin.ts", import.meta.url),
    "utf8",
  );
  assert.match(queueHelper, /MARKETPLACE_PAGE_SIZE = 50/);
  assert.match(queueHelper, /params\.set\("q", query\)/);
  assert.match(queueHelper, /params\.set\("status", status\)/);
  assert.match(queueHelper, /offset/);

  const apiRoute = readFileSync(
    new URL(
      "../../medusa-backend/src/api/marketplace/internal/admin/[resource]/route.ts",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(apiRoute, /request\.query\.q/);
  assert.ok(
    (apiRoute.match(/\.\.\.\(q \? \{ q \} : \{\}\)/g) ?? []).length >= 6,
  );
});

test("marketplace mutations refresh their dedicated workspaces", () => {
  const actions = readFileSync(
    new URL("../src/app/actions.ts", import.meta.url),
    "utf8",
  );
  assert.match(actions, /resource === "offers" \? "listings" : resource/);
  assert.match(actions, /revalidatePath\("\/marketplace\/support"\)/);
});

test("customer case review keeps human workflow and risk assistance capability-gated", () => {
  const detail = readFileSync(new URL("cases/[id]/page.tsx", root), "utf8");
  assert.match(detail, /"RESOLVE_ORDERS"/);
  assert.match(detail, /marketplaceAdminAction/);
  assert.match(detail, /Risk summaries assist review only/);
  assert.match(detail, /buyerHistory/);
  assert.match(detail, /sellerHistory/);
});
