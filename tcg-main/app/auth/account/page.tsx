"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bookmark, PackageCheck, Store, Users } from "lucide-react";
import { CookieSettingsButton } from "@/components/cookie-consent-banner";
import { AccountControlCenter } from "@/components/account-control-center";

interface SessionUser {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
}

export const dynamic = "force-dynamic";

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { user?: SessionUser | null }) => {
        if (!data.user) {
          router.replace("/auth/signin?returnTo=/auth/account");
        } else {
          setUser(data.user);
        }
      })
      .catch(() => router.replace("/auth/signin?returnTo=/auth/account"))
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <div className="auth-shell">
        <div className="form-card">
          <p className="eyebrow eyebrow--mint">Account</p>
          <p>Loading…</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="auth-shell account-page-shell">
      <div className="form-card">
        <p className="eyebrow eyebrow--mint">Your account</p>
        <h1>Account settings</h1>

        <dl style={{ display: "grid", gap: "12px", margin: "20px 0 24px" }}>
          {user.name && (
            <div>
              <dt
                style={{
                  fontSize: ".72rem",
                  fontWeight: 800,
                  letterSpacing: ".1em",
                  textTransform: "uppercase",
                  color: "var(--muted)",
                }}
              >
                Name
              </dt>
              <dd style={{ margin: 0, fontWeight: 700 }}>{user.name}</dd>
            </div>
          )}
          {user.email && (
            <div>
              <dt
                style={{
                  fontSize: ".72rem",
                  fontWeight: 800,
                  letterSpacing: ".1em",
                  textTransform: "uppercase",
                  color: "var(--muted)",
                }}
              >
                Email
              </dt>
              <dd style={{ margin: 0 }}>{user.email}</dd>
            </div>
          )}
        </dl>

        <p className="form-note">
          TCGRec uses the same passwordless account as MTGCubeRec. Your shared
          account identity is shown above, and all TCGRec account actions stay
          on this site.
        </p>

        <Link className="button" href="/sell" style={{ marginTop: 8 }}>
          <Store size={18} aria-hidden="true" /> Sell cards on TCGRec
        </Link>

        <Link
          className="button button--outline"
          href="/orders"
          style={{ marginTop: 8 }}
        >
          <PackageCheck size={18} aria-hidden="true" /> Track card orders
        </Link>

        <Link
          className="button button--outline"
          href="/marketplace"
          style={{ marginTop: 8 }}
        >
          <Bookmark size={18} aria-hidden="true" /> Watchlists, alerts & rewards
        </Link>

        <Link
          className="button button--outline"
          href="/referrals"
          style={{ marginTop: 8 }}
        >
          <Users size={18} aria-hidden="true" /> Refer friends
        </Link>

        <CookieSettingsButton className="button button--outline">
          Manage privacy choices
        </CookieSettingsButton>

        <p className="form-note">
          Privacy choices apply to this browser rather than your shared account.
          You can also review the{" "}
          <Link href="/privacy">privacy and storage notice</Link>.
        </p>

        <button
          className="button button--outline"
          style={{ marginTop: 8 }}
          onClick={async () => {
            await fetch("/api/auth/signout", { method: "POST" }).catch(
              () => {},
            );
            window.location.href = "/";
          }}
        >
          Sign out
        </button>
      </div>
      <AccountControlCenter email={user.email} phone={user.phone} />
    </div>
  );
}
