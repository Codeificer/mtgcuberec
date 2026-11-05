"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { BugReportStatus, FeatureRequestStatus, UserRole } from "@repo/core-db";
import type { Prisma } from "@repo/core-db";
import {
  createTcgImpersonationToken,
  normalizeReturnPath,
  resolveTcgImpersonationSecret,
  TCG_IMPERSONATION_HANDOFF_TTL_SECONDS,
} from "@repo/mtg-auth";
import { marketplaceCaseAdminUpdateSchema } from "@repo/marketplace-contracts";
import {
  canActOnUser,
  canAssignModerationLevel,
  canRevokeModerationGrant,
  canUseCapability,
  isSiteBanActive,
  type ModerationActor,
  type ModerationLevel,
  type ModerationSite,
} from "@repo/moderation-policy";
import {
  NOTIFICATION_TRIGGERS,
  notificationPolicyFromForm,
  resolveNotificationPolicy,
} from "@repo/notifications";
import { normalizeTcgImageAd } from "@repo/tcg-config";
import {
  parseContactUpdate,
  parseFeatureBanUpdate,
  parseModerationGrantUpdate,
  parseSiteConfig,
  parseSiteBanUpdate,
  parseTcgAdSelection,
  parseTcgShopAd,
  parseUserUpdate,
} from "@/lib/admin-inputs.mjs";
import {
  assertTrustedMutationRequest,
  recordAudit,
  requireAdmin,
  requireConsoleAccess,
  moderationActor,
} from "@/lib/auth";
import { db } from "@/lib/db";
import {
  adminMarketplaceActor,
  adminMarketplaceClient,
} from "@/lib/marketplace";
import { getCoreAccountRiskReview } from "@/lib/account-risk";
import {
  buildFeedbackIssue,
  featureConversationText,
  parseGithubRepository,
} from "@/lib/feedback-issue.mjs";

function formObject(formData: FormData): Record<string, string> {
  return Object.fromEntries(
    [...formData.entries()].map(([key, value]) => [
      key,
      typeof value === "string" ? value : "",
    ]),
  );
}

const targetSelect = {
  id: true,
  role: true,
  moderationGrants: {
    where: { revokedAt: null },
    select: { site: true, level: true, revokedAt: true },
  },
} as const;

function targetActor(target: {
  id: string;
  role: UserRole;
  moderationGrants: Array<{
    site: ModerationSite;
    level: ModerationLevel;
    revokedAt: Date | null;
  }>;
}): ModerationActor {
  return {
    userId: target.id,
    platformRole: target.role,
    grants: target.moderationGrants,
  };
}

async function suspendMarketplaceSellerForBan(
  actor: Awaited<ReturnType<typeof requireConsoleAccess>>,
  userId: string,
  reason: string,
) {
  const client = adminMarketplaceClient();
  const serviceActor = adminMarketplaceActor(actor);
  const result = await client.admin<{
    items: Array<{ id: string; status: string }>;
  }>(serviceActor, "sellers", new URLSearchParams({ userId, limit: "1" }));
  const seller = result.items[0];
  if (!seller || seller.status === "SUSPENDED" || seller.status === "CLOSED")
    return;
  await client.adminAction(
    serviceActor,
    "sellers",
    seller.id,
    "suspend",
    { reason },
    `ban:${randomUUID()}`,
  );
}

async function syncMarketplaceSellerRestriction(
  actor: Awaited<ReturnType<typeof requireConsoleAccess>>,
  userId: string,
  restricted: boolean,
  reason: string,
) {
  const client = adminMarketplaceClient();
  const serviceActor = adminMarketplaceActor(actor);
  const result = await client.admin<{
    items: Array<{
      id: string;
      status: string;
      suspended_reason?: string | null;
    }>;
  }>(serviceActor, "sellers", new URLSearchParams({ userId, limit: "1" }));
  const seller = result.items[0];
  if (!seller || seller.status === "CLOSED") return;
  const restrictionPrefix = "TCGRec selling restriction:";
  if (restricted && seller.status !== "SUSPENDED") {
    await client.adminAction(
      serviceActor,
      "sellers",
      seller.id,
      "suspend",
      { reason: `${restrictionPrefix} ${reason}` },
      `feature-ban:${randomUUID()}`,
    );
  } else if (
    !restricted &&
    seller.status === "SUSPENDED" &&
    seller.suspended_reason?.startsWith(restrictionPrefix)
  ) {
    await client.adminAction(
      serviceActor,
      "sellers",
      seller.id,
      "activate",
      { reason },
      `feature-unban:${randomUUID()}`,
    );
  }
}

export async function updateUserAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/users");
  const values = formObject(formData);
  const input = parseUserUpdate(values);
  if (input.userId === actor.id && !["set-role"].includes(input.operation)) {
    throw new Error("Administrators cannot moderate their own account.");
  }
  if (
    input.userId === actor.id &&
    input.operation === "set-role" &&
    input.value !== "ADMIN"
  ) {
    throw new Error(
      "Administrators cannot remove their own administrator role.",
    );
  }

  const before = await db.user.findUnique({
    where: { id: input.userId },
    select: { ...targetSelect, bannedAt: true, hiddenAt: true },
  });
  if (!before) throw new Error("User not found.");
  if (before.role === "ADMIN" && before.id !== actor.id) {
    throw new Error(
      "Administrators cannot change another platform administrator.",
    );
  }

  let linkedCandidateCount: number | null = null;
  if (input.operation === "ban") {
    if (values.riskReviewAcknowledged !== "yes") {
      throw new Error(
        "Review potentially related accounts before applying a ban.",
      );
    }
    linkedCandidateCount =
      (await getCoreAccountRiskReview(input.userId))?.candidates.size ?? 0;
  }

  if (input.operation === "set-role") {
    await db.$transaction(async (transaction) => {
      await transaction.user.update({
        where: { id: input.userId },
        data: { role: input.value as UserRole },
      });
      if (input.value !== "MODERATOR") {
        await transaction.siteModerationGrant.updateMany({
          where: { userId: input.userId, revokedAt: null },
          data: { revokedAt: new Date(), revokedByUserId: actor.id },
        });
      }
    });
  } else if (input.operation === "set-badges") {
    const selected = (input.value ?? "")
      .split(",")
      .filter(Boolean)
      .map((key) => ({
        key,
        label: key === "VERIFIED_JUDGE" ? "Verified judge" : "Approved creator",
        verifiedAt: new Date().toISOString(),
        verifiedByUserId: actor.id,
      }));
    await db.tcgMarketplaceAccount.upsert({
      where: { userId: input.userId },
      create: { userId: input.userId, verificationBadges: selected },
      update: { verificationBadges: selected },
    });
  } else if (input.operation === "ban") {
    await db.user.update({
      where: { id: input.userId },
      data: { bannedAt: new Date() },
    });
    await suspendMarketplaceSellerForBan(
      actor,
      input.userId,
      "Global account ban",
    );
  } else if (input.operation === "unban") {
    await db.user.update({
      where: { id: input.userId },
      data: { bannedAt: null },
    });
  } else if (input.operation === "hide") {
    await db.user.update({
      where: { id: input.userId },
      data: { hiddenAt: new Date() },
    });
  } else if (input.operation === "unhide") {
    await db.user.update({
      where: { id: input.userId },
      data: { hiddenAt: null },
    });
  }

  await recordAudit(actor, `user.${input.operation}`, "user", input.userId, {
    value: input.value ?? null,
    before: {
      role: before.role,
      banned: Boolean(before.bannedAt),
      hidden: Boolean(before.hiddenAt),
    },
    linkedCandidateCount,
  });
  revalidatePath("/users");
  revalidatePath(`/users/${input.userId}`);
}

export async function updateSiteBanAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireConsoleAccess("/users");
  const values = formObject(formData);
  const input = parseSiteBanUpdate(values);
  const target = await db.user.findUnique({
    where: { id: input.userId },
    select: targetSelect,
  });
  if (!target) throw new Error("User not found.");
  if (
    !canActOnUser(
      moderationActor(actor),
      targetActor(target),
      input.site,
      "BAN_USERS",
    )
  ) {
    throw new Error(
      "You do not have authority to change this user’s access for that site.",
    );
  }
  if (
    input.action === "BAN" &&
    input.expiresAt &&
    input.expiresAt <= new Date()
  ) {
    throw new Error("A temporary site ban must expire in the future.");
  }

  let linkedCandidateCount: number | null = null;
  if (input.action === "BAN" && input.site === "TCGREC") {
    if (values.riskReviewAcknowledged !== "yes") {
      throw new Error(
        "Review potentially related accounts before applying a ban.",
      );
    }
    linkedCandidateCount =
      (await getCoreAccountRiskReview(input.userId))?.candidates.size ?? 0;
  }

  if (input.action === "BAN") {
    await db.userSiteBan.upsert({
      where: { userId_site: { userId: input.userId, site: input.site } },
      update: {
        reason: input.reason,
        bannedAt: new Date(),
        expiresAt: input.expiresAt ?? null,
        bannedByUserId: actor.id,
        revokedAt: null,
        revokedByUserId: null,
        revocationReason: null,
      },
      create: {
        userId: input.userId,
        site: input.site,
        reason: input.reason,
        expiresAt: input.expiresAt ?? null,
        bannedByUserId: actor.id,
      },
    });
    if (input.site === "TCGREC")
      await suspendMarketplaceSellerForBan(actor, input.userId, input.reason);
  } else {
    const existing = await db.userSiteBan.findUnique({
      where: { userId_site: { userId: input.userId, site: input.site } },
    });
    if (!existing || existing.revokedAt)
      throw new Error("No active site ban was found.");
    await db.userSiteBan.update({
      where: { id: existing.id },
      data: {
        revokedAt: new Date(),
        revokedByUserId: actor.id,
        revocationReason: input.reason || "Access restored by moderator",
      },
    });
  }

  await recordAudit(
    actor,
    `user.site-${input.action.toLowerCase()}`,
    "user",
    input.userId,
    {
      site: input.site,
      reason: input.reason,
      expiresAt: input.expiresAt?.toISOString() ?? null,
      linkedCandidateCount,
    },
  );
  revalidatePath("/users");
  revalidatePath(`/users/${input.userId}`);
}

export async function updateFeatureBanAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireConsoleAccess("/users");
  const values = formObject(formData);
  const input = parseFeatureBanUpdate(values);
  const target = await db.user.findUnique({
    where: { id: input.userId },
    select: targetSelect,
  });
  if (!target) throw new Error("User not found.");
  if (
    !canActOnUser(
      moderationActor(actor),
      targetActor(target),
      "TCGREC",
      "BAN_USERS",
    )
  ) {
    throw new Error(
      "You do not have authority to restrict this user’s TCGRec features.",
    );
  }
  if (
    input.action === "BAN" &&
    input.expiresAt &&
    input.expiresAt <= new Date()
  ) {
    throw new Error("A temporary feature ban must expire in the future.");
  }

  let linkedCandidateCount: number | null = null;
  if (input.action === "BAN") {
    if (values.riskReviewAcknowledged !== "yes") {
      throw new Error(
        "Review potentially related accounts before applying a ban.",
      );
    }
    linkedCandidateCount =
      (await getCoreAccountRiskReview(input.userId))?.candidates.size ?? 0;
    await db.userFeatureBan.upsert({
      where: {
        userId_feature: {
          userId: input.userId,
          feature: input.feature,
        },
      },
      update: {
        reason: input.reason,
        bannedAt: new Date(),
        expiresAt: input.expiresAt ?? null,
        bannedByUserId: actor.id,
        revokedAt: null,
        revokedByUserId: null,
        revocationReason: null,
      },
      create: {
        userId: input.userId,
        feature: input.feature,
        reason: input.reason,
        expiresAt: input.expiresAt ?? null,
        bannedByUserId: actor.id,
      },
    });
  } else {
    const existing = await db.userFeatureBan.findUnique({
      where: {
        userId_feature: {
          userId: input.userId,
          feature: input.feature,
        },
      },
    });
    if (!existing || existing.revokedAt) {
      throw new Error("No active feature ban was found.");
    }
    await db.userFeatureBan.update({
      where: { id: existing.id },
      data: {
        revokedAt: new Date(),
        revokedByUserId: actor.id,
        revocationReason:
          input.reason || "Feature access restored by moderator",
      },
    });
  }

  if (input.feature === "SELL_MARKETPLACE") {
    await syncMarketplaceSellerRestriction(
      actor,
      input.userId,
      input.action === "BAN",
      input.reason || "Selling access restored by moderator",
    );
  }

  await recordAudit(
    actor,
    `user.feature-${input.action.toLowerCase()}`,
    "user",
    input.userId,
    {
      feature: input.feature,
      reason: input.reason,
      expiresAt: input.expiresAt?.toISOString() ?? null,
      linkedCandidateCount,
    },
  );
  revalidatePath("/users");
  revalidatePath(`/users/${input.userId}`);
}

export async function updateModerationGrantAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireConsoleAccess("/users");
  const input = parseModerationGrantUpdate(formObject(formData));
  const target = await db.user.findUnique({
    where: { id: input.userId },
    select: targetSelect,
  });
  if (!target) throw new Error("User not found.");
  const actorPolicy = moderationActor(actor);
  const targetPolicy = targetActor(target);

  if (input.action === "SET") {
    if (
      !input.level ||
      !canAssignModerationLevel(
        actorPolicy,
        targetPolicy,
        input.site,
        input.level,
      )
    ) {
      throw new Error(
        "You do not have authority to grant that moderation level.",
      );
    }
    await db.$transaction(async (transaction) => {
      await transaction.siteModerationGrant.upsert({
        where: { userId_site: { userId: input.userId, site: input.site } },
        update: {
          level: input.level!,
          grantedAt: new Date(),
          grantedByUserId: actor.id,
          revokedAt: null,
          revokedByUserId: null,
        },
        create: {
          userId: input.userId,
          site: input.site,
          level: input.level!,
          grantedByUserId: actor.id,
        },
      });
      if (target.role === "USER") {
        await transaction.user.update({
          where: { id: input.userId },
          data: { role: "MODERATOR" },
        });
      }
    });
  } else {
    if (!canRevokeModerationGrant(actorPolicy, targetPolicy, input.site)) {
      throw new Error(
        "You do not have authority to revoke this moderation grant.",
      );
    }
    await db.$transaction(async (transaction) => {
      const existing = await transaction.siteModerationGrant.findUnique({
        where: { userId_site: { userId: input.userId, site: input.site } },
      });
      if (!existing || existing.revokedAt)
        throw new Error("No active moderation grant was found.");
      await transaction.siteModerationGrant.update({
        where: { id: existing.id },
        data: { revokedAt: new Date(), revokedByUserId: actor.id },
      });
      const remaining = await transaction.siteModerationGrant.count({
        where: {
          userId: input.userId,
          revokedAt: null,
          id: { not: existing.id },
        },
      });
      if (remaining === 0 && target.role === "MODERATOR") {
        await transaction.user.update({
          where: { id: input.userId },
          data: { role: "USER" },
        });
      }
    });
  }

  await recordAudit(
    actor,
    `user.moderation-grant-${input.action.toLowerCase()}`,
    "user",
    input.userId,
    {
      site: input.site,
      level: input.level ?? null,
    },
  );
  revalidatePath("/users");
  revalidatePath(`/users/${input.userId}`);
}

export async function updateContactAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/contacts");
  const input = parseContactUpdate(formObject(formData));
  const existing = await db.tcgContactSubmission.findUnique({
    where: { id: input.id },
  });
  if (!existing) throw new Error("Contact submission not found.");
  await db.tcgContactSubmission.update({
    where: { id: input.id },
    data: { status: input.status, internalNote: input.note || null },
  });
  await recordAudit(actor, "contact.update", "contact", input.id, {
    previousStatus: existing.status,
    status: input.status,
    noteChanged: (existing.internalNote ?? "") !== input.note,
  });
  revalidatePath("/contacts");
}

export async function updateBugAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/feedback");
  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  if (
    !id ||
    !["OPEN", "IN_PROGRESS", "RESOLVED", "WONT_FIX"].includes(status)
  ) {
    throw new Error("Invalid bug report update.");
  }
  const existing = await db.bugReport.findUnique({
    where: { id },
    select: { status: true },
  });
  if (!existing) throw new Error("Bug report not found.");
  await db.bugReport.update({
    where: { id },
    data: { status: status as BugReportStatus },
  });
  await recordAudit(actor, "bug.status", "bug-report", id, {
    previousStatus: existing.status,
    status,
  });
  revalidatePath("/feedback");
}

export async function updateFeatureAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/feedback");
  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  if (
    !id ||
    !["NEW", "UNDER_REVIEW", "PLANNED", "DONE", "WONT_DO"].includes(status)
  ) {
    throw new Error("Invalid feature request update.");
  }
  const existing = await db.featureRequest.findUnique({
    where: { id },
    select: { status: true },
  });
  if (!existing) throw new Error("Feature request not found.");
  await db.featureRequest.update({
    where: { id },
    data: { status: status as FeatureRequestStatus },
  });
  await recordAudit(actor, "feature.status", "feature-request", id, {
    previousStatus: existing.status,
    status,
  });
  revalidatePath("/feedback");
}

export async function startFeedbackImpersonationAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/feedback");
  const feedbackId = String(formData.get("id") ?? "").trim();
  if (!feedbackId) throw new Error("Invalid feedback target.");

  const report = await db.bugReport.findUnique({
    where: { id: feedbackId },
    select: {
      id: true,
      sourceSite: true,
      reporterUserId: true,
      reporterEmail: true,
      url: true,
      pathname: true,
    },
  });
  if (!report || report.sourceSite !== "TCGREC") {
    throw new Error("Only TCGRec bug reports support user view.");
  }

  const target = report.reporterUserId
    ? await db.user.findUnique({
        where: { id: report.reporterUserId },
        select: {
          id: true,
          bannedAt: true,
          siteBans: {
            where: { site: "TCGREC", revokedAt: null },
            select: { revokedAt: true, expiresAt: true },
          },
        },
      })
    : report.reporterEmail
      ? await db.user.findUnique({
          where: { email: report.reporterEmail },
          select: {
            id: true,
            bannedAt: true,
            siteBans: {
              where: { site: "TCGREC", revokedAt: null },
              select: { revokedAt: true, expiresAt: true },
            },
          },
        })
      : null;
  if (!target || target.bannedAt) {
    throw new Error("The reporting account is unavailable.");
  }
  if (target.id === actor.id) {
    throw new Error("You are already signed in as this user.");
  }
  if (target.siteBans.some((ban) => isSiteBanActive(ban))) {
    throw new Error("The reporting account cannot access TCGRec.");
  }

  const tcgOrigin = new URL(process.env.TCGREC_URL ?? "http://localhost:3003");
  const reportedUrl = new URL(report.url ?? report.pathname ?? "/", tcgOrigin);
  if (reportedUrl.origin !== tcgOrigin.origin) {
    throw new Error(
      "The reported page is not on the configured TCGRec origin.",
    );
  }
  const returnTo = normalizeReturnPath(
    `${reportedUrl.pathname}${reportedUrl.search}${reportedUrl.hash}`,
  );
  const secret = resolveTcgImpersonationSecret(
    process.env.TCG_IMPERSONATION_SECRET,
  );
  if (!secret) {
    throw new Error("TCG_IMPERSONATION_SECRET is not configured.");
  }
  const token = createTcgImpersonationToken(
    {
      kind: "handoff",
      actorUserId: actor.id,
      targetUserId: target.id,
      feedbackId: report.id,
      returnTo,
      ttlSeconds: TCG_IMPERSONATION_HANDOFF_TTL_SECONDS,
    },
    secret,
  );

  await recordAudit(actor, "feedback.see-as-user.start", "user", target.id, {
    feedbackId: report.id,
    reportedPath: returnTo,
    readOnly: true,
  });
  revalidatePath("/feedback");
  const handoff = new URL("/api/auth/impersonation/start", tcgOrigin);
  handoff.searchParams.set("token", token);
  redirect(handoff.toString());
}

type FeedbackTarget = { id: string; kind: "bug" | "feature" };

const feedbackTarget = (formData: FormData): FeedbackTarget => {
  const id = String(formData.get("id") ?? "").trim();
  const kind = String(formData.get("kind") ?? "").trim();
  if (!id || (kind !== "bug" && kind !== "feature")) {
    throw new Error("Invalid feedback target.");
  }
  return { id, kind };
};

const openAiResponseText = (payload: any): string | null => {
  if (typeof payload?.output_text === "string") return payload.output_text;
  for (const item of Array.isArray(payload?.output) ? payload.output : []) {
    for (const content of Array.isArray(item?.content) ? item.content : []) {
      if (content?.type === "output_text" && typeof content.text === "string") {
        return content.text;
      }
    }
  }
  return null;
};

export async function enhanceFeedbackAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/feedback");
  const target = feedbackTarget(formData);
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not configured.");

  const feedback =
    target.kind === "bug"
      ? await db.bugReport.findUnique({
          where: { id: target.id },
          select: {
            title: true,
            description: true,
            sourceSite: true,
            pathname: true,
          },
        })
      : await db.featureRequest.findUnique({
          where: { id: target.id },
          select: { summary: true, messages: true, sourceSite: true },
        });
  if (!feedback) throw new Error("Feedback item not found.");

  const original =
    target.kind === "bug"
      ? {
          title: "title" in feedback ? feedback.title : "",
          body: "description" in feedback ? feedback.description : "",
          sourceSite: feedback.sourceSite,
          pathname: "pathname" in feedback ? feedback.pathname : null,
        }
      : {
          title: "summary" in feedback ? feedback.summary : "",
          body:
            "messages" in feedback
              ? featureConversationText(feedback.messages)
              : "",
          sourceSite: feedback.sourceSite,
          pathname: null,
        };
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      model: process.env.FEEDBACK_AI_MODEL ?? "gpt-4o-mini",
      input: [
        {
          role: "developer",
          content:
            target.kind === "bug"
              ? "Turn the supplied bug report into a concise, implementation-ready GitHub issue. Preserve facts, never invent reproduction details, and explicitly mark unknown information. The body should use Markdown headings for summary, impact, reproduction, expected behavior, actual behavior, technical context, and acceptance criteria."
              : "Turn the supplied product request into a concise, implementation-ready GitHub issue. Preserve the requester's intent, never invent requirements, and explicitly mark open questions. The body should use Markdown headings for problem, user value, proposed outcome, scope, acceptance criteria, and open questions.",
        },
        { role: "user", content: JSON.stringify(original) },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "feedback_issue_draft",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["title", "body"],
            properties: {
              title: { type: "string", minLength: 1, maxLength: 256 },
              body: { type: "string", minLength: 1, maxLength: 50000 },
            },
          },
        },
      },
    }),
  });
  if (!response.ok) {
    throw new Error(`AI enhancement failed (${response.status}).`);
  }
  const responseText = openAiResponseText(await response.json());
  if (!responseText) throw new Error("AI enhancement returned no draft.");
  const draft = JSON.parse(responseText) as { title?: unknown; body?: unknown };
  if (
    typeof draft.title !== "string" ||
    !draft.title.trim() ||
    typeof draft.body !== "string" ||
    !draft.body.trim()
  ) {
    throw new Error("AI enhancement returned an invalid draft.");
  }
  const data = {
    aiTitle: draft.title.trim().slice(0, 256),
    aiBody: draft.body.trim().slice(0, 50_000),
    aiEnhancedAt: new Date(),
  };
  if (target.kind === "bug") {
    await db.bugReport.update({ where: { id: target.id }, data });
  } else {
    await db.featureRequest.update({ where: { id: target.id }, data });
  }
  await recordAudit(
    actor,
    "feedback.ai-enhance",
    `${target.kind}-feedback`,
    target.id,
    {
      model: process.env.FEEDBACK_AI_MODEL ?? "gpt-4o-mini",
    },
  );
  revalidatePath("/feedback");
}

export async function createGithubIssueAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/feedback");
  const target = feedbackTarget(formData);
  const token = process.env.GITHUB_FEEDBACK_TOKEN ?? process.env.GITHUB_TOKEN;
  const repository = parseGithubRepository(
    process.env.GITHUB_FEEDBACK_REPOSITORY ?? process.env.GITHUB_REPOSITORY,
  );
  if (!token || !repository) {
    throw new Error(
      "GitHub feedback integration requires GITHUB_FEEDBACK_TOKEN and GITHUB_FEEDBACK_REPOSITORY.",
    );
  }

  const feedback =
    target.kind === "bug"
      ? await db.bugReport.findUnique({
          where: { id: target.id },
          select: {
            title: true,
            description: true,
            sourceSite: true,
            pathname: true,
            aiTitle: true,
            aiBody: true,
            githubIssueUrl: true,
          },
        })
      : await db.featureRequest.findUnique({
          where: { id: target.id },
          select: {
            summary: true,
            messages: true,
            sourceSite: true,
            aiTitle: true,
            aiBody: true,
            githubIssueUrl: true,
          },
        });
  if (!feedback) throw new Error("Feedback item not found.");
  if (feedback.githubIssueUrl) {
    throw new Error("This feedback item already has a GitHub issue.");
  }

  const issue = buildFeedbackIssue({
    kind: target.kind,
    id: target.id,
    sourceSite: feedback.sourceSite,
    originalTitle:
      target.kind === "bug" && "title" in feedback
        ? feedback.title
        : "summary" in feedback
          ? feedback.summary
          : "Feedback request",
    originalBody:
      target.kind === "bug" && "description" in feedback
        ? feedback.description
        : "messages" in feedback
          ? featureConversationText(feedback.messages)
          : "",
    pathname: "pathname" in feedback ? feedback.pathname : null,
    aiTitle: feedback.aiTitle,
    aiBody: feedback.aiBody,
  });
  const labels = (process.env.GITHUB_FEEDBACK_LABELS ?? "")
    .split(",")
    .map((label) => label.trim())
    .filter(Boolean);
  const response = await fetch(
    `https://api.github.com/repos/${repository.owner}/${repository.repository}/issues`,
    {
      method: "POST",
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "x-github-api-version": "2026-03-10",
      },
      body: JSON.stringify({
        title: issue.title,
        body: issue.body,
        ...(labels.length ? { labels } : {}),
      }),
    },
  );
  if (!response.ok) {
    throw new Error(`GitHub issue creation failed (${response.status}).`);
  }
  const created = (await response.json()) as {
    number?: unknown;
    html_url?: unknown;
  };
  if (
    typeof created.number !== "number" ||
    typeof created.html_url !== "string" ||
    !created.html_url.startsWith("https://github.com/")
  ) {
    throw new Error("GitHub returned an invalid issue response.");
  }
  const data = {
    githubIssueNumber: created.number,
    githubIssueUrl: created.html_url,
    githubIssueRepository: repository.fullName,
    githubIssueCreatedAt: new Date(),
  };
  if (target.kind === "bug") {
    await db.bugReport.update({ where: { id: target.id }, data });
  } else {
    await db.featureRequest.update({ where: { id: target.id }, data });
  }
  await recordAudit(
    actor,
    "feedback.github-create",
    `${target.kind}-feedback`,
    target.id,
    {
      repository: repository.fullName,
      issueNumber: created.number,
      usedAiDraft: Boolean(feedback.aiBody),
    },
  );
  revalidatePath("/feedback");
}

export async function saveSiteConfigAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/content");
  const config = parseSiteConfig(formObject(formData));
  await db.appSetting.upsert({
    where: { key: "tcgrec.site-config" },
    update: { value: config },
    create: { key: "tcgrec.site-config", value: config },
  });
  await recordAudit(
    actor,
    "site-config.update",
    "app-setting",
    "tcgrec.site-config",
    {
      announcementEnabled: config.announcementEnabled,
      announcementTone: config.announcementTone,
      homepageHeroCardIds: config.homepageHeroCards.map((card) => card.id),
      navigationMenuCount: config.navigationMenus.length,
    },
  );
  revalidatePath("/content");
}

export async function selectTcgAdAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/advertising");
  const input = parseTcgAdSelection(formObject(formData));
  const before = await db.adPlacement.findMany({
    where: { slotKey: input.slotKey },
    select: { adUnitId: true, isActive: true },
  });

  if (input.adUnitId) {
    const selected = await db.adUnit.findUnique({
      where: { id: input.adUnitId },
      select: {
        id: true,
        name: true,
        adType: true,
        imageUrl: true,
        linkUrl: true,
        altText: true,
        creativeData: true,
        isActive: true,
      },
    });
    if (!normalizeTcgImageAd(selected)) {
      throw new Error(
        "Only active image ads with safe artwork and links can be assigned to TCGRec slots.",
      );
    }
  }

  await db.$transaction(async (transaction) => {
    await transaction.adPlacement.deleteMany({
      where: { slotKey: input.slotKey },
    });
    if (input.adUnitId) {
      await transaction.adPlacement.create({
        data: {
          slotKey: input.slotKey,
          adUnitId: input.adUnitId,
          position: 0,
          isActive: true,
        },
      });
    }
  });

  await recordAudit(
    actor,
    "advertising.selection-update",
    "ad-placement",
    input.slotKey,
    {
      previousAdUnitIds: before
        .filter((placement) => placement.isActive)
        .map((placement) => placement.adUnitId),
      adUnitId: input.adUnitId,
      usesHouseDefault: input.adUnitId === null,
    },
  );
  revalidatePath("/advertising");
}

export async function createTcgShopAdAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/advertising");
  const input = parseTcgShopAd(formObject(formData));
  const ad = await db.adUnit.create({
    data: {
      name: input.name,
      adType: "shop_cards",
      linkUrl: input.linkUrl,
      altText: input.altText,
      creativeData: input.creative as Prisma.InputJsonValue,
      isActive: true,
    },
    select: { id: true },
  });
  await recordAudit(
    actor,
    "advertising.shop-creative-create",
    "ad-unit",
    ad.id,
    {
      name: input.name,
      template: input.creative.template,
      shopName: input.creative.shopName,
      mediaKind: input.creative.mediaKind,
      itemIds: input.creative.items.map((item) => item.id),
      linkUrl: input.linkUrl,
    },
  );
  revalidatePath("/advertising");
}

export async function saveNotificationPolicyAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/notifications");
  const parsed = notificationPolicyFromForm(formObject(formData));
  const trigger = NOTIFICATION_TRIGGERS.find(
    (candidate) =>
      candidate.site === parsed.site && candidate.key === parsed.triggerKey,
  );
  if (!trigger) throw new Error("Notification trigger is not registered.");
  const policy = resolveNotificationPolicy(trigger, parsed);
  await db.notificationTriggerPolicy.upsert({
    where: {
      site_triggerKey: { site: policy.site, triggerKey: policy.triggerKey },
    },
    update: {
      enabled: policy.enabled,
      inAppMode: policy.inAppMode,
      emailMode: policy.emailMode,
      smsMode: policy.smsMode,
      pushMode: policy.pushMode,
      dailyHourUtc: policy.dailyHourUtc,
    },
    create: {
      site: policy.site,
      triggerKey: policy.triggerKey,
      enabled: policy.enabled,
      inAppMode: policy.inAppMode,
      emailMode: policy.emailMode,
      smsMode: policy.smsMode,
      pushMode: policy.pushMode,
      dailyHourUtc: policy.dailyHourUtc,
    },
  });
  await recordAudit(
    actor,
    "notification-policy.update",
    "notification-trigger",
    `${policy.site}:${policy.triggerKey}`,
    {
      enabled: policy.enabled,
      inAppMode: policy.inAppMode,
      emailMode: policy.emailMode,
      smsMode: policy.smsMode,
      pushMode: policy.pushMode,
      dailyHourUtc: policy.dailyHourUtc,
    },
  );
  revalidatePath("/notifications");
}

export async function resetNotificationPolicyAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireAdmin("/notifications");
  const site = String(formData.get("site") ?? "");
  const triggerKey = String(formData.get("triggerKey") ?? "");
  const trigger = NOTIFICATION_TRIGGERS.find(
    (candidate) => candidate.site === site && candidate.key === triggerKey,
  );
  if (!trigger) throw new Error("Notification trigger is not registered.");
  await db.notificationTriggerPolicy.deleteMany({
    where: { site: trigger.site, triggerKey: trigger.key },
  });
  await recordAudit(
    actor,
    "notification-policy.reset",
    "notification-trigger",
    `${trigger.site}:${trigger.key}`,
  );
  revalidatePath("/notifications");
}

export async function marketplaceAdminAction(formData: FormData) {
  assertTrustedMutationRequest();
  const actor = await requireConsoleAccess("/marketplace");
  const resource = String(formData.get("resource") ?? "");
  const id = String(formData.get("id") ?? "");
  const action = String(formData.get("action") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (
    !/^(sellers|offers|orders|payouts|reports|cases)$/.test(resource) ||
    !/^[A-Za-z0-9_-]{8,128}$/.test(id)
  )
    throw new Error("Invalid marketplace moderation action.");
  const capability =
    resource === "sellers"
      ? "SUSPEND_SELLERS"
      : resource === "orders" || resource === "cases"
        ? "RESOLVE_ORDERS"
        : resource === "payouts"
          ? "MANAGE_PAYOUTS"
          : "MODERATE_LISTINGS";
  if (!canUseCapability(moderationActor(actor), "TCGREC", capability))
    throw new Error("You do not have authority for this marketplace action.");
  const idempotencyKey = `admin:${randomUUID()}`;
  const client = adminMarketplaceClient();
  let body: Record<string, unknown> = { reason };
  if (resource === "cases") {
    const actionMap: Record<string, string> = {
      message: "MESSAGE",
      "request-buyer": "REQUEST_BUYER",
      "request-seller": "REQUEST_SELLER",
      review: "REVIEW",
      resolve: "RESOLVE",
      close: "CLOSE",
      reopen: "REOPEN",
      "scan-risk": "SCAN_RISK",
    };
    const parsed = marketplaceCaseAdminUpdateSchema.parse({
      caseId: id,
      action: actionMap[action],
      message: String(formData.get("message") ?? ""),
      resolution: String(formData.get("resolution") ?? ""),
      priority: String(formData.get("priority") ?? "") || undefined,
    });
    body = parsed;
    if (parsed.action === "SCAN_RISK") {
      const detail = await client.admin<{ item: { buyer_reference: string } }>(
        adminMarketplaceActor(actor),
        "cases",
        new URLSearchParams({ id }),
      );
      const buyer = await db.user.findUnique({
        where: { id: detail.item.buyer_reference },
        select: {
          createdAt: true,
          emailVerified: true,
          phoneVerified: true,
          bannedAt: true,
          abuseFlaggedAt: true,
        },
      });
      if (buyer) {
        body = {
          ...parsed,
          buyerMetadata: {
            accountAgeDays: Math.max(
              0,
              Math.floor((Date.now() - buyer.createdAt.getTime()) / 86_400_000),
            ),
            emailVerified: Boolean(buyer.emailVerified),
            phoneVerified: Boolean(buyer.phoneVerified),
            banned: Boolean(buyer.bannedAt),
            abuseFlagged: Boolean(buyer.abuseFlaggedAt),
          },
        };
      }
    }
  } else if (reason.length < 3 || reason.length > 1000) {
    throw new Error("Invalid marketplace moderation action.");
  }
  await client.adminAction(
    adminMarketplaceActor(actor),
    resource,
    id,
    action,
    body,
    idempotencyKey,
  );
  await recordAudit(
    actor,
    `marketplace.${resource}.${action}`,
    `marketplace-${resource}`,
    id,
    { reason, idempotencyKey },
  );
  revalidatePath("/marketplace");
  revalidatePath(
    `/marketplace/${resource === "offers" ? "listings" : resource}`,
  );
  revalidatePath("/marketplace/support");
  if (resource === "cases") revalidatePath(`/marketplace/cases/${id}`);
}
