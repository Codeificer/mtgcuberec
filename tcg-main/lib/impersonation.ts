import "server-only";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getCoreDb } from "@repo/core-db";
import {
  resolveTcgImpersonationSecret,
  TCG_IMPERSONATION_COOKIE,
  type TcgImpersonationClaims,
  verifyTcgImpersonationToken,
} from "@repo/mtg-auth";
import { isSiteBanActive } from "@repo/moderation-policy";

const db = getCoreDb();

export type ActiveTcgImpersonation = {
  claims: TcgImpersonationClaims;
  user: {
    id: string;
    role: string;
    email: string | null;
    phone: string | null;
    name: string | null;
    image: string | null;
  };
};

function impersonationCookie(request?: NextRequest): string | undefined {
  return request
    ? request.cookies.get(TCG_IMPERSONATION_COOKIE)?.value
    : cookies().get(TCG_IMPERSONATION_COOKIE)?.value;
}

export async function getActiveTcgImpersonation(
  request?: NextRequest,
): Promise<ActiveTcgImpersonation | null> {
  const secret = resolveTcgImpersonationSecret(
    process.env.TCG_IMPERSONATION_SECRET,
  );
  if (!secret) return null;
  const claims = verifyTcgImpersonationToken(
    impersonationCookie(request),
    secret,
    { kind: "session" },
  );
  if (!claims) return null;

  const user = await db.user.findUnique({
    where: { id: claims.targetUserId },
    select: {
      id: true,
      role: true,
      email: true,
      phone: true,
      name: true,
      image: true,
      bannedAt: true,
      siteBans: {
        where: { site: "TCGREC", revokedAt: null },
        select: { revokedAt: true, expiresAt: true },
      },
    },
  });
  if (
    !user ||
    user.bannedAt ||
    user.siteBans.some((ban) => isSiteBanActive(ban))
  ) {
    return null;
  }
  return {
    claims,
    user: {
      id: user.id,
      role: user.role,
      email: user.email,
      phone: user.phone,
      name: user.name,
      image: user.image,
    },
  };
}
