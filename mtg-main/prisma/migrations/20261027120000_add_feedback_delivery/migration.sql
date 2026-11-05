ALTER TABLE "BugReport"
ADD COLUMN "aiTitle" TEXT,
ADD COLUMN "aiBody" TEXT,
ADD COLUMN "aiEnhancedAt" TIMESTAMP(3),
ADD COLUMN "githubIssueNumber" INTEGER,
ADD COLUMN "githubIssueUrl" TEXT,
ADD COLUMN "githubIssueRepository" TEXT,
ADD COLUMN "githubIssueCreatedAt" TIMESTAMP(3);

ALTER TABLE "FeatureRequest"
ADD COLUMN "aiTitle" TEXT,
ADD COLUMN "aiBody" TEXT,
ADD COLUMN "aiEnhancedAt" TIMESTAMP(3),
ADD COLUMN "githubIssueNumber" INTEGER,
ADD COLUMN "githubIssueUrl" TEXT,
ADD COLUMN "githubIssueRepository" TEXT,
ADD COLUMN "githubIssueCreatedAt" TIMESTAMP(3);

-- Deliberately obvious, idempotent QA fixtures for exercising the complete
-- feedback-to-GitHub workflow in local and review environments.
INSERT INTO "BugReport" (
  "id", "title", "description", "status", "sourceSite", "reporterName",
  "reporterEmail", "url", "pathname", "sessionSnapshot", "createdAt", "updatedAt"
) VALUES
  (
    'test_feedback_bug_mobile_filters',
    '[TEST] Card filters reset on mobile navigation',
    E'On a narrow viewport, choose two colors and a mana-value range on the card search page. Open a card, then use the browser back button. The results return unfiltered even though the filter controls still appear selected.\n\nExpected: the results and visible controls restore the same filter state.',
    'OPEN', 'TCGREC', 'QA Mobile', 'qa-mobile@example.invalid',
    'http://localhost:3003/magic-the-gathering/cards?colors=WU&mv=2-4',
    '/magic-the-gathering/cards',
    '{"sessionId":"test-mobile-filter-session","startedAt":"2026-10-27T13:05:00.000Z","viewport":"390x844","locale":"en-US","timezone":"America/Indiana/Indianapolis","events":[{"type":"navigation","timestamp":"2026-10-27T13:06:00.000Z","pathname":"/magic-the-gathering/cards","detail":"Returned from card detail with browser back"}]}'::jsonb,
    NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days'
  ),
  (
    'test_feedback_bug_cart_quantity',
    '[TEST] Marketplace cart quantity can exceed available stock',
    E'Add the final two copies of a listing to the cart in separate tabs, then increase quantity in both tabs. One tab displays a quantity above the seller\'s available inventory until checkout validation runs.\n\nExpected: the cart should surface the inventory conflict immediately and offer the maximum available quantity.',
    'IN_PROGRESS', 'TCGREC', 'QA Commerce', 'qa-commerce@example.invalid',
    'http://localhost:3003/magic-the-gathering/shop/cart',
    '/magic-the-gathering/shop/cart', NULL,
    NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day'
  ),
  (
    'test_feedback_bug_draft_keyboard',
    '[TEST] Draft card selection loses keyboard focus',
    E'During a synchronous draft, select a card with Enter and wait for the next pack. Keyboard focus moves to the page body instead of the first card in the new pack.\n\nExpected: focus should move to a useful heading or the first selectable card and announce the new pack.',
    'OPEN', 'MTGCUBEREC', 'QA Accessibility', 'qa-a11y@example.invalid',
    'http://localhost:3001/drafts/test-draft', '/drafts/test-draft', NULL,
    NOW() - INTERVAL '18 hours', NOW() - INTERVAL '18 hours'
  )
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "FeatureRequest" (
  "id", "summary", "messages", "status", "sourceSite", "requesterName",
  "requesterEmail", "createdAt", "updatedAt"
) VALUES
  (
    'test_feedback_feature_saved_searches',
    '[TEST] Let collectors save and share card searches',
    '[{"role":"user","content":"I rebuild the same foil, language, set, and price filters every week. I want to name a search, receive a stable link, and optionally share it with my playgroup."},{"role":"assistant","content":"Saved searches should preserve game context, all active filters, sorting, and a readable name. Private should be the default, with an explicit share option."}]'::jsonb,
    'NEW', 'TCGREC', 'QA Collector', 'qa-collector@example.invalid',
    NOW() - INTERVAL '4 days', NOW() - INTERVAL '4 days'
  ),
  (
    'test_feedback_feature_cube_changelog',
    '[TEST] Generate a visual cube update changelog',
    '[{"role":"user","content":"When I publish a cube version, create a visual before-and-after changelog showing swaps by color and role."},{"role":"assistant","content":"The changelog should work as a public link and as a downloadable social image, but the owner must preview it before publishing."}]'::jsonb,
    'UNDER_REVIEW', 'MTGCUBEREC', 'QA Cube Owner', 'qa-cube@example.invalid',
    NOW() - INTERVAL '30 hours', NOW() - INTERVAL '20 hours'
  ),
  (
    'test_feedback_feature_price_alerts',
    '[TEST] Add price-drop alerts for shopping-list cards',
    '[{"role":"user","content":"Let me choose a target price for cards on my shopping list and notify me when a marketplace offer reaches it."},{"role":"assistant","content":"The request is for opt-in alerts with per-card thresholds, one digest per day by default, and a direct link to the matching printing."}]'::jsonb,
    'PLANNED', 'TCGREC', 'QA Shopper', 'qa-shopper@example.invalid',
    NOW() - INTERVAL '12 hours', NOW() - INTERVAL '6 hours'
  )
ON CONFLICT ("id") DO NOTHING;
