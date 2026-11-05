"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/marketplace", "Overview"],
  ["/marketplace/support", "Support"],
  ["/marketplace/cases", "Cases"],
  ["/marketplace/sellers", "Sellers"],
  ["/marketplace/listings", "Listings"],
  ["/marketplace/orders", "Orders"],
  ["/marketplace/payouts", "Payouts"],
  ["/marketplace/reports", "Reports"],
  ["/marketplace/audit", "Audit"],
] as const;

export function MarketplaceNav() {
  const pathname = usePathname();
  return (
    <nav className="marketplace-nav" aria-label="Marketplace operations">
      {links.map(([href, label]) => {
        const active =
          href === "/marketplace"
            ? pathname === href
            : pathname.startsWith(href);
        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={active ? "is-active" : ""}
            href={href}
            key={href}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
