import assert from "node:assert/strict";
import test from "node:test";

import { createMtgClient, MtgApiError } from "../src/index";

test("serializes replacement filters and authentication consistently", async () => {
  const originalFetch = globalThis.fetch;
  let request: { url: string; init?: RequestInit } | undefined;
  globalThis.fetch = (async (input, init) => {
    request = { url: String(input), init };
    return new Response(
      JSON.stringify({
        source_oracle_id: "source",
        replacements: [],
        total: 0,
        page: 2,
        page_size: 25,
        has_next: false,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const client = createMtgClient({
      baseUrl: "http://analysis.test",
      apiKey: "secret",
    });
    await client.cards.replacements("source", {
      sameColorOnly: true,
      targetColors: ["W", "U"],
      page: 2,
      pageSize: 25,
    });

    const url = new URL(request?.url ?? "");
    assert.equal(url.pathname, "/v1/cards/source/replacements");
    assert.equal(url.searchParams.get("same_color_only"), "true");
    assert.equal(url.searchParams.get("target_colors"), "W,U");
    assert.equal(url.searchParams.get("page"), "2");
    assert.equal(url.searchParams.get("page_size"), "25");
    assert.equal(
      new Headers(request?.init?.headers).get("Authorization"),
      "Bearer secret",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("surfaces structured API failures", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ code: "NO_CARD", message: "Missing card" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    })) as typeof fetch;

  try {
    const client = createMtgClient({ baseUrl: "http://analysis.test" });
    await assert.rejects(
      () => client.cards.get("missing"),
      (error: unknown) =>
        error instanceof MtgApiError &&
        error.status === 404 &&
        error.error.code === "NO_CARD",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
