import assert from "node:assert/strict";
import test from "node:test";
import { analyzeCardFrame, centeredCardCrop } from "../lib/card-scan-camera.ts";

function patternedFrame(width, height, shift = 0) {
  const bytes = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const value = (x + y + shift) % 6 < 3 ? 45 : 215;
    const offset = (y * width + x) * 4;
    bytes.set([value, value, value, 255], offset);
  }
  return bytes;
}

test("centers a portrait card guide inside portrait and landscape cameras", () => {
  assert.deepEqual(centeredCardCrop(1080, 1920), { x: 65, y: 296, width: 950, height: 1328 });
  const landscape = centeredCardCrop(1920, 1080);
  assert.ok(landscape.x > 0 && landscape.y > 0);
  assert.ok(Math.abs(landscape.width / landscape.height - 63 / 88) < 0.01);
});

test("requires a detailed card-like frame to remain steady before capture", () => {
  const first = analyzeCardFrame(patternedFrame(18, 24), 18, 24, null);
  assert.equal(first.cardLike, true);
  assert.equal(first.steady, false);
  const stable = analyzeCardFrame(patternedFrame(18, 24), 18, 24, first.signature);
  assert.equal(stable.steady, true);
  const dark = analyzeCardFrame(new Uint8ClampedArray(18 * 24 * 4), 18, 24, null);
  assert.equal(dark.cardLike, false);
});
