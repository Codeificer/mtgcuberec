"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Home,
  Layers3,
  LifeBuoy,
  RefreshCw,
  Sparkles,
} from "lucide-react";

type SiteErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
  eyebrow?: string;
  title?: string;
  description?: string;
  reassurance?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
};

export function SiteError({
  error,
  reset,
  eyebrow = "Unexpected detour",
  title = "We hit a snag in the shuffle.",
  description = "TCGRec stopped before it could finish loading this page. Try the request once more, or take a different route while we regroup.",
  reassurance = "Your cart and account data stay put when this screen appears.",
  secondaryHref = "/shop",
  secondaryLabel = "Browse the shop",
}: SiteErrorProps) {
  useEffect(() => {
    console.error("[TCGRec page error]", error);
  }, [error]);

  return (
    <section className="error-page" aria-labelledby="error-page-title">
      <div className="shell error-page__layout">
        <div className="error-page__copy">
          <p className="eyebrow eyebrow--mint">{eyebrow}</p>
          <h1 id="error-page-title">{title}</h1>
          <p>{description}</p>
          <div className="error-page__notice">
            <Sparkles aria-hidden="true" />
            <span>{reassurance}</span>
          </div>
          <div className="error-page__actions">
            <button className="button" type="button" onClick={reset}>
              <RefreshCw aria-hidden="true" /> Try again
            </button>
            <Link className="button button--outline" href={secondaryHref}>
              {secondaryLabel} <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <div className="error-page__quiet-links">
            <Link href="/">
              <Home aria-hidden="true" /> Go home
            </Link>
            <Link href="/help">
              <LifeBuoy aria-hidden="true" /> Get help
            </Link>
          </div>
        </div>

        <div className="error-page__art" aria-hidden="true">
          <div className="error-card error-card--back" />
          <div className="error-card error-card--middle" />
          <div className="error-card error-card--front">
            <span className="error-card__corner">TCG</span>
            <span className="error-card__mark">
              <Layers3 />
            </span>
            <span className="error-card__message">RESHUFFLE</span>
          </div>
          <span className="error-page__spark error-page__spark--one">✦</span>
          <span className="error-page__spark error-page__spark--two">✦</span>
        </div>
      </div>
    </section>
  );
}
