import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("neutral live card search spans games while contextual search stays scoped", () => {
  const directory = readFileSync(
    new URL("../lib/card-directory.ts", import.meta.url),
    "utf8",
  );
  const globalSearch = readFileSync(
    new URL("../lib/global-search.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    directory,
    /if \(!cardGame \|\| \(game && cardGame\.slug !== game\.slug\)\) return false/,
  );
  assert.match(directory, /card\.name.*card\.game.*card\.type.*card\.role/s);
  assert.match(globalSearch, /searchCuratedCards\(\s*query,\s*activeGame/);
  assert.match(globalSearch, /\.\.\.cardItems,[\s\S]*\.\.\.curatedCardItems/);
});

test("the neutral and Magic routes use separate search pages with an MTG short rewrite", () => {
  const gameTool = readFileSync(
    new URL("../app/[page]/[tool]/page.tsx", import.meta.url),
    "utf8",
  );
  const nextConfig = readFileSync(
    new URL("../next.config.js", import.meta.url),
    "utf8",
  );
  assert.match(gameTool, /game\.slug === "magic-the-gathering"/);
  assert.match(gameTool, /MtgCardSearchPage/);
  assert.match(gameTool, /CrossGameCardSearchPage/);
  assert.match(nextConfig, /source: ["']\/mtg\/:path\*["']/);
  assert.match(nextConfig, /destination: ["']\/magic-the-gathering\/:path\*["']/);
});
