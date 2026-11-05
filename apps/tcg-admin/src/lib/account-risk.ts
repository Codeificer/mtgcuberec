import "server-only";
import {
  compareAddresses,
  nameSimilarity,
  normalizeAddress,
  resolveRiskHashSecret,
  revealRiskSignalValue,
  riskLevel,
  type AddressInput,
} from "@repo/account-risk";
import type { AdminIdentity } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  adminMarketplaceActor,
  adminMarketplaceClient,
} from "@/lib/marketplace";

type RiskReason = {
  code: string;
  label: string;
  weight: number;
};

export type AccountRiskCandidate = {
  userId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  slug: string | null;
  createdAt: Date | null;
  banned: boolean;
  score: number;
  level: "LOW" | "REVIEW" | "HIGH";
  reasons: RiskReason[];
};

const SIGNAL_DETAILS = {
  DEVICE_COOKIE: {
    label: "Same first-party security cookie",
    weight: 90,
  },
  BROWSER_FINGERPRINT: {
    label: "Same browser fingerprint",
    weight: 75,
  },
  IP_ADDRESS: { label: "Same exact IP address", weight: 40 },
  IP_NETWORK: { label: "Same coarse IP network", weight: 12 },
} as const;

type CoreRiskSignal = {
  kind: keyof typeof SIGNAL_DETAILS;
  valueHash: string;
  protectedValue: string | null;
  firstSeenAt: Date;
  lastSeenAt: Date;
  observationCount: number;
  expiresAt: Date;
};

type CoreRiskTarget = {
  id: string;
  name: string | null;
  savedAddresses: unknown;
  riskSignals: CoreRiskSignal[];
};

const addressesFromJson = (value: unknown): AddressInput[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const row = item as Record<string, unknown>;
    const field = (...keys: string[]) => {
      const value = keys
        .map((key) => row[key])
        .find((candidate) => typeof candidate === "string");
      return typeof value === "string" ? value : undefined;
    };
    const address: AddressInput = {
      address1: field("address1", "address_1"),
      address2: field("address2", "address_2"),
      city: field("city"),
      province: field("province", "region", "state"),
      postalCode: field("postalCode", "postal_code"),
      countryCode: field("countryCode", "country_code"),
    };
    return normalizeAddress(address) ? [address] : [];
  });
};

const addressComparisonStrength = (
  comparison: ReturnType<typeof compareAddresses>,
) =>
  ({
    SAME_ADDRESS: 4,
    SAME_POSTAL_CODE: 3,
    SAME_CITY: 2,
    SAME_REGION: 1,
    DISTANT_OR_UNKNOWN: 0,
  })[comparison.proximity] *
    10 +
  comparison.similarity;

function isMissingAccountRiskSignalTable(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const prismaError = error as {
    code?: unknown;
    meta?: { table?: unknown };
  };
  return (
    prismaError.code === "P2021" &&
    typeof prismaError.meta?.table === "string" &&
    prismaError.meta.table.replaceAll('"', "").endsWith("account_risk_signals")
  );
}

async function loadCoreRiskTarget(
  userId: string,
  now: Date,
): Promise<{
  target: CoreRiskTarget | null;
  securitySignalsAvailable: boolean;
}> {
  try {
    const target = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        tcgMarketplaceAccount: { select: { savedAddresses: true } },
        riskSignals: {
          where: { site: "TCGREC", expiresAt: { gt: now } },
          select: {
            kind: true,
            valueHash: true,
            protectedValue: true,
            firstSeenAt: true,
            lastSeenAt: true,
            observationCount: true,
            expiresAt: true,
          },
        },
      },
    });
    return {
      target: target
        ? {
            id: target.id,
            name: target.name,
            savedAddresses: target.tcgMarketplaceAccount?.savedAddresses ?? [],
            riskSignals: target.riskSignals,
          }
        : null,
      securitySignalsAvailable: true,
    };
  } catch (error) {
    if (!isMissingAccountRiskSignalTable(error)) throw error;
    console.warn(
      "[account-risk] Security-signal storage is unavailable; apply pending core database migrations.",
    );
    const target = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        tcgMarketplaceAccount: { select: { savedAddresses: true } },
      },
    });
    return {
      target: target
        ? {
            id: target.id,
            name: target.name,
            savedAddresses: target.tcgMarketplaceAccount?.savedAddresses ?? [],
            riskSignals: [],
          }
        : null,
      securitySignalsAvailable: false,
    };
  }
}

function mergeCandidate(
  candidates: Map<string, AccountRiskCandidate>,
  candidate: Omit<AccountRiskCandidate, "score" | "level" | "reasons">,
  reason: RiskReason,
) {
  const existing = candidates.get(candidate.userId) ?? {
    ...candidate,
    score: 0,
    level: "LOW" as const,
    reasons: [],
  };
  if (!existing.reasons.some((item) => item.code === reason.code)) {
    existing.reasons.push(reason);
    existing.score = Math.min(100, existing.score + reason.weight);
    existing.level = riskLevel(existing.score);
  }
  candidates.set(candidate.userId, existing);
}

export async function getCoreAccountRiskReview(userId: string) {
  const now = new Date();
  const { target, securitySignalsAvailable } = await loadCoreRiskTarget(
    userId,
    now,
  );
  if (!target) return null;

  const candidates = new Map<string, AccountRiskCandidate>();
  const hashes = target.riskSignals.map((signal) => signal.valueHash);
  if (hashes.length) {
    const matches = await db.accountRiskSignal.findMany({
      where: {
        site: "TCGREC",
        userId: { not: userId },
        expiresAt: { gt: now },
        valueHash: { in: hashes },
      },
      select: {
        kind: true,
        valueHash: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            slug: true,
            createdAt: true,
            bannedAt: true,
          },
        },
      },
    });
    for (const match of matches) {
      if (
        !target.riskSignals.some(
          (signal) =>
            signal.kind === match.kind && signal.valueHash === match.valueHash,
        )
      )
        continue;
      const detail = SIGNAL_DETAILS[match.kind];
      mergeCandidate(
        candidates,
        {
          userId: match.user.id,
          name: match.user.name,
          email: match.user.email,
          phone: match.user.phone,
          slug: match.user.slug,
          createdAt: match.user.createdAt,
          banned: Boolean(match.user.bannedAt),
        },
        { code: `signal:${match.kind}`, ...detail },
      );
    }
  }

  if (target.name) {
    const possibleNames = await db.user.findMany({
      where: { id: { not: userId }, name: { not: null } },
      orderBy: { updatedAt: "desc" },
      take: 1_000,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        slug: true,
        createdAt: true,
        bannedAt: true,
      },
    });
    for (const possible of possibleNames) {
      const similarity = nameSimilarity(target.name, possible.name ?? "");
      if (similarity < 0.84) continue;
      mergeCandidate(
        candidates,
        {
          userId: possible.id,
          name: possible.name,
          email: possible.email,
          phone: possible.phone,
          slug: possible.slug,
          createdAt: possible.createdAt,
          banned: Boolean(possible.bannedAt),
        },
        {
          code: "account_name",
          label: `${Math.round(similarity * 100)}% account-name similarity`,
          weight: 20,
        },
      );
    }
  }

  const targetAddresses = addressesFromJson(target.savedAddresses);
  if (targetAddresses.length) {
    const possibleAccounts = await db.tcgMarketplaceAccount.findMany({
      where: { userId: { not: userId } },
      orderBy: { updatedAt: "desc" },
      take: 2_000,
      select: {
        userId: true,
        savedAddresses: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            slug: true,
            createdAt: true,
            bannedAt: true,
          },
        },
      },
    });
    for (const possible of possibleAccounts) {
      const candidateAddresses = addressesFromJson(possible.savedAddresses);
      const comparison = targetAddresses.reduce(
        (best, targetAddress) =>
          candidateAddresses.reduce((innerBest, candidateAddress) => {
            const next = compareAddresses(targetAddress, candidateAddress);
            return addressComparisonStrength(next) >
              addressComparisonStrength(innerBest)
              ? next
              : innerBest;
          }, best),
        {
          similarity: 0,
          distanceKm: null,
          proximity: "DISTANT_OR_UNKNOWN",
        } as ReturnType<typeof compareAddresses>,
      );
      if (
        comparison.similarity < 0.86 &&
        !["SAME_POSTAL_CODE", "SAME_CITY"].includes(comparison.proximity)
      )
        continue;
      const proximityLabel =
        comparison.proximity === "SAME_ADDRESS"
          ? "same normalized saved address"
          : comparison.proximity === "SAME_POSTAL_CODE"
            ? "same saved-address postal code"
            : comparison.proximity === "SAME_CITY"
              ? "same saved-address city"
              : "similar saved address";
      mergeCandidate(
        candidates,
        {
          userId: possible.user.id,
          name: possible.user.name,
          email: possible.user.email,
          phone: possible.user.phone,
          slug: possible.user.slug,
          createdAt: possible.user.createdAt,
          banned: Boolean(possible.user.bannedAt),
        },
        {
          code: "saved_address",
          label: `${Math.round(comparison.similarity * 100)}% address similarity · ${proximityLabel}`,
          weight:
            comparison.proximity === "SAME_ADDRESS"
              ? 80
              : comparison.similarity >= 0.86
                ? 60
                : comparison.proximity === "SAME_POSTAL_CODE"
                  ? 35
                  : 20,
        },
      );
    }
  }

  return {
    signals: target.riskSignals.map(
      ({ valueHash: _valueHash, protectedValue, ...signal }) => ({
        ...signal,
        value: revealRiskSignalValue(
          protectedValue,
          resolveRiskHashSecret(
            process.env.ACCOUNT_RISK_HASH_SECRET,
            process.env.NODE_ENV,
          ) ?? "",
        ),
      }),
    ),
    candidates,
    securitySignalsAvailable,
  };
}

export async function getAccountRiskReview(
  userId: string,
  actor: AdminIdentity,
) {
  const core = await getCoreAccountRiskReview(userId);
  if (!core) return null;
  const commerce = await adminMarketplaceClient()
    .admin<{
      candidates: Array<{
        userId: string;
        score: number;
        level: "LOW" | "REVIEW" | "HIGH";
        reasons: RiskReason[];
      }>;
      evidence: {
        commerceAvailable: boolean;
        buyerOrdersReviewed: number;
        sellerInventoryItemsReviewed: number;
      };
    }>(
      adminMarketplaceActor(actor),
      "account-risk",
      new URLSearchParams({ userId }),
    )
    .catch(() => ({
      candidates: [],
      evidence: {
        commerceAvailable: false,
        buyerOrdersReviewed: 0,
        sellerInventoryItemsReviewed: 0,
      },
    }));

  const candidateIds = commerce.candidates
    .map((candidate) => candidate.userId)
    .filter((candidateId) => !core.candidates.has(candidateId));
  const commerceUsers = candidateIds.length
    ? await db.user.findMany({
        where: { id: { in: candidateIds } },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          slug: true,
          createdAt: true,
          bannedAt: true,
        },
      })
    : [];
  const commerceUserById = new Map(
    commerceUsers.map((user) => [user.id, user]),
  );
  for (const commerceCandidate of commerce.candidates) {
    const known = core.candidates.get(commerceCandidate.userId);
    const commerceUser = commerceUserById.get(commerceCandidate.userId);
    if (!known && !commerceUser) continue;
    const candidateIdentity = known
      ? {
          userId: known.userId,
          name: known.name,
          email: known.email,
          phone: known.phone,
          slug: known.slug,
          createdAt: known.createdAt,
          banned: known.banned,
        }
      : {
          userId: commerceUser!.id,
          name: commerceUser!.name,
          email: commerceUser!.email,
          phone: commerceUser!.phone,
          slug: commerceUser!.slug,
          createdAt: commerceUser!.createdAt,
          banned: Boolean(commerceUser!.bannedAt),
        };
    for (const reason of commerceCandidate.reasons) {
      mergeCandidate(core.candidates, candidateIdentity, reason);
    }
  }
  const candidates = [...core.candidates.values()]
    .sort((left, right) => right.score - left.score)
    .slice(0, 25);

  await db.tcgAdminAuditLog.create({
    data: {
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "account.risk.review",
      targetType: "user",
      targetId: userId,
      metadata: {
        candidateCount: candidates.length,
        signalCount: core.signals.length,
        securitySignalsAvailable: core.securitySignalsAvailable,
        ...commerce.evidence,
      },
    },
  });
  return {
    signals: core.signals,
    candidates,
    evidence: commerce.evidence,
    securitySignalsAvailable: core.securitySignalsAvailable,
  };
}
