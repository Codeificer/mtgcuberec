import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { StatusPill } from "@/components/status-pill";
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

export const metadata = { title: "Marketplace customer cases" };
export const dynamic = "force-dynamic";

const statuses = [
  "ALL",
  "OPEN",
  "UNDER_REVIEW",
  "AWAITING_BUYER",
  "AWAITING_SELLER",
  "RESOLVED",
  "CLOSED",
] as const;
const priorities = ["ALL", "URGENT", "HIGH", "NORMAL", "LOW"] as const;

type CaseRow = {
  id: string;
  case_number: string;
  seller_order_id: string;
  buyer_reference: string;
  seller_id: string;
  category: string;
  subject: string;
  status: string;
  priority: string;
  assigned_to?: string | null;
  risk_level: string;
  last_message_at: string;
  created_at: string;
};
type Result = { items: CaseRow[]; count: number; unavailable?: boolean };
type CaseSearchParams = MarketplaceSearchParams & { priority?: string };

export default async function MarketplaceCasesPage({
  searchParams,
}: {
  searchParams: CaseSearchParams;
}) {
  const actor = await requireMarketplaceCapability(
    "VIEW_MARKETPLACE",
    "/marketplace/cases",
  );
  const state = marketplaceQueueState(searchParams, statuses, "OPEN");
  const requestedPriority = searchParams.priority?.toUpperCase() ?? "";
  const priority = priorities.includes(
    requestedPriority as (typeof priorities)[number],
  )
    ? requestedPriority
    : "ALL";
  if (priority !== "ALL") state.params.set("priority", priority);
  const result = await adminMarketplaceClient()
    .admin<Result>(adminMarketplaceActor(actor), "cases", state.params)
    .catch(() => ({ items: [], count: 0, unavailable: true }));

  return (
    <>
      <PageHeader
        eyebrow="Marketplace · Customer care"
        title="Customer cases"
        description="Own buyer and seller conversations in a dedicated queue, with order context, assignment, risk signals, and a durable resolution history."
      />
      <section className="panel">
        <form
          action="/marketplace/cases"
          className="marketplace-filters marketplace-case-filters"
        >
          <label className="marketplace-filters__search">
            <span>Search</span>
            <span>
              <Search />
              <input
                name="q"
                defaultValue={state.query}
                maxLength={120}
                placeholder="Case, order, buyer, seller, subject, or category"
              />
            </span>
          </label>
          <label>
            <span>Status</span>
            <select name="status" defaultValue={state.status}>
              {statuses.map((item) => (
                <option value={item} key={item}>
                  {item.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Priority</span>
            <select name="priority" defaultValue={priority}>
              {priorities.map((item) => (
                <option value={item} key={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <button className="button">Apply filters</button>
          {(state.query || state.status !== "OPEN" || priority !== "ALL") && (
            <Link
              className="button button--secondary"
              href="/marketplace/cases"
            >
              Clear
            </Link>
          )}
        </form>
        {result.unavailable ? (
          <div className="alert alert--error">
            Customer cases are temporarily unavailable. Try again shortly.
          </div>
        ) : (
          <div className="panel__meta">
            {result.count.toLocaleString()} matching case
            {result.count === 1 ? "" : "s"}
          </div>
        )}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Case</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Order</th>
                <th>Participants</th>
                <th>Risk</th>
                <th>Last activity</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {result.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.subject}</strong>
                    <small className="block-id">
                      {item.case_number} · {item.category.replace(/_/g, " ")}
                    </small>
                  </td>
                  <td>
                    <StatusPill value={item.priority} />
                  </td>
                  <td>
                    <StatusPill value={item.status} />
                  </td>
                  <td>
                    <span className="block-id">{item.seller_order_id}</span>
                  </td>
                  <td>
                    <span className="block-id">
                      Buyer: {item.buyer_reference}
                    </span>
                    <span className="block-id">Seller: {item.seller_id}</span>
                  </td>
                  <td>
                    <StatusPill value={item.risk_level} />
                  </td>
                  <td>{formatDate(item.last_message_at)}</td>
                  <td>
                    <Link
                      className="button button--small button--secondary"
                      href={`/marketplace/cases/${item.id}`}
                    >
                      Open <ArrowRight />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!result.items.length && !result.unavailable && (
          <div className="empty-state">
            No customer cases match these filters.
          </div>
        )}
        <Pagination
          page={state.page}
          pages={marketplacePages(result.count)}
          path="/marketplace/cases"
          params={{ q: state.query, status: state.status, priority }}
        />
      </section>
    </>
  );
}
