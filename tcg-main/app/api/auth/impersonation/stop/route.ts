import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@repo/core-db";
import { getCoreDb } from "@repo/core-db";
import { TCG_IMPERSONATION_COOKIE } from "@repo/mtg-auth";
import { rejectCrossOrigin } from "@/lib/cart-session";
import { getActiveTcgImpersonation } from "@/lib/impersonation";

export const dynamic = "force-dynamic";

const db = getCoreDb();

export async function POST(request: NextRequest) {
  const rejected = rejectCrossOrigin(request);
  if (rejected) return rejected;
  const active = await getActiveTcgImpersonation(request);
  if (active) {
    await db.tcgAdminAuditLog.create({
      data: {
        actorUserId: active.claims.actorUserId,
        action: "feedback.see-as-user.stop",
        targetType: "user",
        targetId: active.user.id,
        metadata: {
          feedbackId: active.claims.feedbackId,
          reportedPath: active.claims.returnTo,
          readOnly: true,
        } as Prisma.InputJsonValue,
        ipAddress: (
          request.headers.get("x-forwarded-for") ??
          request.headers.get("x-real-ip")
        )
          ?.split(",")[0]
          .trim(),
        userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? null,
      },
    });
  }
  const response = NextResponse.redirect(new URL("/", request.url), 303);
  response.cookies.set(TCG_IMPERSONATION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
