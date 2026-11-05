import assert from "node:assert/strict";
import test from "node:test";
import {
  cardSearchParams,
  catalogSetSearchParams,
  createCatalogClient,
} from "../src/index";

test("serializes catalog filters", () => {
  assert.equal(
    cardSearchParams({ q: "bolt", colors: ["R"], page: 2 }).toString(),
    "q=bolt&colors=R&page=2",
  );
});

test("serializes exact-printing seller facets", () => {
  assert.equal(
    cardSearchParams({
      scryfallId: "12345678-1234-1234-1234-123456789abc",
      q: "Sol Ring",
      set: "Commander Masters",
      collectorNumber: "396",
      finish: "foil",
      includePrintings: true,
    }).toString(),
    "scryfallId=12345678-1234-1234-1234-123456789abc&q=Sol+Ring&set=Commander+Masters&collectorNumber=396&finish=foil&includePrintings=true",
  );
});

test("serializes advanced public catalog facets", () => {
  assert.equal(
    cardSearchParams({
      colors: ["U", "R"],
      exactColors: true,
      supertypes: ["Legendary"],
      types: ["Creature"],
      subtypes: ["Wizard"],
      keywords: ["Flying", "Ward"],
      formats: ["commander"],
      powerMin: 2,
      toughnessMax: 5,
      priceMax: 10,
      includeTokens: true,
    }).toString(),
    "colors=U%2CR&exactColors=true&supertypes=Legendary&types=Creature&subtypes=Wizard&keywords=Flying%2CWard&formats=commander&powerMin=2&toughnessMax=5&priceMax=10&includeTokens=true",
  );
});

test("serializes catalog set discovery state", () => {
  assert.equal(
    catalogSetSearchParams({
      q: "masters",
      sort: "name",
      release: "upcoming",
      page: 2,
      pageSize: 24,
    }).toString(),
    "q=masters&sort=name&release=upcoming&page=2&pageSize=24",
  );
});

test("loads set metadata through the catalog boundary", async () => {
  let requested = "";
  const client = createCatalogClient({
    baseUrl: "http://catalog.test",
    fetchImpl: async (url) => {
      requested = String(url);
      return new Response(
        JSON.stringify({
          items: [{ code: "cmm", name: "Commander Masters" }],
          total: 1,
          page: 1,
          pageSize: 24,
          totalPages: 1,
        }),
      );
    },
  });
  const result = await client.sets({ q: "cmm" });
  assert.equal(requested, "http://catalog.test/api/cards/sets?q=cmm");
  assert.equal(result.items[0]?.code, "cmm");
});

test("returns an empty catalog result when upstream is unavailable", async () => {
  const client = createCatalogClient({
    baseUrl: "http://catalog.test",
    fetchImpl: async () => {
      throw new Error("offline");
    },
  });
  assert.deepEqual(await client.search({ q: "bolt" }), {
    items: [],
    total: 0,
    page: 1,
    pageSize: 20,
    totalPages: 0,
  });
});

test("preserves caller headers when adding the catalog user agent", async () => {
  let headers: HeadersInit | undefined;
  const client = createCatalogClient({
    baseUrl: "http://catalog.test",
    userAgent: "TCGRec/1.0",
    requestInit: { headers: { Authorization: "Bearer secret" } },
    fetchImpl: async (_url, init) => {
      headers = init?.headers;
      return new Response(
        JSON.stringify({
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          totalPages: 0,
        }),
      );
    },
  });

  await client.search({});
  const normalized = new Headers(headers);
  assert.equal(normalized.get("authorization"), "Bearer secret");
  assert.equal(normalized.get("user-agent"), "TCGRec/1.0");
});
