import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

async function importTypeScript(relativePath, replacements = new Map()) {
  let source = await readFile(new URL(relativePath, import.meta.url), "utf8");
  for (const [from, to] of replacements) source = source.replaceAll(from, to);
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  return import(
    `data:text/javascript;base64,${Buffer.from(output).toString("base64")}`
  );
}

test("formats dates and account initials, including empty values", async () => {
  const { formatDate, initials } = await importTypeScript(
    "../src/lib/format.ts",
  );
  assert.equal(formatDate(null), "—");
  assert.match(formatDate("2026-10-27T12:30:00.000Z"), /Oct 27, 2026/);
  assert.equal(initials("Ada Lovelace"), "AL");
  assert.equal(initials("  single  "), "S");
  assert.equal(initials(null, "operator@example.com"), "O");
  assert.equal(initials(), "?");
});

test("builds bounded marketplace queue state and preserves active filters", async () => {
  const inputUrl = new URL("../src/lib/admin-inputs.mjs", import.meta.url).href;
  const { MARKETPLACE_PAGE_SIZE, marketplaceQueueState } =
    await importTypeScript(
      "../src/lib/marketplace-admin.ts",
      new Map([["@/lib/admin-inputs.mjs", inputUrl]]),
    );
  assert.equal(MARKETPLACE_PAGE_SIZE, 50);
  const state = marketplaceQueueState(
    { page: "3", q: `  ${"x".repeat(140)}  `, status: "open" },
    ["ALL", "OPEN"],
  );
  assert.equal(state.page, 3);
  assert.equal(state.query.length, 120);
  assert.equal(state.status, "OPEN");
  assert.equal(state.params.get("limit"), "50");
  assert.equal(state.params.get("offset"), "100");
  assert.equal(state.params.get("q"), "x".repeat(120));
  assert.equal(state.params.get("status"), "OPEN");

  const fallback = marketplaceQueueState(
    { page: "bad", status: "unknown" },
    ["ALL", "HELD"],
    "HELD",
  );
  assert.equal(fallback.page, 1);
  assert.equal(fallback.status, "HELD");
  assert.equal(fallback.params.get("status"), "HELD");
  assert.equal(fallback.params.has("q"), false);
});

test("calculates marketplace pages and formats minor currency units", async () => {
  const inputUrl = new URL("../src/lib/admin-inputs.mjs", import.meta.url).href;
  const { marketplacePages, formatMarketplaceMoney } = await importTypeScript(
    "../src/lib/marketplace-admin.ts",
    new Map([["@/lib/admin-inputs.mjs", inputUrl]]),
  );
  assert.equal(marketplacePages(0), 1);
  assert.equal(marketplacePages(50), 1);
  assert.equal(marketplacePages(51), 2);
  assert.equal(formatMarketplaceMoney(12345), "$123.45");
  assert.match(formatMarketplaceMoney(12345, "eur"), /123\.45/);
});
