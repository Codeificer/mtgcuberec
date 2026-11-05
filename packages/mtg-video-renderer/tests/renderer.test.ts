import assert from "node:assert/strict";
import test from "node:test";
import { safeRenderPath, validatePositiveNumber } from "../src/index";

test("renderer paths cannot escape their working directory", () => {
  assert.match(safeRenderPath("/tmp/render-root", "render-1/output.mp4"), /^\/tmp\/render-root\//);
  assert.throws(() => safeRenderPath("/tmp/render-root", "../escape.mp4"), /Path traversal/);
  assert.throws(() => safeRenderPath("/tmp/render-root", "../render-root-sibling/escape.mp4"), /Path traversal/);
});

test("renderer numeric validation rejects unsafe values", () => {
  assert.equal(validatePositiveNumber(30, "fps", true), 30);
  assert.throws(() => validatePositiveNumber(1.5, "fps", true), /Invalid fps/);
});
