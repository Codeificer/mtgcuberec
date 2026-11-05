import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowRight, Inbox, MessageSquare, ShieldCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusPill } from "@/components/status-pill";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requireConsoleAccess } from "@/lib/auth";

export const metadata = { title: "Overview" };

export default async function DashboardPage() {
  const actor = await requireConsoleAccess("/");
  if (actor.role !== "ADMIN") redirect("/users");
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [users, newUsers, openContacts, openBugs, pendingFeatures, recentAudit] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    db.tcgContactSubmission.count({ where: { status: { in: ["NEW", "IN_PROGRESS"] } } }),
    db.bugReport.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    db.featureRequest.count({ where: { status: { in: ["NEW", "UNDER_REVIEW"] } } }),
    db.tcgAdminAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);

  const metrics = [
    { label: "Registered users", value: users, detail: `+${newUsers} in 7 days`, icon: Users, href: "/users" },
    { label: "Contact queue", value: openContacts, detail: "Needs attention", icon: Inbox, href: "/contacts" },
    { label: "Open bug reports", value: openBugs, detail: "Open or in progress", icon: AlertTriangle, href: "/feedback" },
    { label: "Feature requests", value: pendingFeatures, detail: "Awaiting a decision", icon: MessageSquare, href: "/feedback" },
  ];

  return (
    <>
      <PageHeader eyebrow="Operations" title="TCGRec control room" description="A live view of accounts, support queues, publishing controls, and administrative activity.">
        <Link className="button button--secondary" href="/system"><ShieldCheck />Check system health</Link>
      </PageHeader>
      <section className="metric-grid" aria-label="Platform metrics">
        {metrics.map(({ label, value, detail, icon: Icon, href }) => (
          <Link className="metric-card" href={href} key={label}>
            <span className="metric-card__icon"><Icon /></span>
            <strong>{value.toLocaleString()}</strong><h2>{label}</h2><p>{detail}</p><ArrowRight className="metric-card__arrow" />
          </Link>
        ))}
      </section>
      <section className="panel">
        <div className="panel__header"><div><p className="eyebrow">Security record</p><h2>Recent administrator activity</h2></div><Link href="/audit">View full audit trail <ArrowRight /></Link></div>
        {recentAudit.length ? (
          <div className="table-wrap"><table><thead><tr><th>Action</th><th>Actor</th><th>Target</th><th>Time</th></tr></thead><tbody>
            {recentAudit.map((entry) => <tr key={entry.id}><td><StatusPill value={entry.action} /></td><td>{entry.actorEmail ?? entry.actorUserId}</td><td>{entry.targetType}{entry.targetId ? ` · ${entry.targetId}` : ""}</td><td>{formatDate(entry.createdAt)}</td></tr>)}
          </tbody></table></div>
        ) : <div className="empty-state">No administrative changes have been recorded yet.</div>}
      </section>
    </>
  );
}
