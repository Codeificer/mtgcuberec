import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  buildFeedbackIssue,
  featureConversationText,
  parseGithubRepository,
} from "../src/lib/feedback-issue.mjs";

test("normalizes GitHub repository configuration", () => {
  assert.deepEqual(parseGithubRepository("owner/core-rec"), {
    owner: "owner",
    repository: "core-rec",
    fullName: "owner/core-rec",
  });
  assert.equal(parseGithubRepository("https://github.com/owner/repo"), null);
  assert.equal(parseGithubRepository("owner"), null);
});

test("builds a PII-free issue from the original feedback", () => {
  const issue = buildFeedbackIssue({
    kind: "bug",
    id: "bug_123",
    sourceSite: "TCGREC",
    originalTitle: "Cart quantity is stale",
    originalBody: "The quantity remains stale after another tab checks out.",
    pathname: "/magic-the-gathering/shop/cart",
  });
  assert.equal(issue.title, "Cart quantity is stale");
  assert.match(issue.body, /## Report/);
  assert.match(issue.body, /Internal feedback ID: `bug_123`/);
  assert.match(
    issue.body,
    /Reported path: `\/magic-the-gathering\/shop\/cart`/,
  );
  assert.doesNotMatch(issue.body, /email|phone/i);
});

test("prefers a reviewed AI draft and formats feature conversations", () => {
  const conversation = featureConversationText([
    { role: "user", content: "I need saved searches." },
    { role: "assistant", content: "They should be private by default." },
  ]);
  assert.match(conversation, /\*\*Requester:\*\* I need saved searches/);
  assert.match(conversation, /\*\*Assistant:\*\* They should be private/);
  const issue = buildFeedbackIssue({
    kind: "feature",
    id: "feature_123",
    sourceSite: "MTGCUBEREC",
    originalTitle: "Saved searches",
    originalBody: conversation,
    aiTitle: "Add private saved card searches",
    aiBody: "## Problem\n\nRepeated filter setup is slow.",
  });
  assert.equal(issue.title, "Add private saved card searches");
  assert.match(issue.body, /Repeated filter setup is slow/);
  assert.doesNotMatch(issue.body, /I need saved searches/);
  assert.match(issue.body, /AI-assisted admin review/);
});

test("feedback migration adds delivery fields and deterministic QA fixtures", async () => {
  const migration = await readFile(
    new URL(
      "../../../mtg-main/prisma/migrations/20261027120000_add_feedback_delivery/migration.sql",
      import.meta.url,
    ),
    "utf8",
  );
  for (const field of [
    "aiTitle",
    "aiBody",
    "githubIssueNumber",
    "githubIssueUrl",
    "githubIssueRepository",
  ]) {
    assert.match(migration, new RegExp(`"${field}"`));
  }
  assert.match(migration, /test_feedback_bug_mobile_filters/);
  assert.match(migration, /test_feedback_feature_saved_searches/);
  assert.match(migration, /ON CONFLICT \("id"\) DO NOTHING/g);
});
