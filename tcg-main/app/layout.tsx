import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SiteAnnouncement } from "@/components/site-announcement";
import { CookieConsentBanner } from "@/components/cookie-consent-banner";
import { ShoppingListProvider } from "@/components/shopping-list-provider";
import { getTcgSiteConfig } from "@/lib/site-admin";
import { getActiveTcgImpersonation } from "@/lib/impersonation";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "TCGRec — Discover. Build. Play Smarter.",
    template: "%s · TCGRec",
  },
  description:
    "Card recommendations, deck optimization, discovery, and price comparison for every TCG you love.",
  keywords: [
    "TCG",
    "deck builder",
    "card recommendations",
    "card search",
    "trading card games",
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const siteConfig = await getTcgSiteConfig();
  const impersonation = await getActiveTcgImpersonation();
  let accessibility = "";
  try {
    const raw = cookies().get("tcgrec_accessibility")?.value;
    if (raw) {
      const profile = JSON.parse(
        Buffer.from(raw, "base64url").toString("utf8"),
      ) as Record<string, boolean>;
      accessibility = Object.entries(profile)
        .filter(([, enabled]) => enabled)
        .map(([key]) => key)
        .join(" ");
    }
  } catch {
    accessibility = "";
  }
  return (
    <html lang="en" data-accessibility={accessibility}>
      <body>
        <ShoppingListProvider>
          <a className="skip-link" href="#main-content">
            Skip to content
          </a>
          {impersonation && (
            <aside className="impersonation-banner" role="status">
              <div>
                <strong>
                  Viewing as{" "}
                  {impersonation.user.name ??
                    impersonation.user.email ??
                    impersonation.user.id}
                </strong>
                <span>
                  Read-only support session · ends{" "}
                  {new Date(
                    impersonation.claims.expiresAt * 1000,
                  ).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <form action="/api/auth/impersonation/stop" method="post">
                <button className="button button--outline button--small">
                  Exit user view
                </button>
              </form>
            </aside>
          )}
          <SiteAnnouncement config={siteConfig} />
          <Suspense
            fallback={<div className="site-header" aria-hidden="true" />}
          >
            <SiteHeader navigationMenus={siteConfig.navigationMenus} />
          </Suspense>
          <main id="main-content">{children}</main>
          <SiteFooter />
          <CookieConsentBanner />
        </ShoppingListProvider>
      </body>
    </html>
  );
}
