import { updateContactAction } from "@/app/actions";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { StatusPill } from "@/components/status-pill";
import { parsePageNumber } from "@/lib/admin-inputs.mjs";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Contact inbox" };
const PAGE_SIZE = 20;
const statuses = ["ALL", "NEW", "IN_PROGRESS", "RESOLVED", "ARCHIVED"];

export default async function ContactsPage({ searchParams }: { searchParams: { status?: string; page?: string } }) {
  await requireAdmin("/contacts");
  const status = statuses.includes(searchParams.status ?? "") ? searchParams.status! : "ALL";
  const page = parsePageNumber(searchParams.page);
  const where = status === "ALL" ? {} : { status };
  const [messages, total] = await Promise.all([
    db.tcgContactSubmission.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.tcgContactSubmission.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <>
      <PageHeader eyebrow="Customer care" title="Contact inbox" description="Review messages submitted through TCGRec and track each conversation to resolution." />
      <nav className="filter-bar" aria-label="Contact status filters">{statuses.map((item) => <a key={item} className={status === item ? "is-active" : ""} href={`/contacts?status=${item}`}>{item.replace(/_/g, " ")}</a>)}</nav>
      <div className="message-stack">
        {messages.map((message) => (
          <article className="message-card" key={message.id}>
            <header><div><div className="pill-row"><StatusPill value={message.status} /><StatusPill value={message.topic} /></div><h2>{message.name}</h2><a href={`mailto:${encodeURIComponent(message.email)}`}>{message.email}</a></div><time>{formatDate(message.createdAt)}</time></header>
            <p className="message-card__body">{message.message}</p>
            <div className="delivery-line">Delivery: {message.deliveredAt ? `sent ${formatDate(message.deliveredAt)}` : message.deliveryError ? `failed — ${message.deliveryError}` : "pending"}</div>
            <form className="workflow-form" action={updateContactAction}><input type="hidden" name="id" value={message.id} /><label>Status<select name="status" defaultValue={message.status}>{statuses.slice(1).map((item) => <option value={item} key={item}>{item.replace(/_/g, " ")}</option>)}</select></label><label className="workflow-form__note">Internal note<textarea name="note" defaultValue={message.internalNote ?? ""} maxLength={4000} rows={2} /></label><button className="button button--small">Save</button></form>
          </article>
        ))}
        {!messages.length && <div className="empty-state">No contact messages match this filter.</div>}
      </div>
      <Pagination page={page} pages={pages} path="/contacts" params={{ status }} />
    </>
  );
}
