import assert from "node:assert/strict";
import test from "node:test";
import {
  AuthServiceError,
  createTcgImpersonationToken,
  createMtgAuthClient,
  createOtpService,
  normalizeReturnPath,
  resolveTcgImpersonationSecret,
  resolvePostAuthRedirect,
  otpSendRequestSchema,
  verifyTcgImpersonationToken,
} from "../src";

test("normalizes email and phone OTP identifiers", () => {
  assert.deepEqual(
    otpSendRequestSchema.parse({
      identifier: " Me@Example.COM ",
      channel: "email",
    }),
    {
      identifier: "me@example.com",
      channel: "email",
    },
  );
  assert.deepEqual(
    otpSendRequestSchema.parse({
      identifier: "+1 (317) 555-0100",
      channel: "phone",
    }),
    {
      identifier: "+13175550100",
      channel: "phone",
    },
  );
});

test("post-auth redirects allow only configured application origins", () => {
  assert.equal(
    resolvePostAuthRedirect({
      callbackUrl: "/profile",
      currentOrigin: "http://localhost:3001",
      fallback: "/cubes",
    }),
    "/profile",
  );
  assert.equal(
    resolvePostAuthRedirect({
      callbackUrl: "https://evil.test",
      currentOrigin: "http://localhost:3001",
      fallback: "/cubes",
    }),
    "/cubes",
  );
  assert.equal(
    resolvePostAuthRedirect({
      callbackUrl: "http://localhost:3003/cards",
      currentOrigin: "http://localhost:3001",
      allowedOrigins: ["http://localhost:3003"],
      fallback: "/cubes",
    }),
    "http://localhost:3003/cards",
  );
});

test("stores, verifies, and consumes an OTP through injected infrastructure", async () => {
  const values = new Map<string, string>();
  const deliveries: unknown[] = [];
  const service = createOtpService({
    generateCode: () => "123456",
    store: {
      async get(key) {
        return values.get(key) ?? null;
      },
      async set(key, value) {
        values.set(key, value);
      },
      async delete(key) {
        values.delete(key);
      },
    },
    async deliver(message) {
      deliveries.push(message);
    },
  });

  await service.send({ identifier: "USER@example.com", channel: "email" });
  assert.equal(values.get("otp:user@example.com"), "123456");
  assert.equal(deliveries.length, 1);
  assert.equal(
    await service.verify({
      identifier: "user@example.com",
      channel: "email",
      code: "000000",
    }),
    false,
  );
  assert.equal(
    await service.verify({
      identifier: "user@example.com",
      channel: "email",
      code: "123456",
    }),
    true,
  );
  assert.equal(values.size, 0);
});

test("the account client uses the stable MTGCubeRec OTP endpoint and preserves errors", async () => {
  let requestUrl = "";
  const client = createMtgAuthClient({
    baseUrl: "http://accounts.test",
    fetchImpl: async (input) => {
      requestUrl = String(input);
      return new Response(
        JSON.stringify({ ok: false, error: "Delivery is unavailable." }),
        {
          status: 503,
          headers: { "content-type": "application/json" },
        },
      );
    },
  });

  await assert.rejects(
    client.sendOtp({ identifier: "user@example.com", channel: "email" }),
    (error: unknown) =>
      error instanceof AuthServiceError &&
      error.status === 503 &&
      error.message === "Delivery is unavailable.",
  );
  assert.equal(requestUrl, "http://accounts.test/api/auth/otp/send");
});

test("the account client completes the NextAuth callback and returns its session cookie", async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  const client = createMtgAuthClient({
    baseUrl: "http://accounts.test",
    fetchImpl: async (input, init) => {
      requests.push({ url: String(input), init });
      if (requests.length === 1) {
        return new Response(JSON.stringify({ csrfToken: "csrf-token" }), {
          headers: {
            "content-type": "application/json",
            "set-cookie": "next-auth.csrf-token=csrf-cookie; Path=/; HttpOnly",
          },
        });
      }
      return new Response(JSON.stringify({ url: "http://accounts.test/" }), {
        headers: {
          "content-type": "application/json",
          "set-cookie":
            "next-auth.session-token=session-value; Path=/; HttpOnly",
        },
      });
    },
  });

  const result = await client.verifyOtp(
    { identifier: "USER@example.com", channel: "email", code: "123456" },
    "existing=value",
  );

  assert.equal(requests[0]?.url, "http://accounts.test/api/auth/csrf");
  assert.equal(
    requests[1]?.url,
    "http://accounts.test/api/auth/callback/email-otp",
  );
  assert.match(
    String(
      requests[1]?.init?.headers &&
        (requests[1].init.headers as Record<string, string>).cookie,
    ),
    /next-auth\.csrf-token=csrf-cookie/,
  );
  assert.deepEqual(result.setCookies, [
    "next-auth.session-token=session-value; Path=/; HttpOnly",
  ]);
});

test("the account client verifies a recovery OTP without creating a session", async () => {
  let request: { url: string; init?: RequestInit } | undefined;
  const client = createMtgAuthClient({
    baseUrl: "http://accounts.test",
    fetchImpl: async (input, init) => {
      request = { url: String(input), init };
      return new Response(JSON.stringify({ ok: true }), {
        headers: { "content-type": "application/json" },
      });
    },
  });

  await client.verifyOtpCode(
    { identifier: "backup@example.com", channel: "email", code: "123456" },
    "next-auth.session-token=value",
  );

  assert.equal(request?.url, "http://accounts.test/api/auth/otp/verify-only");
  assert.equal(
    (request?.init?.headers as Record<string, string>).cookie,
    "next-auth.session-token=value",
  );
});

test("the account client recovers the original account through the authority", async () => {
  let requestUrl = "";
  const client = createMtgAuthClient({
    baseUrl: "http://accounts.test",
    fetchImpl: async (input) => {
      requestUrl = String(input);
      return new Response(JSON.stringify({ ok: true, userId: "user-1" }), {
        headers: {
          "content-type": "application/json",
          "set-cookie": "next-auth.session-token=recovered; Path=/; HttpOnly",
        },
      });
    },
  });

  const result = await client.recoverWithOtp({
    identifier: "backup@example.com",
    channel: "email",
    code: "123456",
  });

  assert.equal(requestUrl, "http://accounts.test/api/auth/recovery/verify");
  assert.equal(result.userId, "user-1");
  assert.equal(result.setCookies.length, 1);
});

test("return paths cannot escape the current application origin", () => {
  assert.equal(
    normalizeReturnPath("/magic-the-gathering/shop?sort=price"),
    "/magic-the-gathering/shop?sort=price",
  );
  assert.equal(normalizeReturnPath("//example.com/steal"), "/");
  assert.equal(normalizeReturnPath("https://example.com"), "/");
});

test("the account client reads identity from the site-neutral shared-session endpoint", async () => {
  let requestUrl = "";
  const client = createMtgAuthClient({
    baseUrl: "http://accounts.test",
    fetchImpl: async (input) => {
      requestUrl = String(input);
      return new Response(
        JSON.stringify({ user: { id: "user-1", role: "USER" } }),
        {
          headers: { "content-type": "application/json" },
        },
      );
    },
  });

  const session = await client.getSession("next-auth.session-token=value");

  assert.equal(requestUrl, "http://accounts.test/api/auth/shared-session");
  assert.equal(session.user?.id, "user-1");
});

test("support impersonation tokens are signed, scoped, normalized, and expiring", () => {
  const secret = "a-32-character-support-secret-value";
  const now = Date.UTC(2026, 9, 30, 12, 0, 0);
  const token = createTcgImpersonationToken(
    {
      kind: "handoff",
      actorUserId: "admin-1",
      targetUserId: "user-1",
      feedbackId: "bug-1",
      returnTo: "//attacker.example/escape",
      ttlSeconds: 60,
    },
    secret,
    now,
  );

  assert.deepEqual(
    verifyTcgImpersonationToken(token, secret, { kind: "handoff", now }),
    {
      version: 1,
      kind: "handoff",
      actorUserId: "admin-1",
      targetUserId: "user-1",
      feedbackId: "bug-1",
      returnTo: "/",
      issuedAt: now / 1000,
      expiresAt: now / 1000 + 60,
    },
  );
  assert.equal(
    verifyTcgImpersonationToken(token, secret, {
      kind: "session",
      now,
    }),
    null,
  );
  assert.equal(verifyTcgImpersonationToken(`${token}x`, secret, { now }), null);
  assert.equal(
    verifyTcgImpersonationToken(token, secret, { now: now + 60_000 }),
    null,
  );
});

test("support impersonation secrets require production configuration", () => {
  assert.equal(resolveTcgImpersonationSecret(undefined, "production"), null);
  assert.equal(
    resolveTcgImpersonationSecret(undefined, "development")?.length,
    44,
  );
  assert.equal(
    resolveTcgImpersonationSecret(
      "configured-secret-with-at-least-32-characters",
      "production",
    ),
    "configured-secret-with-at-least-32-characters",
  );
});
