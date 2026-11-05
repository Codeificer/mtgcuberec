import assert from "node:assert/strict";
import test from "node:test";
import {
  FeedbackServiceError,
  bugReportInputSchema,
  createFeedbackClient,
  featureRequestInputSchema,
} from "../src";

test("normalizes valid bug and feature feedback", () => {
  assert.deepEqual(
    bugReportInputSchema.parse({
      title: "  Cards disappear  ",
      description: "  The second card disappears after sorting.  ",
      sourceSite: "TCGREC",
    }),
    {
      title: "Cards disappear",
      description: "The second card disappears after sorting.",
      sourceSite: "TCGREC",
    },
  );

  assert.equal(
    featureRequestInputSchema.parse({
      summary: "  Let me compare two decks side by side.  ",
      messages: [{ role: "user", content: " Compare two decks. " }],
      email: "tester@example.com",
    }).sourceSite,
    "MTGCUBEREC",
  );
});

test("requires the matching follow-up destination", () => {
  assert.equal(
    bugReportInputSchema.safeParse({
      title: "Card image fails",
      description: "The card image does not load on mobile.",
      contactMethod: "email",
    }).success,
    false,
  );
});

test("the feedback client uses stable server endpoints and forwards cookies", async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  const client = createFeedbackClient({
    baseUrl: "http://feedback.test",
    fetchImpl: async (input, init) => {
      requests.push({ url: String(input), init });
      return new Response(JSON.stringify({ success: true, id: "bug-1" }), {
        headers: { "content-type": "application/json" },
      });
    },
  });

  const result = await client.submitBug(
    {
      title: "Card image fails",
      description: "The card image does not load on mobile.",
      sourceSite: "TCGREC",
    },
    "next-auth.session-token=value",
  );

  assert.deepEqual(result, { id: "bug-1" });
  assert.equal(requests[0]?.url, "http://feedback.test/api/bug-report");
  assert.equal(
    (requests[0]?.init?.headers as Record<string, string>).cookie,
    "next-auth.session-token=value",
  );
});

test("the feedback client preserves service errors", async () => {
  const client = createFeedbackClient({
    baseUrl: "http://feedback.test",
    fetchImpl: async () =>
      new Response(JSON.stringify({ error: "Try again later." }), {
        status: 429,
        headers: { "content-type": "application/json" },
      }),
  });

  await assert.rejects(
    client.submitFeature({
      summary: "Please add a comparison view.",
      messages: [{ role: "user", content: "Please add a comparison view." }],
      sourceSite: "TCGREC",
    }),
    (error: unknown) =>
      error instanceof FeedbackServiceError &&
      error.status === 429 &&
      error.message === "Try again later.",
  );
});
