"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Layers3, Search, Sparkles } from "lucide-react";

export function ReferralLanding({
  code,
  referrerName,
}: {
  code: string;
  referrerName?: string;
}) {
  const [captured, setCaptured] = useState(false);

  useEffect(() => {
    fetch("/api/referrals/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    })
      .then((response) => {
        if (response.ok) setCaptured(true);
      })
      .catch(() => {
        // The page remains useful if attribution is temporarily unavailable.
      });
  }, [code]);

  return (
    <>
      <section className="referral-landing-hero">
        <div className="shell referral-landing-hero__inner">
          <div>
            <p className="eyebrow eyebrow--mint">
              {referrerName
                ? `${referrerName} invited you`
                : "A player invited you"}
            </p>
            <h1>Know your cards. Build better decks. Find your next game.</h1>
            <p>
              TCGRec brings card discovery, deck tools, recommendations, and a
              player-to-player shop into one free account built for every TCG.
            </p>
            <div className="referral-actions">
              <Link
                className="button"
                href="/auth/signup?returnTo=%2Freferrals"
              >
                Join TCGRec free <ArrowRight aria-hidden="true" />
              </Link>
              <Link
                className="button button--outline"
                href="/auth/signin?returnTo=%2Freferrals"
              >
                I already have an account
              </Link>
            </div>
            <p className="referral-capture-note" aria-live="polite">
              {captured && <Check aria-hidden="true" />}
              {captured
                ? "Invite saved. Create your account whenever you’re ready."
                : "Saving your invite…"}
            </p>
          </div>
          <div className="referral-card-stack" aria-hidden="true">
            <span>DISCOVER</span>
            <span>BUILD</span>
            <span>PLAY</span>
          </div>
        </div>
      </section>

      <section className="content-section content-section--tint">
        <div className="shell referral-benefits">
          <article>
            <Search aria-hidden="true" />
            <h2>Search smarter</h2>
            <p>
              Explore connected card catalogs and exact printings without losing
              your game context.
            </p>
          </article>
          <article>
            <Sparkles aria-hidden="true" />
            <h2>Improve the list</h2>
            <p>
              Turn a deck idea into focused recommendations and a practical
              shopping list.
            </p>
          </article>
          <article>
            <Layers3 aria-hidden="true" />
            <h2>Bring the table</h2>
            <p>
              Share what you find, support player-run shops, and invite the rest
              of your playgroup.
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
