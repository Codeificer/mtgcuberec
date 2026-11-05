import assert from "node:assert/strict";
import test from "node:test";
import { readFile, stat } from "node:fs/promises";

test("renders the admin-selected homepage ad with a labeled house-ad fallback", async () => {
  const [homepage, component, loader] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/ad-slot.tsx", import.meta.url), "utf8"),
    readFile(new URL("../lib/get-slot-ad.ts", import.meta.url), "utf8"),
  ]);

  assert.match(homepage, /getTcgSlotAd\(["']tcgrec_homepage_banner["']\)/);
  assert.match(homepage, /<HomepageBannerAd ad=\{homepageBannerAd\}\s*\/>/);
  assert.match(component, /aria-label="Advertisement"/);
  assert.match(component, /data-ad-slot=\{placement\}/);
  assert.match(component, /placement="tcgrec_homepage_banner"/);
  assert.match(component, /href="\/shop"/);
  assert.match(component, /if \(!ad\) return <GearHouseAd \/>/);
  assert.match(loader, /adPlacement\.findFirst/);
  assert.match(loader, /adType: \{ in: \["custom_image", "shop_cards"\] \}/);
  assert.match(loader, /creativeData: true/);
  assert.match(component, /shop-card-ad--\$\{creative\.template\}/);
  assert.match(component, /creative\.items\.map/);
  assert.match(component, /TCG_SHOP_AD_TEMPLATES\.find/);
  assert.match(component, /Shop featured \{mediaKind\}/);
  assert.match(component, /rel: "noopener noreferrer sponsored"/);
});

test("styles the product spotlight and mosaic as distinct responsive galleries", async () => {
  const styles = await readFile(
    new URL("../app/globals.css", import.meta.url),
    "utf8",
  );

  assert.match(styles, /\.shop-card-ad--product-spotlight/);
  assert.match(styles, /\.shop-card-ad--product-mosaic/);
  assert.match(styles, /grid-row: 1 \/ 3/);
});

test("ships the local example ad artwork referenced by the component", async () => {
  const component = await readFile(
    new URL("../components/ad-slot.tsx", import.meta.url),
    "utf8",
  );
  const artwork = await stat(
    new URL("../public/ads/tcgrec-gear-house-ad.webp", import.meta.url),
  );

  assert.match(component, /\/ads\/tcgrec-gear-house-ad\.webp/);
  assert.ok(artwork.isFile());
  assert.ok(artwork.size > 10_000);
});
