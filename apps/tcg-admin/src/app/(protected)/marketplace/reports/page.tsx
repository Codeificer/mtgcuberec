import { canUseCapability } from "@repo/moderation-policy";
import {
  MarketplaceAction,
  MarketplaceFilters,
  QueueEmpty,
  QueueMeta,
} from "@/components/marketplace-queue";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { StatusPill } from "@/components/status-pill";
import { moderationActor, requireMarketplaceCapability } from "@/lib/auth";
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

export const metadata = { title: "Marketplace reports" };
export const dynamic = "force-dynamic";

const statuses = ["ALL", "OPEN", "REVIEWING", "RESOLVED", "DISMISSED"] as const;
type Report = {
  id: string;
  reporter_reference: string;
  target_type: string;
  target_id: string;
  reason: string;
  details: string;
  status: string;
  resolution?: string | null;
  created_at: string;
};
type Result = { items: Report[]; count: number; unavailable?: boolean };

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: MarketplaceSearchParams;
}) {
  const actor = await requireMarketplaceCapability(
    "VIEW_MARKETPLACE",
    "/marketplace/reports",
  );
  const state = marketplaceQueueState(searchParams, statuses, "OPEN");
  const result = await adminMarketplaceClient()
    .admin<Result>(adminMarketplaceActor(actor), "reports", state.params)
    .catch(() => ({ items: [], count: 0, unavailable: true }));
  const canManage = canUseCapability(
    moderationActor(actor),
    "TCGREC",
    "MODERATE_LISTINGS",
  );

  return (
    <>
      <PageHeader
        eyebrow="Marketplace · Trust"
        title="Reports"
        description="A dedicated exception inbox for buyer and seller reports, defaulting to open cases that need review."
      />
      <section className="panel">
        <MarketplaceFilters
          action="/marketplace/reports"
          query={state.query}
          status={state.status}
          statuses={statuses}
          placeholder="Reporter, target ID, reason, details, or report ID"
        />
        <QueueMeta
          count={result.count}
          label="report"
          unavailable={result.unavailable}
        />
      </section>
      <div className="message-stack">
        {result.items.map((report) => (
          <article className="message-card marketplace-report" key={report.id}>
            <header>
              <div>
                <div className="pill-row">
                  <StatusPill value={report.status} />
                  <StatusPill value={report.target_type} />
                </div>
                <h2>{report.reason}</h2>
                <small>
                  {report.target_id} · reported by {report.reporter_reference}
                </small>
              </div>
              <time>{formatDate(report.created_at)}</time>
            </header>
            <p className="message-card__body">{report.details}</p>
            {report.resolution && (
              <p className="marketplace-resolution">
                <strong>Resolution</strong>
                {report.resolution}
              </p>
            )}
            {canManage &&
              !["RESOLVED", "DISMISSED"].includes(report.status) && (
                <div className="marketplace-report__actions">
                  <MarketplaceAction
                    resource="reports"
                    id={report.id}
                    action="resolve"
                    label="Resolve"
                  />
                  <MarketplaceAction
                    resource="reports"
                    id={report.id}
                    action="dismiss"
                    label="Dismiss"
                  />
                </div>
              )}
          </article>
        ))}
        {!result.items.length && !result.unavailable && (
          <QueueEmpty>No reports match these filters.</QueueEmpty>
        )}
      </div>
      <Pagination
        page={state.page}
        pages={marketplacePages(result.count)}
        path="/marketplace/reports"
        params={{ q: state.query, status: state.status }}
      />
    </>
  );
}
