import assert from "node:assert/strict";
import test from "node:test";

import {
  hasAdminAccess,
  hasConsoleCandidateAccess,
  isTrustedMutationOrigin,
  normalizeAdminReturnPath,
  parseAdminEmailAllowlist,
} from "../src/lib/access-policy.mjs";

test("requires an ADMIN role and honors the optional email allowlist", () => {
  assert.equal(hasAdminAccess(null, []), false);
  assert.equal(
    hasAdminAccess({ role: "USER", email: "admin@example.com" }, []),
    false,
  );
  assert.equal(
    hasAdminAccess({ role: "ADMIN", email: "admin@example.com" }, []),
    true,
  );
  assert.equal(
    hasAdminAccess({ role: "ADMIN", email: "ADMIN@example.com" }, [
      "admin@example.com",
    ]),
    true,
  );
  assert.equal(
    hasAdminAccess({ role: "ADMIN", email: "other@example.com" }, [
      "admin@example.com",
    ]),
    false,
  );
});

test("allows moderator candidates through middleware while server authorization verifies grants", () => {
  assert.equal(
    hasConsoleCandidateAccess(
      { role: "MODERATOR", email: "mod@example.com" },
      [],
    ),
    true,
  );
  assert.equal(
    hasConsoleCandidateAccess({ role: "USER", email: "user@example.com" }, []),
    false,
  );
  assert.equal(
    hasConsoleCandidateAccess({ role: "ADMIN", email: "other@example.com" }, [
      "admin@example.com",
    ]),
    false,
  );
});

test("normalizes the configured admin email allowlist", () => {
  assert.deepEqual(
    parseAdminEmailAllowlist(
      " Admin@example.com,second@example.com, admin@example.com ",
    ),
    ["admin@example.com", "second@example.com"],
  );
  assert.deepEqual(parseAdminEmailAllowlist(undefined), []);
});

test("keeps post-auth return paths on the admin origin", () => {
  assert.equal(normalizeAdminReturnPath("/users?page=2"), "/users?page=2");
  assert.equal(normalizeAdminReturnPath("https://evil.example"), "/");
  assert.equal(normalizeAdminReturnPath("//evil.example"), "/");
});

test("accepts only same-origin mutation requests", () => {
  assert.equal(
    isTrustedMutationOrigin("http://localhost:3004", "localhost:3004", "http"),
    true,
  );
  assert.equal(
    isTrustedMutationOrigin(
      "https://admin.tcgrec.app",
      "admin.tcgrec.app",
      "https",
    ),
    true,
  );
  assert.equal(
    isTrustedMutationOrigin(
      "https://evil.example",
      "admin.tcgrec.app",
      "https",
    ),
    false,
  );
  assert.equal(
    isTrustedMutationOrigin(null, "admin.tcgrec.app", "https"),
    false,
  );
});
