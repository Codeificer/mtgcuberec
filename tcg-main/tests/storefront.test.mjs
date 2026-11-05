import assert from "node:assert/strict";
import test from "node:test";
import {
  CART_COOKIE,
  cartCookieOptions,
  clampQuantity,
  formatMoney,
  isSameOrigin,
  isStoreId,
  orderCookieOptions,
  parseQuantity,
  validateCheckoutPayload,
} from "../lib/storefront.mjs";

const validCheckout = {
  email: " Buyer@Example.com ",
  firstName: "Ada",
  lastName: "Lovelace",
  address1: "1 Main St",
  address2: "",
  city: "Austin",
  province: "tx",
  postalCode: "78701",
  phone: "",
  shippingOptionId: "so_01M5FRR5363PSWFMC61HG0DWXA",
};

test("formats Medusa v2 major-unit prices without dividing by 100", () => {
  assert.equal(formatMoney(9.99, "usd"), "$9.99");
  assert.equal(formatMoney("24.97", "USD"), "$24.97");
  assert.equal(formatMoney(0), "$0.00");
  assert.equal(formatMoney(null), "—");
  assert.equal(formatMoney(undefined), "—");
  assert.equal(formatMoney("abc"), "—");
});

test("clamps UI quantities and strictly parses API quantities", () => {
  assert.equal(clampQuantity("3"), 3);
  assert.equal(clampQuantity(0), 1);
  assert.equal(clampQuantity(-4), 1);
  assert.equal(clampQuantity(99), 10);
  assert.equal(clampQuantity("nope"), 1);
  assert.equal(parseQuantity(2), 2);
  assert.equal(parseQuantity(0), null);
  assert.equal(parseQuantity(11), null);
  assert.equal(parseQuantity("2"), null);
  assert.equal(parseQuantity(1.5), null);
});

test("recognises only well-formed Medusa identifiers", () => {
  assert.ok(isStoreId("cart", "cart_01M5FWRZ0HGVP9TSV6RMQXM6PW"));
  assert.ok(isStoreId("line", "cali_01M5FWRZ97WABZEW31P5RFGRBW"));
  assert.ok(isStoreId("variant", "variant_01M5FRR5E251MFP3ADTEJQF6ZJ"));
  assert.ok(isStoreId("order", "order_01M5FRSBE9R39MSFCTC38J3NSA"));
  assert.ok(!isStoreId("cart", "cart_../../admin"));
  assert.ok(!isStoreId("cart", "variant_01M5FRR5E251MFP3ADTEJQF6ZJ"));
  assert.ok(!isStoreId("cart", undefined));
  assert.ok(!isStoreId("unknown", "cart_01M5FWRZ0HGVP9TSV6RMQXM6PW"));
});

test("cart cookies are httpOnly, lax, 30 days, and secure in production", () => {
  assert.equal(CART_COOKIE, "tcgrec_cart");
  const dev = cartCookieOptions(false);
  const prod = cartCookieOptions(true);
  assert.equal(dev.httpOnly, true);
  assert.equal(dev.sameSite, "lax");
  assert.equal(dev.secure, false);
  assert.equal(dev.path, "/");
  assert.equal(dev.maxAge, 30 * 24 * 60 * 60);
  assert.equal(prod.secure, true);
  assert.equal(orderCookieOptions(true).maxAge, 24 * 60 * 60);
  assert.equal(orderCookieOptions(true).httpOnly, true);
});

test("same-origin guard rejects cross-site and unproven requests", () => {
  const host = "localhost:3003";
  assert.ok(isSameOrigin({ origin: "http://localhost:3003", host }));
  assert.ok(!isSameOrigin({ origin: "https://evil.example", host }));
  assert.ok(!isSameOrigin({ origin: "not a url", host }));
  assert.ok(isSameOrigin({ host, secFetchSite: "same-origin" }));
  assert.ok(!isSameOrigin({ host, secFetchSite: "cross-site" }));
  assert.ok(!isSameOrigin({ host }));
  assert.ok(!isSameOrigin({ origin: "http://localhost:3003" }));
  assert.ok(
    isSameOrigin({
      origin: "https://tcgrec.app",
      host: "internal:3003",
      forwardedHost: "tcgrec.app",
    }),
  );
});

test("accepts and normalises a valid US checkout", () => {
  const result = validateCheckoutPayload(validCheckout);
  assert.equal(result.ok, true);
  assert.equal(result.data.email, "buyer@example.com");
  assert.equal(result.data.province, "TX");
});

test("allows digital-only checkout without a shipping method", () => {
  const result = validateCheckoutPayload(
    { ...validCheckout, shippingOptionId: "" },
    { requiresShipping: false },
  );
  assert.equal(result.ok, true);
  assert.equal(result.data.shippingOptionId, "");
});

test("rejects invalid checkout fields with field-level errors", () => {
  const cases = [
    [{ email: "nope" }, "email"],
    [{ firstName: "" }, "firstName"],
    [{ lastName: "  " }, "lastName"],
    [{ address1: "x" }, "address1"],
    [{ city: "" }, "city"],
    [{ province: "ZZ" }, "province"],
    [{ postalCode: "ABCDE" }, "postalCode"],
    [{ postalCode: "7870" }, "postalCode"],
    [{ phone: "call me maybe" }, "phone"],
    [{ shippingOptionId: "so_../x" }, "shippingOptionId"],
  ];
  for (const [override, field] of cases) {
    const result = validateCheckoutPayload({ ...validCheckout, ...override });
    assert.equal(result.ok, false, field);
    assert.equal(result.field, field);
  }
  assert.equal(validateCheckoutPayload(null).ok, false);
  assert.equal(validateCheckoutPayload([]).ok, false);
});

test("rejects honeypot submissions and strips line breaks", () => {
  assert.equal(
    validateCheckoutPayload({ ...validCheckout, website: "http://spam" }).ok,
    false,
  );
  const result = validateCheckoutPayload({
    ...validCheckout,
    address1: "1 Main\r\nSt",
  });
  assert.equal(result.ok, true);
  assert.equal(result.data.address1, "1 Main St");
});
