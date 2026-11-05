import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@repo/mtg-ui";
import { ClientThemeSwitcher } from "@/components/ClientThemeSwitcher";

export const metadata: Metadata = {
  title: "MTG Analysis Admin",
  description: "Admin, Review & Evaluation UI for the MTG Analysis Service",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
          <nav
            className="border-b border-cr-nav"
            style={{ backgroundColor: "var(--cr-nav-background)" }}
          >
            <div className="flex items-center gap-6 px-6 py-3">
              <strong
                className="text-sm font-bold"
                style={{ color: "var(--cr-primary)" }}
              >
                MTG Admin
              </strong>
              {[
                { href: "/",            label: "Dashboard" },
                { href: "/review",      label: "Review Queue" },
                { href: "/scoring",     label: "Scoring Config" },
                { href: "/sets",        label: "Sets" },
                { href: "/cards",       label: "Cards" },
                { href: "/mechanics",   label: "Mechanics" },
                { href: "/keyword-synergies", label: "Ability Synergies" },
                { href: "/evaluation",  label: "Evaluation Lab" },
                { href: "/validation",  label: "Validation" },
              ].map(({ href, label }) => (
                <a
                  key={href}
                  href={href}
                  className="text-sm transition-cr-fast hover:text-cr-foreground text-cr-nav-muted"
                >
                  {label}
                </a>
              ))}

              {/* Spacer + theme toggle — client-only to avoid hydration mismatch */}
              <div className="ml-auto">
                <ClientThemeSwitcher />
              </div>
            </div>
          </nav>

          <main className="p-6">{children}</main>
        </ThemeProvider>
      </body>
    </html>
  );
}
