import assert from "node:assert/strict";
import test from "node:test";
import {
  createEasyPostShipping,
  ShippingProviderError,
} from "./easypost-shipping";

const address = {
  name: "Seller Example",
  street1: "123 Main St",
  city: "Indianapolis",
  state: "IN",
  zip: "46201",
  country: "US",
};

test("normalizes live shipment rates and buys the order-bound label", async () => {
  const requests: Array<{ url: string; method: string; body?: string }> = [];
  const fetcher: typeof fetch = async (input, init) => {
    requests.push({
      url: String(input),
      method: String(init?.method ?? "GET"),
      body: String(init?.body ?? ""),
    });
    if (String(input).endsWith("/shipments"))
      return new Response(
        JSON.stringify({
          id: "shp_123",
          rates: [
            {
              id: "rate_2",
              carrier: "UPS",
              service: "Ground",
              rate: "9.75",
              currency: "USD",
              delivery_days: 3,
            },
            {
              id: "rate_1",
              carrier: "USPS",
              service: "GroundAdvantage",
              rate: "5.25",
              currency: "USD",
              delivery_days: 4,
            },
          ],
        }),
      );
    if (String(input).endsWith("/buy"))
      return new Response(
        JSON.stringify({
          id: "shp_123",
          tracking_code: "9400000000000000000000",
          selected_rate: {
            id: "rate_1",
            carrier: "USPS",
            service: "GroundAdvantage",
            rate: "5.25",
            currency: "USD",
          },
          postage_label: { label_pdf_url: "https://labels.example/one.pdf" },
        }),
      );
    return new Response(JSON.stringify({ id: "shp_123", reference: "sord_1" }));
  };
  const provider = createEasyPostShipping("test-key", fetcher);
  const quote = await provider.rates({
    reference: "sord_1",
    fromAddress: address,
    toAddress: { ...address, name: "Buyer Example" },
    parcel: { length: 10, width: 7, height: 1, weight: 4 },
  });
  assert.deepEqual(
    quote.rates.map((rate) => rate.amountMinor),
    [525, 975],
  );
  const label = await provider.purchase({
    shipmentId: quote.shipmentId,
    rateId: quote.rates[0].id,
    reference: "sord_1",
  });
  assert.equal(label.labelUrl, "https://labels.example/one.pdf");
  assert.equal(label.trackingNumber, "9400000000000000000000");
  assert.match(requests[0].body ?? "", /label_format/);
});

test("rejects an unconfigured provider and a quote from another order", async () => {
  await assert.rejects(
    () =>
      createEasyPostShipping("", fetch).rates({
        reference: "sord_1",
        fromAddress: address,
        toAddress: address,
        parcel: { length: 10, width: 7, height: 1, weight: 4 },
      }),
    (error: unknown) =>
      error instanceof ShippingProviderError && error.status === 503,
  );
  const provider = createEasyPostShipping(
    "test-key",
    async () =>
      new Response(JSON.stringify({ id: "shp_123", reference: "sord_other" })),
  );
  await assert.rejects(
    () =>
      provider.purchase({
        shipmentId: "shp_123",
        rateId: "rate_123",
        reference: "sord_1",
      }),
    (error: unknown) =>
      error instanceof ShippingProviderError &&
      error.code === "shipment_mismatch",
  );
});
