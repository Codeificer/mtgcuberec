import { NextRequest, NextResponse } from "next/server";
import { createMtgAuthClient, DEFAULT_MTGCUBEREC_URL } from "@repo/mtg-auth";
import { db } from "@/lib/db";
import { ensureReferralProgram } from "@/lib/referral-server";
import { isTcgRecAccessBlocked } from "@/lib/site-access";

export const dynamic = "force-dynamic";

const authClient = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});

export async function GET(request: NextRequest) {
  const session = await authClient.getSession(
    request.headers.get("cookie") ?? "",
  );
  if (!session.user?.id || (await isTcgRecAccessBlocked(session.user))) {
    return NextResponse.json(
      { error: "Create an account or sign in to start referring friends." },
      { status: 401 },
    );
  }

  const program = await ensureReferralProgram(session.user.id);
  const [visitTotals, signupCount, conversions] = await Promise.all([
    db.tcgReferralVisit.aggregate({
      where: { referralProgramId: program.id },
      _count: { _all: true },
      _sum: { visitCount: true },
    }),
    db.tcgReferralConversion.count({
      where: { referralProgramId: program.id },
    }),
    db.tcgReferralConversion.findMany({
      where: { referralProgramId: program.id },
      select: { createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  return NextResponse.json(
    {
      code: program.code,
      sharePath: `/refer/${program.code}`,
      totalVisits: visitTotals._sum.visitCount ?? 0,
      uniqueVisitors: visitTotals._count._all,
      signups: signupCount,
      recentSignups: conversions.map(({ createdAt }) =>
        createdAt.toISOString(),
      ),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
