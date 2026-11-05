import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  createMtgAuthClient,
  DEFAULT_MTGCUBEREC_URL,
  type AuthSessionUser,
} from "@repo/mtg-auth";
import type { Prisma } from "@repo/core-db";
import {
  canUseCapability,
  isSiteBanActive,
  type ModerationActor,
  type ModerationGrant,
} from "@repo/moderation-policy";
import {
  hasAdminAccess,
  isTrustedMutationOrigin,
  parseAdminEmailAllowlist,
} from "@/lib/access-policy.mjs";
import { db } from "@/lib/db";

const authClient = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});

export type AdminIdentity = {
  id: string;
  email: string | null;
  name: string | null;
  role: "ADMIN" | "MODERATOR";
  grants: ModerationGrant[];
};

function cookieHeader() {
  return cookies()
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");
}

export async function getAdminIdentity(): Promise<{
  user: AdminIdentity | null;
  authenticated: boolean;
}> {
  const session = await authClient.getSession(cookieHeader());
  const sessionUser = session.user ?? null;
  if (!sessionUser?.id) return { user: null, authenticated: false };

  const freshUser = await db.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      bannedAt: true,
      moderationGrants: { where: { revokedAt: null }, select: { site: true, level: true, revokedAt: true } },
      siteBans: { where: { revokedAt: null }, select: { site: true, expiresAt: true, revokedAt: true } },
    },
  });
  const candidate: AuthSessionUser | null = freshUser
    ? { id: freshUser.id, email: freshUser.email, name: freshUser.name, role: freshUser.role }
    : null;
  const allowlist = parseAdminEmailAllowlist(process.env.TCG_ADMIN_EMAILS);
  if (!freshUser || freshUser.bannedAt) {
    return { user: null, authenticated: true };
  }

  const activeGrants = freshUser.moderationGrants.filter((grant) =>
    !freshUser.siteBans.some((ban) => ban.site === grant.site && isSiteBanActive(ban)),
  );
  const isGlobalAdmin = hasAdminAccess(candidate, allowlist);
  if (!isGlobalAdmin && (freshUser.role !== "MODERATOR" || !activeGrants.length)) {
    return { user: null, authenticated: true };
  }

  return {
    authenticated: true,
    user: {
      id: freshUser.id,
      email: freshUser.email,
      name: freshUser.name,
      role: isGlobalAdmin ? "ADMIN" : "MODERATOR",
      grants: activeGrants,
    },
  };
}

export async function requireAdmin(returnTo = "/"): Promise<AdminIdentity> {
  const identity = await getAdminIdentity();
  if (!identity.authenticated) {
    redirect(`/auth/signin?returnTo=${encodeURIComponent(returnTo)}`);
  }
  if (!identity.user || identity.user.role !== "ADMIN") redirect("/forbidden");
  return identity.user;
}

export async function requireConsoleAccess(returnTo = "/users"): Promise<AdminIdentity> {
  const identity = await getAdminIdentity();
  if (!identity.authenticated) redirect(`/auth/signin?returnTo=${encodeURIComponent(returnTo)}`);
  if (!identity.user) redirect("/forbidden");
  return identity.user;
}

export async function requireMarketplaceCapability(capability: import("@repo/moderation-policy").ModerationCapability, returnTo = "/marketplace") {
  const identity = await requireConsoleAccess(returnTo);
  if (!canUseCapability(moderationActor(identity), "TCGREC", capability)) redirect("/forbidden");
  return identity;
}

export function moderationActor(identity: AdminIdentity): ModerationActor {
  return {
    userId: identity.id,
    platformRole: identity.role,
    grants: identity.grants,
  };
}

export function assertTrustedMutationRequest() {
  const requestHeaders = headers();
  const host = (requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host"))
    ?.split(",")[0]
    .trim() ?? null;
  const protocol = (requestHeaders.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https"))
    ?.split(",")[0]
    .trim() ?? null;
  if (!isTrustedMutationOrigin(requestHeaders.get("origin"), host, protocol)) {
    throw new Error("Untrusted mutation origin.");
  }
}

export async function recordAudit(
  actor: AdminIdentity,
  action: string,
  targetType: string,
  targetId?: string | null,
  metadata?: Record<string, unknown>,
) {
  const requestHeaders = headers();
  const ipAddress = (requestHeaders.get("x-forwarded-for") ?? requestHeaders.get("x-real-ip"))
    ?.split(",")[0]
    .trim() ?? null;
  await db.tcgAdminAuditLog.create({
    data: {
      actorUserId: actor.id,
      actorEmail: actor.email,
      action,
      targetType,
      targetId: targetId ?? null,
      metadata: metadata ? (metadata as Prisma.InputJsonValue) : undefined,
      ipAddress,
      userAgent: requestHeaders.get("user-agent")?.slice(0, 500) ?? null,
    },
  });
}
