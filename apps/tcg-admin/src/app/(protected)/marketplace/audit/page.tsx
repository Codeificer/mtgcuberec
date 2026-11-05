import {
  MarketplaceFilters,
  QueueEmpty,
  QueueMeta,
} from "@/components/marketplace-queue";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { requireMarketplaceCapability } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import {
  marketplacePages,
  marketplaceQueueState,
  type MarketplaceSearchParams,
} from "@/lib/marketplace-admin";
import {
  adminMarketplaceActor,
  adminMarketplaceClient,
} from "@/lib/marketplace";

export const metadata = { title: "Marketplace audit history" };
export const dynamic = "force-dynamic";

const statuses = ["ALL"] as const;
type AuditEntry = {
  id: string;
  actor_type: string;
  actor_reference: string;
  action: string;
  target_type: string;
  target_id?: string | null;
  reason?: string | null;
  request_id: string;
  created_at: string;
};
type Result = { items: AuditEntry[]; count: number; unavailable?: boolean };

export default async function MarketplaceAuditPage({
  searchParams,
}: {
  searchParams: MarketplaceSearchParams;
}) {
  const actor = await requireMarketplaceCapability(
    "VIEW_MARKETPLACE",
    "/marketplace/audit",
  );
  const state = marketplaceQueueState(searchParams, statuses);
  const result = await adminMarketplaceClient()
    .admin<Result>(adminMarketplaceActor(actor), "audit", state.params)
    .catch(() => ({ items: [], count: 0, unavailable: true }));

  return (
    <>
      <PageHeader
        eyebrow="Marketplace · Governance"
        title="Audit history"
        description="Trace marketplace actions in an immutable, searchable record kept separate from active operations."
      />
      <section className="panel">
        <MarketplaceFilters
          action="/marketplace/audit"
          query={state.query}
          status={state.status}
          statuses={statuses}
          placeholder="Action, actor, target, request, reason, or audit ID"
        />
        <QueueMeta
          count={result.count}
          label="event"
          unavailable={result.unavailable}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Target</th>
                <th>Reason</th>
                <th>Request</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((entry) => (
                <tr key={entry.id}>
                  <td>{formatDate(entry.created_at)}</td>
                  <td>
                    <strong>{entry.action}</strong>
                    <small className="block-id">{entry.id}</small>
                  </td>
                  <td>
                    {entry.actor_type}
                    <small className="block-id">{entry.actor_reference}</small>
                  </td>
                  <td>
                    {entry.target_type}
                    <small className="block-id">{entry.target_id ?? "—"}</small>
                  </td>
                  <td className="marketplace-reason-cell">
                    {entry.reason ?? "—"}
                  </td>
                  <td>
                    <span className="block-id">{entry.request_id}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!result.items.length && !result.unavailable && (
          <QueueEmpty>No audit events match this search.</QueueEmpty>
        )}
        <Pagination
          page={state.page}
          pages={marketplacePages(result.count)}
          path="/marketplace/audit"
          params={{ q: state.query }}
        />
      </section>
    </>
  );
}
