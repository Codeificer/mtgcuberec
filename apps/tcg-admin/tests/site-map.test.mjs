import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  ADMIN_SITE_MAP,
  flattenSiteMap,
  PUBLIC_SITE_MAP,
  ROUTE_ALIASES,
  routePreviewOptions,
} from "../src/lib/site-map.mjs";

const require = createRequire(import.meta.url);

async function discoverPageRoutes(rootUrl) {
  const root = fileURLToPath(rootUrl);
  const files = [];

  async function visit(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) await visit(absolute);
      if (entry.isFile() && entry.name === "page.tsx") files.push(absolute);
    }
  }

  await visit(root);
  return files
    .map((file) =>
      path
        .relative(root, path.dirname(file))
        .split(path.sep)
        .filter((segment) => segment && !/^\(.+\)$/.test(segment)),
    )
    .map((segments) => (segments.length ? `/${segments.join("/")}` : "/"))
    .sort();
}

function catalogRoutes(sections) {
  return flattenSiteMap(sections)
    .map((route) => route.path)
    .sort();
}

test("the maintained public site map covers every TCGRec page", async () => {
  const discovered = await discoverPageRoutes(
    new URL("../../../tcg-main/app/", import.meta.url),
  );
  assert.deepEqual(catalogRoutes(PUBLIC_SITE_MAP), discovered);
});

test("the maintained admin site map covers every console page", async () => {
  const discovered = await discoverPageRoutes(
    new URL("../src/app/", import.meta.url),
  );
  assert.deepEqual(catalogRoutes(ADMIN_SITE_MAP), discovered);
});

test("site map paths and compatibility aliases are unambiguous", () => {
  for (const sections of [PUBLIC_SITE_MAP, ADMIN_SITE_MAP]) {
    const paths = flattenSiteMap(sections).map((route) => route.path);
    assert.equal(new Set(paths).size, paths.length);
  }

  const aliasSources = ROUTE_ALIASES.map((alias) => alias.source);
  assert.equal(new Set(aliasSources).size, aliasSources.length);
  assert.ok(ROUTE_ALIASES.every((alias) => alias.destination.startsWith("/")));
});

test("dynamic public route previews use concrete cataloged paths", () => {
  const previewedRoutes = flattenSiteMap(PUBLIC_SITE_MAP).filter(
    (route) => routePreviewOptions(route.path).length > 0,
  );
  assert.ok(previewedRoutes.length >= 8);

  for (const route of previewedRoutes) {
    for (const option of routePreviewOptions(route.path)) {
      assert.ok(option.label);
      assert.ok(option.path.startsWith("/"));
      assert.doesNotMatch(option.path, /\[[^\]]+\]/);
    }
  }

  assert.deepEqual(
    routePreviewOptions("/[page]")
      .slice(0, 3)
      .map((option) => option.path),
    ["/magic-the-gathering", "/pokemon-tcg", "/one-piece-card-game"],
  );
  assert.equal(routePreviewOptions("/users/[id]").length, 0);
});

test("the maintained aliases cover every TCGRec redirect and rewrite", async () => {
  const nextConfig = require(
    fileURLToPath(new URL("../../../tcg-main/next.config.js", import.meta.url)),
  );
  const normalize = (route) =>
    route
      .replace(/:([A-Za-z0-9_]+)\*/g, "[...$1]")
      .replace(/:([A-Za-z0-9_]+)/g, "[$1]");
  const configured = [
    ...(await nextConfig.redirects()).map((route) => ({
      source: normalize(route.source),
      destination: normalize(route.destination),
      behavior: route.permanent ? "Permanent redirect" : "Temporary redirect",
    })),
    ...(await nextConfig.rewrites()).map((route) => ({
      source: normalize(route.source),
      destination: normalize(route.destination),
      behavior: "Rewrite",
    })),
  ].sort((left, right) => left.source.localeCompare(right.source));
  const maintained = [...ROUTE_ALIASES].sort((left, right) =>
    left.source.localeCompare(right.source),
  );

  assert.deepEqual(maintained, configured);
});
