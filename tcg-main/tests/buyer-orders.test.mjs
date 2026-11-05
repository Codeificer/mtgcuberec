import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buyerOrderProgress } from "../lib/buyer-order-progress.ts";
import {
  hasUnpackingVideoSignature,
  MAX_UNPACKING_VIDEO_BYTES,
  unpackingVideoExtension,
} from "../lib/unpacking-video.ts";

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("maps seller fulfillment into buyer-facing delivery progress", () => {
  assert.deepEqual(
    buyerOrderProgress("SHIPPED")?.map((step) => step.status),
    ["complete", "current", "upcoming"],
  );
  assert.deepEqual(
    buyerOrderProgress("DELIVERED")?.map((step) => step.status),
    ["complete", "complete", "current"],
  );
  assert.equal(buyerOrderProgress("REFUNDED"), null);
});

test("accepts supported video containers by MIME type and signature", () => {
  const mp4 = new Uint8Array([
    0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
  ]);
  const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]);
  assert.equal(unpackingVideoExtension("video/mp4"), "mp4");
  assert.equal(unpackingVideoExtension("video/x-msvideo"), null);
  assert.equal(hasUnpackingVideoSignature(mp4, "video/mp4"), true);
  assert.equal(hasUnpackingVideoSignature(webm, "video/webm"), true);
  assert.equal(hasUnpackingVideoSignature(mp4, "video/webm"), false);
  assert.equal(MAX_UNPACKING_VIDEO_BYTES, 100 * 1024 * 1024);
});

test("buyer orders expose tracking, feedback, and transaction video upload", () => {
  const component = read("components/seller-workspace.tsx");
  const route = read("app/api/marketplace/orders/unpacking-video/route.ts");
  const medusaOrders = read(
    "../apps/medusa-backend/src/api/marketplace/internal/orders/route.ts",
  );
  const account = read("app/auth/account/page.tsx");
  assert.match(component, /buyer-delivery-progress/);
  assert.match(component, /Add an unpacking video/);
  assert.match(component, /Seller packing video/);
  assert.match(component, /Publish verified feedback/);
  assert.match(route, /unpackingVideo<\{/);
  assert.match(route, /hasUnpackingVideoSignature/);
  assert.match(route, /storage\.delete/);
  assert.match(medusaOrders, /shipping_label: _shippingLabel/);
  assert.match(account, /href="\/orders"/);
});
