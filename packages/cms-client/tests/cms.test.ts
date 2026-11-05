import assert from "node:assert/strict";
import test from "node:test";
import { createCmsClient, unwrapCmsEntry } from "../src/index";

test("adds the shared Strapi API prefix and token", async () => {
  let seen = "";
  let authorization = "";
  const client = createCmsClient({
    baseUrl: "http://cms.test/",
    token: "token",
    fetchImpl: async (input, init) => {
      seen = String(input);
      authorization = new Headers(init?.headers).get("Authorization") ?? "";
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    },
  });
  await client.request("/pages");
  assert.equal(seen, "http://cms.test/api/pages");
  assert.equal(authorization, "Bearer token");
  assert.deepEqual(unwrapCmsEntry({ id: 1, attributes: { title: "About" } }), { id: 1, attributes: { title: "About" }, title: "About" });
});
