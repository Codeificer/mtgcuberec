const assert = require("node:assert/strict");
const test = require("node:test");
const {
  AnalysisJobTypeSchema,
  parseAnalysisJobPayload,
} = require("../dist/index.js");

test("analysis job contracts accept registered job types and payloads", () => {
  assert.equal(AnalysisJobTypeSchema.parse("ingest_set"), "ingest_set");
  assert.deepEqual(parseAnalysisJobPayload("ingest_set", { setCode: "TST" }), {
    setCode: "TST",
  });
});

test("analysis job contracts reject unknown jobs and malformed payloads", () => {
  assert.throws(() => AnalysisJobTypeSchema.parse("unknown_job"));
  assert.throws(() => parseAnalysisJobPayload("analyze_pair", { card_a_oracle_id: "one" }));
});
