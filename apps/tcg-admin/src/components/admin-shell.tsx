import Link from "next/link";
import {
  Activity,
  BellRing,
  FileText,
  Gauge,
  History,
  Inbox,
  Map,
  Megaphone,
  Settings,
  Shield,
  Store,
  Users,
} from "lucide-react";
import { canUseCapability } from "@repo/moderation-policy";
import { moderationActor } from "@/lib/auth";
import type { AdminIdentity } from "@/lib/auth";
import { SignOutButton } from "@/components/sign-out-button";

const navigation = [
  { href: "/", label: "Overview", icon: Gauge },
  { href: "/users", label: "Users", icon: Users },
  { href: "/contacts", label: "Contact inbox", icon: Inbox },
  { href: "/feedback", label: "Product feedback", icon: FileText },
  { href: "/content", label: "Site controls", icon: Settings },
  { href: "/advertising", label: "Advertising", icon: Megaphone },
  { href: "/notifications", label: "Notifications", icon: BellRing },
  { href: "/marketplace", label: "Marketplace", icon: Store },
  { href: "/audit", label: "Audit trail", icon: History },
  { href: "/system", label: "System health", icon: Activity },
  { href: "/site-map", label: "Site map", icon: Map },
];

export function AdminShell({
  user,
  children,
}: {
  user: AdminIdentity;
  children: React.ReactNode;
}) {
  const visibleNavigation =
    user.role === "ADMIN"
      ? navigation
      : navigation.filter(
          (item) =>
            item.href === "/users" ||
            (item.href === "/marketplace" &&
              canUseCapability(
                moderationActor(user),
                "TCGREC",
                "VIEW_MARKETPLACE",
              )),
        );
  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <Link
          href={user.role === "ADMIN" ? "/" : "/users"}
          className="admin-brand"
        >
          <Shield aria-hidden="true" />
          <span>
            TCG<span>REC</span>
            <small>ADMIN</small>
          </span>
        </Link>
        <nav aria-label="Administration">
          {visibleNavigation.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}>
              <Icon aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-user">
          <strong>
            {user.name ??
              (user.role === "ADMIN" ? "Administrator" : "Moderator")}
          </strong>
          <span>{user.email ?? user.id}</span>
          <SignOutButton />
        </div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
