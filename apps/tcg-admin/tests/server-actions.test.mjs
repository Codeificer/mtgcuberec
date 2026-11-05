import assert from "node:assert/strict";
import test from "node:test";

import {
  assertContainsAll,
  functionBlock,
  readSource,
} from "./support/source.mjs";

const actionContracts = {
  updateUserAction: [
    /parseUserUpdate/,
    /Administrators cannot moderate their own account/,
    /cannot remove their own administrator role/,
    /cannot change another platform administrator/,
    /riskReviewAcknowledged/,
    /suspendMarketplaceSellerForBan/,
    /user\.\$\{input\.operation\}/,
  ],
  updateSiteBanAction: [
    /parseSiteBanUpdate/,
    /canActOnUser/,
    /expire in the future/,
    /riskReviewAcknowledged/,
    /userSiteBan\.upsert/,
    /userSiteBan\.update/,
    /suspendMarketplaceSellerForBan/,
  ],
  updateFeatureBanAction: [
    /parseFeatureBanUpdate/,
    /canActOnUser/,
    /riskReviewAcknowledged/,
    /userFeatureBan\.upsert/,
    /userFeatureBan\.update/,
    /syncMarketplaceSellerRestriction/,
  ],
  updateModerationGrantAction: [
    /parseModerationGrantUpdate/,
    /canAssignModerationLevel/,
    /canRevokeModerationGrant/,
    /siteModerationGrant\.upsert/,
    /siteModerationGrant\.update/,
    /role: "MODERATOR"/,
    /role: "USER"/,
  ],
  updateContactAction: [
    /parseContactUpdate/,
    /tcgContactSubmission\.findUnique/,
    /tcgContactSubmission\.update/,
    /contact\.update/,
  ],
  updateBugAction: [
    /OPEN/,
    /IN_PROGRESS/,
    /RESOLVED/,
    /WONT_FIX/,
    /bugReport\.update/,
    /bug\.status/,
  ],
  updateFeatureAction: [
    /NEW/,
    /UNDER_REVIEW/,
    /PLANNED/,
    /DONE/,
    /WONT_DO/,
    /featureRequest\.update/,
    /feature\.status/,
  ],
  startFeedbackImpersonationAction: [
    /sourceSite !== "TCGREC"/,
    /reporterUserId/,
    /isSiteBanActive/,
    /reportedUrl\.origin !== tcgOrigin\.origin/,
    /createTcgImpersonationToken/,
    /feedback\.see-as-user\.start/,
    /readOnly: true/,
    /api\/auth\/impersonation\/start/,
    /redirect\(handoff\.toString\(\)\)/,
  ],
  enhanceFeedbackAction: [
    /feedbackTarget/,
    /OPENAI_API_KEY/,
    /api\.openai\.com\/v1\/responses/,
    /json_schema/,
    /aiEnhancedAt/,
    /feedback\.ai-enhance/,
  ],
  createGithubIssueAction: [
    /feedbackTarget/,
    /GITHUB_FEEDBACK_TOKEN/,
    /GITHUB_FEEDBACK_REPOSITORY/,
    /buildFeedbackIssue/,
    /api\.github\.com\/repos/,
    /githubIssueCreatedAt/,
    /feedback\.github-create/,
  ],
  saveSiteConfigAction: [
    /parseSiteConfig/,
    /tcgrec\.site-config/,
    /appSetting\.upsert/,
    /site-config\.update/,
  ],
  selectTcgAdAction: [
    /parseTcgAdSelection/,
    /normalizeTcgImageAd/,
    /adPlacement\.deleteMany/,
    /adPlacement\.create/,
    /usesHouseDefault/,
  ],
  createTcgShopAdAction: [
    /parseTcgShopAd/,
    /adUnit\.create/,
    /adType: "shop_cards"/,
    /advertising\.shop-creative-create/,
  ],
  saveNotificationPolicyAction: [
    /notificationPolicyFromForm/,
    /NOTIFICATION_TRIGGERS\.find/,
    /resolveNotificationPolicy/,
    /notificationTriggerPolicy\.upsert/,
    /notification-policy\.update/,
  ],
  resetNotificationPolicyAction: [
    /NOTIFICATION_TRIGGERS\.find/,
    /notificationTriggerPolicy\.deleteMany/,
    /notification-policy\.reset/,
  ],
  marketplaceAdminAction: [
    /sellers\|offers\|orders\|payouts\|reports\|cases/,
    /canUseCapability/,
    /marketplaceCaseAdminUpdateSchema\.parse/,
    /SCAN_RISK/,
    /buyerMetadata/,
    /adminAction/,
    /idempotencyKey/,
  ],
};

test("every server action has an explicit behavior contract", async () => {
  const source = await readSource("app/actions.ts");
  const discovered = [...source.matchAll(/export async function (\w+)/g)]
    .map((match) => match[1])
    .sort();
  assert.deepEqual(discovered, Object.keys(actionContracts).sort());
});

test("every mutation verifies origin, authorizes, audits, and refreshes UI", async () => {
  const source = await readSource("app/actions.ts");
  for (const name of Object.keys(actionContracts)) {
    const block = functionBlock(source, name);
    assertContainsAll(
      assert,
      block,
      [
        /assertTrustedMutationRequest\(\)/,
        /await require(?:Admin|ConsoleAccess)\(/,
        /await recordAudit\(/,
        /revalidatePath\(/,
      ],
      name,
    );
  }
});

for (const [name, patterns] of Object.entries(actionContracts)) {
  test(`${name} preserves its validation and side-effect contract`, async () => {
    const source = await readSource("app/actions.ts");
    assertContainsAll(assert, functionBlock(source, name), patterns, name);
  });
}

test("marketplace bans suspend eligible sellers with a unique idempotency key", async () => {
  const source = await readSource("app/actions.ts");
  const block = functionBlock(source, "suspendMarketplaceSellerForBan");
  assertContainsAll(
    assert,
    block,
    [
      /adminMarketplaceClient/,
      /status === "SUSPENDED"/,
      /status === "CLOSED"/,
      /"suspend"/,
      /`ban:\$\{randomUUID\(\)\}`/,
    ],
    "suspendMarketplaceSellerForBan",
  );
});
