import assert from "node:assert/strict";
import test from "node:test";

import {
  assertContainsAll,
  discoverSourceFiles,
  readSource,
} from "./support/source.mjs";

const componentContracts = {
  "components/admin-shell.tsx": [
    /user\.role === "ADMIN"/,
    /item\.href === "\/users"/,
    /canUseCapability/,
    /"VIEW_MARKETPLACE"/,
    /<SignOutButton/,
  ],
  "components/confirm-button.tsx": [
    /type="submit"/,
    /window\.confirm\(message\)/,
    /event\.preventDefault\(\)/,
  ],
  "components/hero-card-picker.tsx": [
    /TCG_HOMEPAGE_HERO_CARD_SLOTS/,
    /trimmed\.length < 2/,
    /\/api\/advertising\/cards\?q=/,
    /current\.some/,
    /current\.length >= TCG_HOMEPAGE_HERO_CARD_SLOTS/,
    /Original vector card/,
    /name="homepageHeroCards"/,
    /JSON\.stringify\(cards\)/,
  ],
  "components/marketplace-nav.tsx": [
    /usePathname/,
    /aria-current=\{active \? "page" : undefined\}/,
    /pathname\.startsWith\(href\)/,
  ],
  "components/marketplace-queue.tsx": [
    /name="q"/,
    /maxLength=\{120\}/,
    /name="status"/,
    /marketplaceAdminAction/,
    /minLength=\{3\}/,
    /maxLength=\{1000\}/,
    /<ConfirmButton/,
    /Marketplace data is temporarily unavailable/,
  ],
  "components/navigation-menu-editor.tsx": [
    /DEFAULT_TCG_NAVIGATION_MENUS/,
    /crypto\.randomUUID/,
    /destination < 0 \|\| destination >= values\.length/,
    /function insertAfter/,
    /function cloneMenus/,
    /function cloneItem/,
    /function duplicateItem/,
    /<PathInput/,
    /list="tcg-navigation-paths"/,
    /Load recommended set/,
    /window\.confirm\(/,
    /depth < 2/,
    /item\.children\.length < 8/,
    /group\.items\.length < 12/,
    /menus\.length < 8/,
    /name="navigationMenus"/,
    /JSON\.stringify\(menus\)/,
  ],
  "components/otp-form.tsx": [
    /"identifier" \| "code"/,
    /channel = \/\^\[/,
    /\/api\/auth\/otp\/send/,
    /\/api\/auth\/otp\/verify/,
    /window\.location\.assign\(returnTo\)/,
    /replace\(\/\\D\/g, ""\)/,
    /code\.length < 4/,
  ],
  "components/page-header.tsx": [
    /className="page-header"/,
    /<h1>\{title\}<\/h1>/,
    /page-header__actions/,
  ],
  "components/pagination.tsx": [
    /if \(pages <= 1\) return null/,
    /Object\.entries\(params\)/,
    /search\.set\("page"/,
    /page > 1/,
    /page < pages/,
  ],
  "components/route-preview-selector.tsx": [
    /useState\(options\[0\]\?\.path \?\? ""\)/,
    /dialogRef\.current\?\.showModal\(\)/,
    /<dialog/,
    /aria-labelledby=\{titleId\}/,
    /<form method="dialog">/,
    /Page \/ slug selection/,
    /onChange=\{\(event\) => setPath\(event\.target\.value\)\}/,
    /href=\{`\$\{baseUrl\}\$\{path\}`\}/,
    /onClick=\{\(\) => dialogRef\.current\?\.close\(\)\}/,
    /Launch page/,
  ],
  "components/shop-ad-builder.tsx": [
    /TCG_SHOP_AD_TEMPLATES/,
    /current\.slice\(0, nextTemplate\.maxItems\)/,
    /trimmed\.length < 2/,
    /encodeURIComponent\(trimmed\)/,
    /current\.some/,
    /current\.length >= templateDefinition\.maxItems/,
    /function updateProduct/,
    /productIndex === index \? \{ \.\.\.product, \[field\]: value \} : product/,
    /name="itemsJson"/,
    /productFieldsComplete/,
    /disabled=\{!hasRequiredItems\}/,
  ],
  "components/shop-ad-preview.tsx": [
    /TCG_SHOP_AD_TEMPLATES\.find/,
    /Array\.from\(\{ length: slotCount \}/,
    /alt=\{item\.name\}/,
    /shopName \|\| "Your shop"/,
  ],
  "components/sign-out-button.tsx": [
    /fetch\("\/api\/auth\/signout", \{ method: "POST" \}\)/,
    /window\.location\.assign\("\/auth\/signin"\)/,
  ],
  "components/status-pill.tsx": [
    /toLowerCase\(\)/,
    /replace\(\/\[\^a-z0-9\]\+\/g, "-"\)/,
    /value\.replace\(\/_\/g, " "\)/,
  ],
};

test("every component has an explicit behavior contract", async () => {
  const discovered = (await discoverSourceFiles())
    .filter((file) => file.startsWith("components/") && file.endsWith(".tsx"))
    .sort();
  assert.deepEqual(discovered, Object.keys(componentContracts).sort());
});

for (const [file, patterns] of Object.entries(componentContracts)) {
  test(`${file} preserves its interaction contract`, async () => {
    const source = await readSource(file);
    assertContainsAll(assert, source, patterns, file);
  });
}

test("admin navigation exposes each destination once", async () => {
  const source = await readSource("components/admin-shell.tsx");
  const hrefs = [...source.matchAll(/\{ href: "([^"]+)", label:/g)].map(
    (match) => match[1],
  );
  assert.equal(new Set(hrefs).size, hrefs.length);
});

test("marketplace navigation exposes each workspace once", async () => {
  const source = await readSource("components/marketplace-nav.tsx");
  const hrefs = [...source.matchAll(/\["([^"]+)", "[^"]+"\]/g)].map(
    (match) => match[1],
  );
  assert.equal(new Set(hrefs).size, hrefs.length);
});
