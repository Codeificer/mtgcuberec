import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("advertising controls select and create shared image ads per registered TCGRec slot", async () => {
  const [page, actions, navigation, builder, cardRoute, styles] =
    await Promise.all([
      readFile(
        new URL("../src/app/(protected)/advertising/page.tsx", import.meta.url),
        "utf8",
      ),
      readFile(new URL("../src/app/actions.ts", import.meta.url), "utf8"),
      readFile(
        new URL("../src/components/admin-shell.tsx", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../src/components/shop-ad-builder.tsx", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../src/app/api/advertising/cards/route.ts", import.meta.url),
        "utf8",
      ),
      readFile(new URL("../src/app/globals.css", import.meta.url), "utf8"),
    ]);

  assert.match(page, /await requireAdmin\("\/advertising"\)/);
  assert.match(page, /TCG_AD_SLOTS\.map/);
  assert.match(page, /action=\{selectTcgAdAction\}/);
  assert.match(page, /TCGRec Gear house ad \(default\)/);
  assert.match(actions, /export async function selectTcgAdAction/);
  assert.match(actions, /assertTrustedMutationRequest\(\)/);
  assert.match(actions, /transaction\.adPlacement\.deleteMany/);
  assert.match(actions, /transaction\.adPlacement\.create/);
  assert.match(actions, /recordAudit\([\s\S]*?"advertising\.selection-update"/);
  assert.match(page, /<ShopAdBuilder \/>/);
  assert.match(actions, /export async function createTcgShopAdAction/);
  assert.match(
    actions,
    /createTcgShopAdAction[\s\S]*?assertTrustedMutationRequest\(\)[\s\S]*?requireAdmin\("\/advertising"\)[\s\S]*?adUnit\.create/,
  );
  assert.match(actions, /"advertising\.shop-creative-create"/);
  assert.match(actions, /adType: "shop_cards"/);
  assert.match(builder, /TCG_SHOP_AD_TEMPLATES\.map/);
  assert.match(builder, /\/api\/advertising\/cards\?q=/);
  assert.match(builder, /name="itemsJson"/);
  assert.match(builder, /mediaKind === "products"/);
  assert.match(builder, /visibleProducts/);
  assert.match(builder, /templateDefinition\.minItems/);
  assert.match(styles, /\.shop-ad-preview--product-spotlight/);
  assert.match(styles, /\.shop-ad-preview--product-mosaic/);
  assert.match(cardRoute, /await getAdminIdentity\(\)/);
  assert.match(cardRoute, /createCatalogClient/);
  assert.match(navigation, /href: "\/advertising", label: "Advertising"/);
});
