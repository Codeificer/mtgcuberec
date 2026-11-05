import assert from "node:assert/strict";
import test from "node:test";
import { sellerFeedbackStatus } from "../lib/seller-feedback.ts";

test("opens verified feedback only after shipment and only once", () => {
  assert.equal(sellerFeedbackStatus("PAID", false), "waiting");
  assert.equal(sellerFeedbackStatus("SHIPPED", false), "available");
  assert.equal(sellerFeedbackStatus("DELIVERED", false), "available");
  assert.equal(sellerFeedbackStatus("SHIPPED", true), "published");
  assert.equal(sellerFeedbackStatus("REFUNDED", false), "unavailable");
  assert.equal(sellerFeedbackStatus("made-up-state", false), "unavailable");
});
