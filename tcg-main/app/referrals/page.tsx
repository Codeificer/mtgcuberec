import type { Metadata } from "next";
import { ReferralDashboard } from "@/components/referral-dashboard";

export const metadata: Metadata = {
  title: "Refer friends",
  description:
    "Share your personal TCGRec invite and see visits and new-member signups.",
};

export default function ReferralsPage() {
  return (
    <>
      <section className="page-hero referral-hero">
        <div className="shell simple-page">
          <p className="eyebrow eyebrow--mint">Grow your playgroup</p>
          <h1>Good card tools are better with friends.</h1>
          <p>
            Give your community one clean path into TCGRec and see the impact
            without exposing anyone’s account details.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell referral-shell">
          <ReferralDashboard />
        </div>
      </section>
    </>
  );
}
