import assert from "node:assert/strict";
import test from "node:test";
import {
  createMarketplaceClient,
  createServiceAssertion,
  verifyServiceAssertion,
} from "../src/index";

const secret = "a-development-secret-that-is-long-enough";

test("signs and verifies short-lived user assertions", () => {
  const token = createServiceAssertion({
    userId: "user_1",
    requestId: "req_1",
    audience: "marketplace",
    secret,
    now: 100,
  });
  assert.equal(
    verifyServiceAssertion(token, { audience: "marketplace", secret, now: 110 })
      ?.userId,
    "user_1",
  );
  assert.equal(
    verifyServiceAssertion(token, { audience: "other", secret, now: 110 }),
    null,
  );
  assert.equal(
    verifyServiceAssertion(token, {
      audience: "marketplace",
      secret,
      now: 200,
    }),
    null,
  );
});

test("rejects forged assertions", () => {
  const token = createServiceAssertion({
    userId: "user_1",
    requestId: "req_1",
    audience: "marketplace",
    secret,
    now: 100,
  });
  assert.equal(
    verifyServiceAssertion(`${token}x`, {
      audience: "marketplace",
      secret,
      now: 110,
    }),
    null,
  );
});

test("sends signed identity and idempotency only through the injected server client", async () => {
  let captured: { url: string; headers: Headers; method: string } | undefined;
  const client = createMarketplaceClient({
    baseUrl: "https://commerce.example",
    secret,
    audience: "marketplace",
    fetchImpl: async (input, init) => {
      captured = {
        url: String(input),
        headers: new Headers(init?.headers),
        method: String(init?.method),
      };
      return new Response(JSON.stringify({ offer: { id: "coff_1" } }), {
        status: 201,
        headers: { "content-type": "application/json" },
      });
    },
  });
  await client.createOffer(
    { userId: "user_1", requestId: "req_1" },
    { inventoryItemId: "sinv_1" },
    "idem_123456789012",
  );
  assert.equal(
    captured?.url,
    "https://commerce.example/marketplace/internal/offers",
  );
  assert.equal(captured?.method, "POST");
  assert.equal(captured?.headers.get("x-idempotency-key"), "idem_123456789012");
  assert.equal(
    verifyServiceAssertion(captured?.headers.get("x-tcgrec-assertion") ?? "", {
      audience: "marketplace",
      secret,
    })?.userId,
    "user_1",
  );
});

test("submits seller feedback through the signed internal order route", async () => {
  let captured:
    { url: string; method: string; body: string | undefined } | undefined;
  const client = createMarketplaceClient({
    baseUrl: "https://commerce.example",
    secret,
    audience: "marketplace",
    fetchImpl: async (input, init) => {
      captured = {
        url: String(input),
        method: String(init?.method),
        body: init?.body?.toString(),
      };
      return new Response(JSON.stringify({ feedback: { id: "sfdb_1" } }), {
        status: 201,
      });
    },
  });
  await client.leaveFeedback(
    { userId: "buyer_1", requestId: "req_2" },
    {
      sellerOrderId: "sord_12345678",
      rating: 5,
      comment: "Arrived safely.",
      itemAsDescribed: true,
      confirmsReceipt: true,
    },
    "idem_123456789013",
  );
  assert.equal(
    captured?.url,
    "https://commerce.example/marketplace/internal/orders/feedback",
  );
  assert.equal(captured?.method, "POST");
  assert.match(captured?.body ?? "", /sord_12345678/);
});

test("updates the seller default ship-from address through the signed seller route", async () => {
  let captured: { url: string; method: string; body?: string } | undefined;
  const client = createMarketplaceClient({
    baseUrl: "https://commerce.example",
    secret,
    audience: "marketplace",
    fetchImpl: async (input, init) => {
      captured = {
        url: String(input),
        method: String(init?.method),
        body: String(init?.body ?? ""),
      };
      return new Response(JSON.stringify({ seller: { id: "msel_123" } }));
    },
  });
  await client.updateSellerShipFromAddress(
    { userId: "seller_1", requestId: "req_address" },
    {
      shipFromAddress: {
        name: "Seller Example",
        street1: "123 Main St",
        city: "Indianapolis",
        state: "IN",
        zip: "46201",
        country: "US",
      },
    },
    "idem_address_123456789",
  );
  assert.equal(
    captured?.url,
    "https://commerce.example/marketplace/internal/seller",
  );
  assert.equal(captured?.method, "PATCH");
  assert.match(captured?.body ?? "", /123 Main St/);
});

test("authorizes and registers unpacking video evidence through signed order routes", async () => {
  const calls: Array<{ url: string; method: string }> = [];
  const client = createMarketplaceClient({
    baseUrl: "https://commerce.example",
    secret,
    audience: "marketplace",
    fetchImpl: async (input, init) => {
      calls.push({ url: String(input), method: String(init?.method) });
      return new Response(JSON.stringify({ video: null, eligible: true }), {
        status: 200,
      });
    },
  });
  const actor = { userId: "buyer_1", requestId: "req_video" };
  await client.unpackingVideo(actor, "sord_12345678");
  await client.registerUnpackingVideo(
    actor,
    {
      sellerOrderId: "sord_12345678",
      url: "https://cdn.example/unpacking.mp4",
      objectKey: "marketplace/orders/buyer/unpacking.mp4",
      originalFilename: "unpacking.mp4",
      mimeType: "video/mp4",
      sizeBytes: 1024,
    },
    "idem_video_123456789",
  );
  assert.equal(
    calls[0]?.url,
    "https://commerce.example/marketplace/internal/orders/unpacking-video?sellerOrderId=sord_12345678",
  );
  assert.equal(calls[0]?.method, "GET");
  assert.equal(
    calls[1]?.url,
    "https://commerce.example/marketplace/internal/orders/unpacking-video",
  );
  assert.equal(calls[1]?.method, "POST");
});

test("registers packing evidence and updates explicit buyer sharing", async () => {
  const calls: Array<{ url: string; method: string }> = [];
  const client = createMarketplaceClient({
    baseUrl: "https://commerce.example",
    secret,
    audience: "marketplace",
    fetchImpl: async (input, init) => {
      calls.push({ url: String(input), method: String(init?.method) });
      return new Response(JSON.stringify({ video: null, eligible: true }), {
        status: 200,
      });
    },
  });
  const actor = { userId: "seller_1", requestId: "req_packing" };
  await client.packingVideo(actor, "sord_12345678");
  await client.registerPackingVideo(
    actor,
    {
      sellerOrderId: "sord_12345678",
      url: "https://cdn.example/packing.mp4",
      objectKey: "marketplace/orders/seller/packing.mp4",
      originalFilename: "packing.mp4",
      mimeType: "video/mp4",
      sizeBytes: 1024,
      shareWithBuyer: false,
    },
    "idem_packing_123456789",
  );
  await client.updatePackingVideoSharing(
    actor,
    { sellerOrderId: "sord_12345678", shareWithBuyer: true },
    "idem_sharing_123456789",
  );
  assert.match(calls[0]?.url ?? "", /orders\/packing-video\?sellerOrderId=/);
  assert.deepEqual(
    calls.map((call) => call.method),
    ["GET", "POST", "PATCH"],
  );
});

test("opens and replies to a marketplace case through signed participant routes", async () => {
  const calls: Array<{ url: string; method: string }> = [];
  const client = createMarketplaceClient({
    baseUrl: "https://commerce.example",
    secret,
    audience: "marketplace",
    fetchImpl: async (input, init) => {
      calls.push({ url: String(input), method: String(init?.method) });
      return new Response(JSON.stringify({ case: { id: "mcas_12345678" } }), {
        status: 201,
      });
    },
  });
  const actor = { userId: "buyer_1", requestId: "req_case" };
  await client.openCase(
    actor,
    {
      sellerOrderId: "sord_12345678",
      category: "DAMAGED_ITEM",
      subject: "Card arrived damaged",
      message: "The mailer was intact but the card has a new crease.",
    },
    "idem_case_123456789",
  );
  await client.caseMessage(
    actor,
    "mcas_12345678",
    {
      caseId: "mcas_12345678",
      message: "I have added more details for the seller.",
    },
    "idem_case_123456790",
  );
  assert.deepEqual(calls, [
    {
      url: "https://commerce.example/marketplace/internal/cases",
      method: "POST",
    },
    {
      url: "https://commerce.example/marketplace/internal/cases/mcas_12345678/messages",
      method: "POST",
    },
  ]);
});
