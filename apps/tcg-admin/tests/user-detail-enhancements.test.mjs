import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("shows marketplace totals and retained sign-in infrastructure on user detail", () => {
  const page = read("../src/app/(protected)/users/[id]/page.tsx");
  const summary = read("../src/lib/user-commerce.ts");
  const marketplace = read(
    "../../medusa-backend/src/api/marketplace/internal/admin/[resource]/route.ts",
  );

  assert.match(page, /Marketplace activity/);
  assert.match(page, /Items available/);
  assert.match(page, /Total listing value/);
  assert.match(page, /Total sales/);
  assert.match(page, /Sign-in IP and device history/);
  assert.match(summary, /account-summary/);
  assert.match(marketplace, /case "account-summary"/);
  assert.match(marketplace, /grossSalesMinor/);
  assert.match(marketplace, /buyerSpendMinor/);
});

test("reviews related accounts side by side without replacing the user page", () => {
  const page = read("../src/app/(protected)/users/[id]/page.tsx");
  const summary = read("../src/lib/user-commerce.ts");
  const marketplace = read(
    "../../medusa-backend/src/api/marketplace/internal/admin/[resource]/route.ts",
  );

  assert.match(page, /searchParams\?: \{ compare\?: string \}/);
  assert.match(page, /Side-by-side account comparison/);
  assert.match(page, /Review side by side/);
  assert.match(page, /comparison-grid/);
  assert.match(page, /Close comparison/);
  assert.match(page, /Items both accounts currently offer/);
  assert.match(page, /Saved and historical address comparison/);
  assert.match(page, /Exact distance unavailable without geocoded coordinates/);
  assert.match(summary, /account-comparison/);
  assert.match(marketplace, /case "account-comparison"/);
  assert.match(marketplace, /leftAvailableItems/);
  assert.match(marketplace, /uniqueAddresses/);
  assert.doesNotMatch(page, /href=\{`\/users\/\$\{candidate\.userId\}`\}/);
});

test("offers buying, selling, article, and full-site restrictions", () => {
  const page = read("../src/app/(protected)/users/[id]/page.tsx");
  const actions = read("../src/app/actions.ts");
  const schema = read("../../../mtg-main/prisma/schema.prisma");

  assert.match(page, /TCGRec feature access/);
  assert.match(page, /Use the TCGRec site ban above to[\s\S]*ban everything/);
  assert.match(page, /TCGREC_FEATURES\.map/);
  assert.match(actions, /updateFeatureBanAction/);
  assert.match(actions, /syncMarketplaceSellerRestriction/);
  assert.match(
    schema,
    /enum TcgFeature[\s\S]*BUY_MARKETPLACE[\s\S]*SELL_MARKETPLACE[\s\S]*PUBLISH_ARTICLES/,
  );
  assert.match(schema, /model UserFeatureBan/);
});
