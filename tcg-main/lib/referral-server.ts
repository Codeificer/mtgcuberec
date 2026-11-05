import "server-only";

import type { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  REFERRAL_COOKIE,
  createReferralCode,
  hashReferralToken,
  isEligibleReferralConversion,
  parseReferralCookie,
  referralCookieOptions,
} from "@/lib/referrals.mjs";
import { awardMarketplaceRewards } from "@/lib/marketplace-account";

const isProduction = process.env.NODE_ENV === "production";

function isUniqueConstraintError(error: unknown) {
  return Boolean(
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === "P2002",
  );
}

export async function ensureReferralProgram(userId: string) {
  const existing = await db.tcgReferralProgram.findUnique({
    where: { userId },
    select: { id: true, code: true },
  });
  if (existing) return existing;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await db.tcgReferralProgram.create({
        data: { userId, code: createReferralCode() },
        select: { id: true, code: true },
      });
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
      const raced = await db.tcgReferralProgram.findUnique({
        where: { userId },
        select: { id: true, code: true },
      });
      if (raced) return raced;
    }
  }

  throw new Error("Could not create a unique referral code.");
}

export function clearReferralCookie(response: NextResponse) {
  response.cookies.set(REFERRAL_COOKIE, "", {
    ...referralCookieOptions(isProduction),
    maxAge: 0,
  });
}

export async function recordReferralConversion(input: {
  userId: string;
  userCreatedAt: Date;
  request: NextRequest;
  response: NextResponse;
}) {
  const parsed = parseReferralCookie(
    input.request.cookies.get(REFERRAL_COOKIE)?.value,
  );
  if (!parsed) return { converted: false };

  const tokenHash = hashReferralToken(parsed.token);
  if (!tokenHash) {
    clearReferralCookie(input.response);
    return { converted: false };
  }

  try {
    const visit = await db.tcgReferralVisit.findFirst({
      where: {
        tokenHash,
        referralProgram: { code: parsed.code },
      },
      select: {
        id: true,
        referralProgramId: true,
        firstVisitedAt: true,
        convertedAt: true,
        referralProgram: { select: { userId: true } },
      },
    });
    if (
      !visit ||
      visit.convertedAt ||
      visit.referralProgram.userId === input.userId ||
      !isEligibleReferralConversion({
        userCreatedAt: input.userCreatedAt,
        firstVisitedAt: visit.firstVisitedAt,
      })
    ) {
      return { converted: false };
    }

    await db.$transaction([
      db.tcgReferralConversion.create({
        data: {
          referralProgramId: visit.referralProgramId,
          visitId: visit.id,
          referredUserId: input.userId,
        },
      }),
      db.tcgReferralVisit.update({
        where: { id: visit.id },
        data: { convertedAt: new Date() },
      }),
    ]);
    await awardMarketplaceRewards({
      userId: visit.referralProgram.userId,
      activity: "REFERRAL",
      reference: `referral:${visit.id}`,
    });
    return { converted: true };
  } catch (error) {
    if (isUniqueConstraintError(error)) return { converted: false };
    throw error;
  } finally {
    clearReferralCookie(input.response);
  }
}
