import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@repo/core-db";
import { getCoreDb } from "@repo/core-db";
import {
  createTcgImpersonationToken,
  resolveTcgImpersonationSecret,
  TCG_IMPERSONATION_COOKIE,
  TCG_IMPERSONATION_SESSION_TTL_SECONDS,
  verifyTcgImpersonationToken,
} from "@repo/mtg-auth";
import { isSiteBanActive } from "@repo/moderation-policy";

export const dynamic = "force-dynamic";

const db = getCoreDb();

export async function GET(request: NextRequest) {
  const secret = resolveTcgImpersonationSecret(
    process.env.TCG_IMPERSONATION_SECRET,
  );
  const handoff = secret
    ? verifyTcgImpersonationToken(
        request.nextUrl.searchParams.get("token") ?? undefined,
        secret,
        { kind: "handoff" },
      )
    : null;
  if (!secret || !handoff) {
    return NextResponse.json(
      { error: "This support-view link is invalid or expired." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const [actor, target] = await Promise.all([
    db.user.findUnique({
      where: { id: handoff.actorUserId },
      select: { id: true, email: true, role: true, bannedAt: true },
    }),
    db.user.findUnique({
      where: { id: handoff.targetUserId },
      select: {
        id: true,
        bannedAt: true,
        siteBans: {
          where: { site: "TCGREC", revokedAt: null },
          select: { revokedAt: true, expiresAt: true },
        },
      },
    }),
  ]);
  if (
    !actor ||
    actor.role !== "ADMIN" ||
    actor.bannedAt ||
    !target ||
    target.bannedAt ||
    target.siteBans.some((ban) => isSiteBanActive(ban))
  ) {
    return NextResponse.json(
      { error: "This support view is no longer available." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const sessionToken = createTcgImpersonationToken(
    {
      kind: "session",
      actorUserId: actor.id,
      targetUserId: target.id,
      feedbackId: handoff.feedbackId,
      returnTo: handoff.returnTo,
      ttlSeconds: TCG_IMPERSONATION_SESSION_TTL_SECONDS,
    },
    secret,
  );
  const requestHeaders = request.headers;
  const ipAddress = (
    requestHeaders.get("x-forwarded-for") ?? requestHeaders.get("x-real-ip")
  )
    ?.split(",")[0]
    .trim();
  await db.tcgAdminAuditLog.create({
    data: {
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "feedback.see-as-user.activate",
      targetType: "user",
      targetId: target.id,
      metadata: {
        feedbackId: handoff.feedbackId,
        reportedPath: handoff.returnTo,
        readOnly: true,
        expiresAt: new Date(
          Date.now() + TCG_IMPERSONATION_SESSION_TTL_SECONDS * 1000,
        ).toISOString(),
      } as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
      userAgent: requestHeaders.get("user-agent")?.slice(0, 500) ?? null,
    },
  });

  const response = NextResponse.redirect(
    new URL(handoff.returnTo, request.nextUrl.origin),
    303,
  );
  response.cookies.set(TCG_IMPERSONATION_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TCG_IMPERSONATION_SESSION_TTL_SECONDS,
  });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
