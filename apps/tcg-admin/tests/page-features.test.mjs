import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import {
  assertContainsAll,
  discoverSourceFiles,
  readSource,
} from "./support/source.mjs";

const pageContracts = {
  "app/(protected)/page.tsx": [
    /requireConsoleAccess\("\/"\)/,
    /actor\.role !== "ADMIN"/,
    /redirect\("\/users"\)/,
    /db\.user\.count/,
    /tcgContactSubmission\.count/,
    /bugReport\.count/,
    /featureRequest\.count/,
    /tcgAdminAuditLog\.findMany/,
  ],
  "app/(protected)/advertising/page.tsx": [
    /requireAdmin\("\/advertising"\)/,
    /TCG_AD_SLOTS\.map/,
    /selectTcgAdAction/,
    /TCGRec Gear house ad \(default\)/,
    /<ShopAdBuilder/,
  ],
  "app/(protected)/audit/page.tsx": [
    /requireAdmin\("\/audit"\)/,
    /tcgAdminAuditLog\.findMany/,
    /tcgAdminAuditLog\.count/,
    /<Pagination/,
  ],
  "app/(protected)/contacts/page.tsx": [
    /requireAdmin\("\/contacts"\)/,
    /tcgContactSubmission\.findMany/,
    /status === "ALL"/,
    /action=\{updateContactAction\}/,
    /name="note"/,
  ],
  "app/(protected)/content/page.tsx": [
    /requireAdmin\("\/content"\)/,
    /TCG_SITE_CONFIG_KEY/,
    /action=\{saveSiteConfigAction\}/,
    /name="announcementEnabled"/,
    /<HeroCardPicker initialCards=\{config\.homepageHeroCards\}/,
    /<NavigationMenuEditor/,
  ],
  "app/(protected)/feedback/page.tsx": [
    /requireAdmin\("\/feedback"\)/,
    /bugReport\.findMany/,
    /featureRequest\.findMany/,
    /action=\{updateBugAction\}/,
    /action=\{updateFeatureAction\}/,
    /summarizeMessages/,
    /action=\{enhanceFeedbackAction\}/,
    /action=\{createGithubIssueAction\}/,
    /action=\{startFeedbackImpersonationAction\}/,
    /See as user/,
    /target="_blank"/,
    /<ConfirmButton/,
    /AI-upgraded draft/,
    /githubIssueUrl/,
  ],
  "app/(protected)/notifications/page.tsx": [
    /requireAdmin\("\/notifications"\)/,
    /NOTIFICATION_TRIGGERS/,
    /resolveNotificationPolicy/,
    /notificationDelivery\.groupBy/,
    /saveNotificationPolicyAction/,
    /resetNotificationPolicyAction/,
    /dailyHourUtc/,
  ],
  "app/(protected)/site-map/page.tsx": [
    /requireAdmin\("\/site-map"\)/,
    /PUBLIC_SITE_MAP/,
    /ADMIN_SITE_MAP/,
    /ROUTE_ALIASES/,
    /routePreviewOptions/,
    /readLatestTestResults/,
    /<RouteSections/,
    /baseUrl="http:\/\/localhost:3003"/,
    /<RoutePreviewSelector/,
    /href="\/site-map\?tests=passed#test-results"/,
    /href="\/site-map\?tests=failed#test-results"/,
    /result\.status === selectedTestStatus/,
    /aria-label=\{`Open \$\{route\.label\} at \$\{route\.path\} in a new tab`\}/,
    /href=\{`http:\/\/localhost:3003\$\{alias\.source\}`\}/,
    /aria-label=\{`Open compatibility route \$\{alias\.source\} in a new tab`\}/,
    /<ExternalLink aria-hidden="true" \/>/,
  ],
  "app/(protected)/system/page.tsx": [
    /requireAdmin\("\/system"\)/,
    /db\.\$queryRaw/,
    /process\.env\.TCGREC_URL/,
    /process\.env\.MTGCUBEREC_URL/,
    /response\.ok/,
  ],
  "app/(protected)/users/page.tsx": [
    /requireConsoleAccess\("\/users"\)/,
    /parseUserSearchField/,
    /hashRiskSignal/,
    /visibleSites/,
    /db\.user\.findMany/,
    /db\.user\.count/,
    /action=\{updateUserAction\}/,
  ],
  "app/(protected)/users/[id]/page.tsx": [
    /requireConsoleAccess\(`\/users\/\$\{params\.id\}`\)/,
    /getAccountRiskReview/,
    /canActOnUser/,
    /canAssignModerationLevel/,
    /updateSiteBanAction/,
    /updateModerationGrantAction/,
    /updateUserAction/,
    /riskReviewAcknowledged/,
  ],
  "app/(protected)/marketplace/page.tsx": [
    /requireMarketplaceCapability\("VIEW_MARKETPLACE"\)/,
    /Priority work/,
    /Find a marketplace case/,
    /\/marketplace\/support/,
    /\/marketplace\/cases/,
  ],
  "app/(protected)/marketplace/support/page.tsx": [
    /requireMarketplaceCapability\([\s\S]*"VIEW_MARKETPLACE"/,
    /"cases"/,
    /"sellers"/,
    /"offers"/,
    /"orders"/,
    /"reports"/,
    /<SupportGroup/,
  ],
  "app/(protected)/marketplace/cases/page.tsx": [
    /requireMarketplaceCapability\([\s\S]*"VIEW_MARKETPLACE"/,
    /marketplaceQueueState/,
    /priorities/,
    /status/,
    /priority/,
    /\/marketplace\/cases\/\$\{item\.id\}/,
  ],
  "app/(protected)/marketplace/cases/[id]/page.tsx": [
    /requireMarketplaceCapability\([\s\S]*"VIEW_MARKETPLACE"/,
    /notFound\(\)/,
    /canUseCapability/,
    /CaseMessageForm/,
    /CaseRequestForm/,
    /CaseResolutionForm/,
    /value="scan-risk"/,
    /Risk summaries assist review only/,
  ],
  "app/(protected)/marketplace/sellers/page.tsx": [
    /requireMarketplaceCapability\([\s\S]*"VIEW_MARKETPLACE"/,
    /marketplaceQueueState/,
    /"SUSPEND_SELLERS"/,
    /resource="sellers"/,
  ],
  "app/(protected)/marketplace/listings/page.tsx": [
    /requireMarketplaceCapability\([\s\S]*"VIEW_MARKETPLACE"/,
    /marketplaceQueueState/,
    /"MODERATE_LISTINGS"/,
    /resource="offers"/,
  ],
  "app/(protected)/marketplace/orders/page.tsx": [
    /requireMarketplaceCapability\([\s\S]*"VIEW_MARKETPLACE"/,
    /marketplaceQueueState/,
    /"RESOLVE_ORDERS"/,
    /action="resolve"/,
    /"refund"/,
    /"cancel"/,
  ],
  "app/(protected)/marketplace/payouts/page.tsx": [
    /requireMarketplaceCapability\([\s\S]*"VIEW_MARKETPLACE"/,
    /marketplaceQueueState/,
    /"MANAGE_PAYOUTS"/,
    /"ready"/,
    /"hold"/,
  ],
  "app/(protected)/marketplace/reports/page.tsx": [
    /requireMarketplaceCapability\([\s\S]*"VIEW_MARKETPLACE"/,
    /marketplaceQueueState/,
    /"MODERATE_LISTINGS"/,
    /action="resolve"/,
    /action="dismiss"/,
  ],
  "app/(protected)/marketplace/audit/page.tsx": [
    /requireMarketplaceCapability\([\s\S]*"VIEW_MARKETPLACE"/,
    /marketplaceQueueState/,
    /"audit"/,
    /Action, actor, target, request, reason, or audit ID/,
  ],
  "app/auth/signin/page.tsx": [
    /normalizeAdminReturnPath/,
    /getAdminIdentity/,
    /if \(identity\.user\) redirect\(returnTo\)/,
    /if \(identity\.authenticated\) redirect\("\/forbidden"\)/,
    /<OtpForm returnTo=\{returnTo\}/,
  ],
  "app/forbidden/page.tsx": [
    /Access denied/,
    /Moderation access required/,
    /<SignOutButton/,
  ],
};

test("every admin page has an explicit feature contract", async () => {
  const discovered = (await discoverSourceFiles())
    .filter((file) => path.basename(file) === "page.tsx")
    .sort();
  assert.deepEqual(discovered, Object.keys(pageContracts).sort());
});

for (const [file, patterns] of Object.entries(pageContracts)) {
  test(`${file} preserves its visible feature contract`, async () => {
    const source = await readSource(file);
    assertContainsAll(assert, source, patterns, file);
  });
}

test("every protected page performs page-level authorization", async () => {
  for (const file of Object.keys(pageContracts).filter((candidate) =>
    candidate.startsWith("app/(protected)/"),
  )) {
    const source = await readSource(file);
    assert.match(
      source,
      /await require(?:Admin|ConsoleAccess|MarketplaceCapability)\(/,
      `${file} must authorize independently of its layout`,
    );
  }
});
