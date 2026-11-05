import assert from "node:assert/strict";
import test from "node:test";
import { createEmailService, escapeHtml } from "../src/index";

test("escapes email HTML and supports injected transports", async () => {
  assert.equal(escapeHtml(`<a href="x">O'Reilly & Co</a>`), "&lt;a href=&quot;x&quot;&gt;O&#039;Reilly &amp; Co&lt;/a&gt;");
  let from = "";
  const service = createEmailService({
    defaultFrom: "sender@example.com",
    transport: { sendMail: async (message: { from?: string }) => { from = message.from ?? ""; } } as never,
  });
  await service.send({ to: "user@example.com", subject: "Hi" });
  assert.equal(from, "sender@example.com");
});
