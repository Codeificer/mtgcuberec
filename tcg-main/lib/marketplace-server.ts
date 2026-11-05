import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  createMarketplaceClient,
  MarketplaceClientError,
} from "@repo/marketplace-client";
import { createMtgAuthClient, DEFAULT_MTGCUBEREC_URL } from "@repo/mtg-auth";
import { getCoreDb } from "@repo/core-db";
import {
  isFeatureBanActive,
  isSiteBanActive,
  type TcgRecFeature,
} from "@repo/moderation-policy";
import { hashRiskSignal, resolveRiskHashSecret } from "@repo/account-risk";
import { ACCOUNT_RISK_COOKIE } from "@/lib/account-risk";
import { getActiveTcgImpersonation } from "@/lib/impersonation";

const authClient = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});
const db = getCoreDb();

function cookieHeader(request?: NextRequest): string {
  if (request) return request.headers.get("cookie") ?? "";
  return cookies()
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");
}

export type MarketplaceIdentity = {
  id: string;
  email: string;
  phone: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  name: string | null;
  restrictedFeatures: TcgRecFeature[];
};

export async function getMarketplaceIdentity(
  request?: NextRequest,
): Promise<MarketplaceIdentity | null> {
  const impersonation = await getActiveTcgImpersonation(request);
  const sessionUserId =
    impersonation?.user.id ??
    (await authClient.getSession(cookieHeader(request))).user?.id;
  if (!sessionUserId) return null;
  const user = await db.user.findUnique({
    where: { id: sessionUserId },
    select: {
      id: true,
      email: true,
      phone: true,
      emailVerified: true,
      phoneVerified: true,
      name: true,
      bannedAt: true,
      siteBans: {
        where: { site: "TCGREC" },
        select: { revokedAt: true, expiresAt: true },
      },
      featureBans: {
        select: { feature: true, revokedAt: true, expiresAt: true },
      },
    },
  });
  if (
    !user?.email ||
    !user.emailVerified ||
    user.bannedAt ||
    user.siteBans.some((ban) => isSiteBanActive(ban))
  )
    return null;
  if (request) {
    const device = request.cookies.get(ACCOUNT_RISK_COOKIE)?.value;
    const secret = resolveRiskHashSecret(
      process.env.ACCOUNT_RISK_HASH_SECRET,
      process.env.NODE_ENV,
    );
    if (device && secret) {
      const valueHash = hashRiskSignal("DEVICE_COOKIE", device, secret);
      const revoked = await db.accountRiskSignal.findFirst({
        where: {
          userId: user.id,
          site: "TCGREC",
          kind: "DEVICE_COOKIE",
          valueHash,
          revokedAt: { not: null },
        },
        select: { id: true },
      });
      if (revoked) return null;
    }
  }
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    emailVerified: true,
    phoneVerified: Boolean(user.phoneVerified),
    name: user.name,
    restrictedFeatures: user.featureBans
      .filter((ban) => isFeatureBanActive(ban))
      .map((ban) => ban.feature),
  };
}

export function marketplaceClient() {
  const secret =
    process.env.MARKETPLACE_ASSERTION_SECRET ??
    (process.env.NODE_ENV === "production"
      ? ""
      : "tcgrec-local-marketplace-assertion-secret-v1");
  return createMarketplaceClient({
    baseUrl: process.env.MEDUSA_BACKEND_URL ?? "http://localhost:9000",
    secret,
    audience:
      process.env.MARKETPLACE_ASSERTION_AUDIENCE ?? "tcgrec-medusa-marketplace",
    publishableKey: process.env.MEDUSA_PUBLISHABLE_KEY,
  });
}

export function marketplaceActor(identity: MarketplaceIdentity) {
  return { userId: identity.id, requestId: randomUUID() };
}

export function marketplaceApiError(error: unknown): {
  status: number;
  body: { error: string; code: string };
} {
  if (error instanceof MarketplaceClientError)
    return {
      status: error.status,
      body: { error: error.message, code: error.code },
    };
  if (error && typeof error === "object" && "issues" in error)
    return {
      status: 400,
      body: {
        error: "Check the submitted marketplace details.",
        code: "invalid_input",
      },
    };
  console.error("[TCGRec marketplace] server request failed");
  return {
    status: 500,
    body: { error: "Something went wrong. Please try again.", code: "unknown" },
  };
}
