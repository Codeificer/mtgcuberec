import assert from "node:assert/strict";
import test from "node:test";
import {
  giftCardLineMetadata,
  isGiftCardCode,
  normalizeGiftCardCode,
  parseGiftCardPurchase,
  purchaseFromLineMetadata,
} from "../src/index";
import {
  decryptGiftCardValue,
  encryptGiftCardValue,
  generateGiftCardAccessToken,
  generateGiftCardCode,
  hashGiftCardValue,
} from "../src/server";

const purchase = {
  variantId: "variant_01M5FRR5E251MFP3ADTEJQF6ZJ",
  deliveryMethod: "EMAIL",
  recipientName: "Grace Hopper",
  recipientEmail: "GRACE@example.com",
  senderName: "Ada",
  message: "Build something wonderful.",
};

test("validates and normalizes email and print purchases", () => {
  const email = parseGiftCardPurchase(purchase);
  assert.equal(email.ok, true);
  if (email.ok) assert.equal(email.data.recipientEmail, "grace@example.com");

  const print = parseGiftCardPurchase({
    ...purchase,
    deliveryMethod: "print",
    recipientEmail: "",
  });
  assert.equal(print.ok, true);
  if (print.ok) assert.equal(print.data.recipientEmail, null);

  assert.equal(
    parseGiftCardPurchase({ ...purchase, recipientEmail: "bad" }).ok,
    false,
  );
  assert.equal(
    parseGiftCardPurchase({ ...purchase, senderName: "" }).ok,
    false,
  );
});

test("round trips order-line metadata", () => {
  const parsed = parseGiftCardPurchase(purchase);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(
    purchaseFromLineMetadata(giftCardLineMetadata(parsed.data)),
    {
      deliveryMethod: "EMAIL",
      recipientName: "Grace Hopper",
      recipientEmail: "grace@example.com",
      senderName: "Ada",
      message: "Build something wonderful.",
    },
  );
});

test("generates, normalizes, hashes, and encrypts gift-card credentials", () => {
  const code = generateGiftCardCode();
  assert.ok(isGiftCardCode(code));
  assert.equal(
    normalizeGiftCardCode(code.toLowerCase().replaceAll("-", " ")),
    code,
  );
  assert.equal(hashGiftCardValue(code), hashGiftCardValue(code));
  const secret = "test-secret-that-is-at-least-thirty-two-characters";
  const encrypted = encryptGiftCardValue(code, secret);
  assert.notEqual(encrypted, code);
  assert.equal(decryptGiftCardValue(encrypted, secret), code);
  assert.ok(generateGiftCardAccessToken().length >= 32);
});
