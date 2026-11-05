import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReferralLanding } from "@/components/referral-landing";
import { db } from "@/lib/db";
import { normalizeReferralCode } from "@/lib/referrals.mjs";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "You’re invited",
  description:
    "Join TCGRec for card discovery, deck tools, recommendations, and the player marketplace.",
  robots: { index: false, follow: true },
};

export default async function ReferralLandingPage({
  params,
}: {
  params: { code: string };
}) {
  const code = normalizeReferralCode(params.code);
  if (!code) notFound();

  const program = await db.tcgReferralProgram.findUnique({
    where: { code },
    select: { user: { select: { name: true } } },
  });
  if (!program) notFound();

  const firstName = program.user.name?.trim().split(/\s+/)[0];
  return <ReferralLanding code={code} referrerName={firstName} />;
}
