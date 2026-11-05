"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  LogIn,
  Share2,
  UserPlus,
  Users,
} from "lucide-react";

type ReferralSummary = {
  code: string;
  sharePath: string;
  totalVisits: number;
  uniqueVisitors: number;
  signups: number;
  recentSignups: string[];
};

type LoadState = "loading" | "ready" | "signed-out" | "error";

export function ReferralDashboard() {
  const [state, setState] = useState<LoadState>("loading");
  const [summary, setSummary] = useState<ReferralSummary | null>(null);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    fetch("/api/referrals", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          setState("signed-out");
          return null;
        }
        if (!response.ok) throw new Error("Referral summary unavailable");
        return (await response.json()) as ReferralSummary;
      })
      .then((result) => {
        if (!result) return;
        setSummary(result);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, []);

  const shareUrl = useMemo(
    () => (summary && origin ? `${origin}${summary.sharePath}` : ""),
    [origin, summary],
  );

  async function copyLink() {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2_000);
  }

  async function shareLink() {
    if (!shareUrl) return;
    if (navigator.share) {
      await navigator.share({
        title: "Join me on TCGRec",
        text: "Discover cards, improve your decks, and shop TCGs with me on TCGRec.",
        url: shareUrl,
      });
      return;
    }
    await copyLink();
  }

  if (state === "loading") {
    return (
      <div className="referral-status" aria-live="polite">
        <Loader2 className="referral-spinner" aria-hidden="true" />
        <p>Preparing your referral link…</p>
      </div>
    );
  }

  if (state === "signed-out") {
    return (
      <section
        className="referral-signin"
        aria-labelledby="referral-signin-title"
      >
        <LogIn aria-hidden="true" />
        <p className="eyebrow">Your link starts with an account</p>
        <h2 id="referral-signin-title">Sign in to invite your playgroup.</h2>
        <p>
          Every free TCGRec account gets one permanent referral link and a
          private dashboard for visits and new-member signups.
        </p>
        <div className="referral-actions">
          <Link className="button" href="/auth/signup?returnTo=%2Freferrals">
            Create a free account
          </Link>
          <Link
            className="button button--outline"
            href="/auth/signin?returnTo=%2Freferrals"
          >
            Sign in
          </Link>
        </div>
      </section>
    );
  }

  if (state === "error" || !summary) {
    return (
      <div className="referral-status" role="alert">
        <p>Your referral dashboard could not load. Please try again.</p>
        <button
          className="button button--outline"
          onClick={() => window.location.reload()}
        >
          Reload dashboard
        </button>
      </div>
    );
  }

  const conversionRate = summary.uniqueVisitors
    ? Math.round((summary.signups / summary.uniqueVisitors) * 100)
    : 0;

  return (
    <div className="referral-dashboard">
      <section
        className="referral-share-card"
        aria-labelledby="your-link-title"
      >
        <div>
          <p className="eyebrow">Your permanent invite</p>
          <h2 id="your-link-title">Share TCGRec with your table.</h2>
          <p>
            Send this link to friends, your Discord, or your local playgroup.
            New accounts created within 30 days are credited to you.
          </p>
        </div>
        <div className="referral-link-row">
          <label htmlFor="referral-link">Referral link</label>
          <div>
            <input id="referral-link" readOnly value={shareUrl} />
            <button className="button" type="button" onClick={copyLink}>
              {copied ? (
                <Check aria-hidden="true" />
              ) : (
                <Copy aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
        <button
          className="button button--outline"
          type="button"
          onClick={shareLink}
        >
          <Share2 aria-hidden="true" /> Share invite
        </button>
      </section>

      <section className="referral-stats" aria-label="Referral performance">
        <article>
          <Share2 aria-hidden="true" />
          <span>{summary.totalVisits}</span>
          <p>Total visits</p>
        </article>
        <article>
          <Users aria-hidden="true" />
          <span>{summary.uniqueVisitors}</span>
          <p>Unique visitors</p>
        </article>
        <article>
          <UserPlus aria-hidden="true" />
          <span>{summary.signups}</span>
          <p>New members</p>
        </article>
        <article>
          <Check aria-hidden="true" />
          <span>{conversionRate}%</span>
          <p>Visitor conversion</p>
        </article>
      </section>

      <section
        className="referral-activity"
        aria-labelledby="referral-activity-title"
      >
        <div>
          <p className="eyebrow">Recent activity</p>
          <h2 id="referral-activity-title">New members from your link</h2>
        </div>
        {summary.recentSignups.length ? (
          <ol>
            {summary.recentSignups.map((createdAt) => (
              <li key={createdAt}>
                <span>
                  <UserPlus aria-hidden="true" /> New TCGRec member
                </span>
                <time dateTime={createdAt}>
                  {new Intl.DateTimeFormat(undefined, {
                    dateStyle: "medium",
                  }).format(new Date(createdAt))}
                </time>
              </li>
            ))}
          </ol>
        ) : (
          <p className="referral-empty">
            No signups yet. Copy your link and invite the first member of your
            playgroup.
          </p>
        )}
      </section>
    </div>
  );
}
