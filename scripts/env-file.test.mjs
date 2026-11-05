import assert from "node:assert/strict";
import test from "node:test";

import { readEnvAssignment, upsertEnvAssignment } from "./env-file.mjs";

test("upsertEnvAssignment appends a missing key and keeps existing lines", () => {
  const result = upsertEnvAssignment('MEDUSA_BACKEND_URL="http://localhost:9000"\n', "MEDUSA_PUBLISHABLE_KEY", "pk_1");
  assert.equal(result, 'MEDUSA_BACKEND_URL="http://localhost:9000"\nMEDUSA_PUBLISHABLE_KEY="pk_1"\n');
  assert.equal(upsertEnvAssignment("", "A", "b"), 'A="b"\n');
});

test("upsertEnvAssignment replaces an existing key and ignores comments", () => {
  const source = '# MEDUSA_PUBLISHABLE_KEY="old"\nMEDUSA_PUBLISHABLE_KEY="stale"\nOTHER=1';
  const result = upsertEnvAssignment(source, "MEDUSA_PUBLISHABLE_KEY", "fresh");
  assert.equal(readEnvAssignment(result, "MEDUSA_PUBLISHABLE_KEY"), "fresh");
  assert.equal(readEnvAssignment(result, "OTHER"), "1");
  assert.match(result, /^# MEDUSA_PUBLISHABLE_KEY="old"/);
});
