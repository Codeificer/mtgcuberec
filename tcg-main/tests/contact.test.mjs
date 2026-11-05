import assert from "node:assert/strict";
import test from "node:test";
import {
  escapeHtml,
  topicLabel,
  validateContactPayload,
} from "../lib/contact.mjs";

test("validates and normalizes a complete contact message", () => {
  const result = validateContactPayload({
    name: "  Test\nUser  ",
    email: "TEST@EXAMPLE.COM ",
    topic: "game-request",
    message: " Please add another supported game. ",
    website: "",
  });

  assert.equal(result.ok, true);
  assert.equal(result.spam, false);
  assert.deepEqual(result.data, {
    name: "Test User",
    email: "test@example.com",
    topic: "game-request",
    message: "Please add another supported game.",
  });
  assert.equal(topicLabel(result.data.topic), "Game request");
});

test("rejects invalid public contact payloads", () => {
  assert.deepEqual(
    validateContactPayload({
      name: "T",
      email: "invalid",
      topic: "unknown",
      message: "short",
    }),
    { ok: false, error: "Enter a name between 2 and 100 characters." },
  );
  assert.equal(
    validateContactPayload({
      name: "Test User",
      email: "invalid",
      topic: "other",
      message: "A sufficiently long message.",
    }).error,
    "Enter a valid email address.",
  );
});

test("silently accepts honeypot submissions without delivery data", () => {
  assert.deepEqual(validateContactPayload({ website: "spam.example" }), {
    ok: true,
    spam: true,
  });
});

test("escapes user content before inserting it into HTML email", () => {
  assert.equal(
    escapeHtml('<script>alert("x")</script> & goodbye'),
    "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; goodbye",
  );
});
