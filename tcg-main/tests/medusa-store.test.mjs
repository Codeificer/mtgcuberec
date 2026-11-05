import assert from "node:assert/strict";
import test from "node:test";
import {
  StoreError,
  completeCheckout,
  getCart,
  getProductByHandle,
  isStoreConfigured,
  listProducts,
} from "../lib/medusa-store.ts";

const realFetch = globalThis.fetch;
const env = { ...process.env };

function stubFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const call = {
      url: String(url),
      method: init.method ?? "GET",
      headers: init.headers,
      body: init.body ? JSON.parse(init.body) : undefined,
    };
    calls.push(call);
    const { status = 200, body = {} } = handler(call);
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  };
  return calls;
}

test.beforeEach(() => {
  process.env.MEDUSA_BACKEND_URL = "http://medusa.test:9000/";
  process.env.MEDUSA_PUBLISHABLE_KEY = "pk_test";
  process.env.MEDUSA_REGION_ID = "reg_test";
});
test.afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

test("reports unconfigured stores without calling the backend", async () => {
  delete process.env.MEDUSA_PUBLISHABLE_KEY;
  const calls = stubFetch(() => ({}));
  assert.equal(isStoreConfigured(), false);
  await assert.rejects(
    () => listProducts(),
    (error) => error instanceof StoreError && error.kind === "unavailable",
  );
  assert.equal(calls.length, 0);
});

test("maps products with major-unit prices and stock state", async () => {
  const calls = stubFetch(() => ({
    body: {
      count: 1,
      products: [
        {
          id: "prod_1",
          handle: "sleeves",
          title: "Sleeves",
          categories: [{ id: "pcat_1", handle: "sleeves", name: "Sleeves" }],
          options: [{ title: "Color" }],
          variants: [
            {
              id: "variant_a",
              title: "Black",
              manage_inventory: true,
              inventory_quantity: 0,
              calculated_price: {
                calculated_amount: 12.5,
                currency_code: "usd",
              },
            },
            {
              id: "variant_b",
              title: "Mint",
              manage_inventory: true,
              inventory_quantity: 7,
              calculated_price: {
                calculated_amount: 9.99,
                currency_code: "usd",
              },
            },
          ],
        },
      ],
    },
  }));

  const { products, count } = await listProducts({
    q: "sleeve",
    categoryId: "pcat_1",
    limit: 12,
    offset: 12,
  });
  assert.equal(count, 1);
  assert.equal(products[0].fromPrice, 9.99);
  assert.equal(products[0].variants[0].inStock, false);
  assert.equal(products[0].variants[1].available, 7);
  assert.equal(products[0].inStock, true);
  assert.equal(products[0].optionLabel, "Color");

  const call = calls[0];
  assert.match(call.url, /^http:\/\/medusa\.test:9000\/store\/products\?/);
  assert.match(call.url, /region_id=reg_test/);
  assert.match(call.url, /q=sleeve/);
  assert.match(call.url, /category_id=pcat_1/);
  assert.match(call.url, /offset=12/);
  assert.equal(call.headers["x-publishable-api-key"], "pk_test");
});

test("rejects malformed product handles before any request", async () => {
  const calls = stubFetch(() => ({}));
  assert.equal(await getProductByHandle("../admin"), null);
  assert.equal(calls.length, 0);
});

test("returns null for missing or completed carts", async () => {
  stubFetch(() => ({ status: 404, body: { type: "not_found" } }));
  assert.equal(await getCart("cart_missing000000"), null);
  stubFetch(() => ({
    body: { cart: { id: "cart_1", completed_at: "2026-01-01" } },
  }));
  assert.equal(await getCart("cart_done00000000"), null);
});

test("normalises carts and counts items", async () => {
  stubFetch(() => ({
    body: {
      cart: {
        id: "cart_1",
        currency_code: "usd",
        subtotal: 19.98,
        total: 19.98,
        items: [
          {
            id: "cali_1",
            variant_id: "variant_1",
            product_handle: "sleeves",
            product_title: "Sleeves",
            variant_title: "Black",
            quantity: 2,
            unit_price: 9.99,
            total: 19.98,
          },
        ],
      },
    },
  }));
  const cart = await getCart("cart_1");
  assert.equal(cart.itemCount, 2);
  assert.equal(cart.items[0].unitPrice, 9.99);
  assert.equal(cart.subtotal, 19.98);
});

test("maps backend failures to generic error kinds", async () => {
  stubFetch(() => ({
    status: 400,
    body: { code: "insufficient_inventory", message: "secret detail" },
  }));
  await assert.rejects(
    () => getCart("cart_1"),
    (e) =>
      e.kind === "inventory" && e.status === 409 && e.message === "inventory",
  );
  stubFetch(() => ({ status: 400, body: { message: "bad" } }));
  await assert.rejects(
    () => getCart("cart_1"),
    (e) => e.kind === "invalid" && e.status === 400,
  );
  stubFetch(() => ({ status: 500, body: { message: "stack trace" } }));
  await assert.rejects(
    () => getCart("cart_1"),
    (e) => e.kind === "unavailable" && e.status === 503,
  );
  globalThis.fetch = async () => {
    throw new Error("ECONNREFUSED");
  };
  await assert.rejects(
    () => getCart("cart_1"),
    (e) => e.kind === "unavailable",
  );
});

test("checkout runs address, shipping, payment session, then completion in order", async () => {
  const calls = stubFetch((call) => {
    if (call.url.endsWith("/payment-collections"))
      return { body: { payment_collection: { id: "paycol_1" } } };
    if (call.url.endsWith("/complete"))
      return { body: { type: "order", order: { id: "order_1" } } };
    return { body: {} };
  });

  const orderId = await completeCheckout("cart_1", {
    email: "buyer@example.com",
    firstName: "Ada",
    lastName: "Lovelace",
    address1: "1 Main St",
    address2: "",
    city: "Austin",
    province: "TX",
    postalCode: "78701",
    phone: "",
    shippingOptionId: "so_1",
  });

  assert.equal(orderId, "order_1");
  assert.deepEqual(
    calls.map((call) => `${call.method} ${new URL(call.url).pathname}`),
    [
      "POST /store/carts/cart_1",
      "POST /store/carts/cart_1/shipping-methods",
      "POST /store/payment-collections",
      "POST /store/payment-collections/paycol_1/payment-sessions",
      "POST /store/carts/cart_1/complete",
    ],
  );
  assert.equal(calls[0].body.shipping_address.country_code, "us");
  assert.equal(calls[0].body.email, "buyer@example.com");
  assert.equal(calls[1].body.option_id, "so_1");
  assert.equal(calls[3].body.provider_id, "pp_system_default");
});

test("checkout fails when the cart does not complete into an order", async () => {
  stubFetch((call) => {
    if (call.url.endsWith("/payment-collections"))
      return { body: { payment_collection: { id: "paycol_1" } } };
    if (call.url.endsWith("/complete"))
      return { body: { type: "cart", cart: {} } };
    return { body: {} };
  });
  await assert.rejects(
    () =>
      completeCheckout("cart_1", {
        email: "a@b.co",
        firstName: "A",
        lastName: "B",
        address1: "1 Main",
        address2: "",
        city: "Austin",
        province: "TX",
        postalCode: "78701",
        phone: "",
        shippingOptionId: "so_1",
      }),
    (error) => error instanceof StoreError && error.kind === "invalid",
  );
});

test("digital checkout skips the shipping address and shipping method", async () => {
  const calls = stubFetch((call) => {
    if (call.url.endsWith("/payment-collections"))
      return { body: { payment_collection: { id: "paycol_1" } } };
    if (call.url.endsWith("/complete"))
      return { body: { type: "order", order: { id: "order_1" } } };
    return { body: {} };
  });
  await completeCheckout(
    "cart_1",
    {
      email: "buyer@example.com",
      firstName: "Ada",
      lastName: "Lovelace",
      address1: "1 Main St",
      address2: "",
      city: "Austin",
      province: "TX",
      postalCode: "78701",
      phone: "",
      shippingOptionId: "",
    },
    false,
  );
  assert.deepEqual(
    calls.map((call) => new URL(call.url).pathname),
    [
      "/store/carts/cart_1",
      "/store/payment-collections",
      "/store/payment-collections/paycol_1/payment-sessions",
      "/store/carts/cart_1/complete",
    ],
  );
  assert.equal(calls[0].body.shipping_address, undefined);
  assert.equal(calls[0].body.billing_address.country_code, "us");
});
