import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { StatusPill } from "@/components/status-pill";
import { parsePageNumber } from "@/lib/admin-inputs.mjs";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Audit trail" };
const PAGE_SIZE = 40;

export default async function AuditPage({ searchParams }: { searchParams: { page?: string } }) {
  await requireAdmin("/audit");
  const page = parsePageNumber(searchParams.page);
  const [entries, total] = await Promise.all([
    db.tcgAdminAuditLog.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.tcgAdminAuditLog.count(),
  ]);
  return (
    <>
      <PageHeader eyebrow="Accountability" title="Audit trail" description="An append-only record of material changes made through the TCGRec administration console." />
      <section className="panel"><div className="table-wrap"><table><thead><tr><th>Time</th><th>Action</th><th>Actor</th><th>Target</th><th>Context</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id}><td>{formatDate(entry.createdAt)}</td><td><StatusPill value={entry.action} /></td><td>{entry.actorEmail ?? entry.actorUserId}</td><td>{entry.targetType}{entry.targetId ? <small className="block-id">{entry.targetId}</small> : null}</td><td><code>{entry.metadata ? JSON.stringify(entry.metadata) : "—"}</code></td></tr>)}</tbody></table></div>{!entries.length && <div className="empty-state">No audit events have been recorded.</div>}<Pagination page={page} pages={Math.max(1, Math.ceil(total / PAGE_SIZE))} path="/audit" /></section>
    </>
  );
}
