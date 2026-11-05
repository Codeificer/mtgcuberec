import assert from "node:assert/strict";
import test from "node:test";

import { parseTapTestResults } from "../src/lib/test-results.mjs";

test("TAP output becomes a concise pass and fail report", () => {
  const report = parseTapTestResults(
    `TAP version 13
ok 1 - public routes render
not ok 2 - private routes stay private
ok 3 - optional integration # SKIP unavailable service
1..3
# tests 3
# pass 1
# fail 1
# skipped 1
# duration_ms 42.5`,
    { generatedAt: "2026-10-30T12:00:00.000Z" },
  );

  assert.deepEqual(report, {
    generatedAt: "2026-10-30T12:00:00.000Z",
    command: "npm test -w tcg-admin",
    passed: 1,
    failed: 1,
    skipped: 1,
    durationMs: 42.5,
    tests: [
      { name: "public routes render", status: "passed" },
      { name: "private routes stay private", status: "failed" },
      { name: "optional integration", status: "skipped" },
    ],
  });
});
