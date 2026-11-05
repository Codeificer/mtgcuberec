import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const sponsoredPage = readFileSync(
  new URL("../app/sponsored-users/page.tsx", import.meta.url),
  "utf8",
);
const feedbackPage = readFileSync(
  new URL("../app/feedback/page.tsx", import.meta.url),
  "utf8",
);
const form = readFileSync(
  new URL("../components/product-feedback-form.tsx", import.meta.url),
  "utf8",
);
const route = readFileSync(
  new URL("../app/api/feedback/route.ts", import.meta.url),
  "utf8",
);
const footer = readFileSync(
  new URL("../components/site-footer.tsx", import.meta.url),
  "utf8",
);

test("sponsored users get a local account signup and guided feedback loop", () => {
  assert.match(sponsoredPage, /auth\/signup\?returnTo=%2Fsponsored-users/);
  assert.match(
    sponsoredPage,
    /ProductFeedbackForm returnTo="\/sponsored-users"/,
  );
  assert.match(sponsoredPage, /Passwordless signup/);
  assert.match(feedbackPage, /ProductFeedbackForm/);
  assert.match(form, /Something isn’t working/);
  assert.match(form, /I have an idea/);
  assert.match(form, /\/api\/auth\/session/);
  assert.match(form, /\/api\/feedback/);
  assert.match(footer, /\["Share feedback", "\/feedback"\]/);
});

test("feedback stays same-origin and is attributed to TCGRec", () => {
  assert.match(route, /rejectCrossOrigin\(request\)/);
  assert.match(route, /session\.user\?\.id/);
  assert.match(route, /sourceSite: "TCGREC"/);
  assert.match(route, /createFeedbackClient/);
  assert.doesNotMatch(form, /MTGCUBEREC_URL|localhost:3001/);
});
