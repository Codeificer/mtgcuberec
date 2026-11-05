import Link from "next/link";
import { ArrowLeft, Bot, ShieldAlert } from "lucide-react";
import { notFound } from "next/navigation";
import { canUseCapability } from "@repo/moderation-policy";
import { marketplaceAdminAction } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { PageHeader } from "@/components/page-header";
import { StatusPill } from "@/components/status-pill";
import { moderationActor, requireMarketplaceCapability } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getCoreAccountRiskReview } from "@/lib/account-risk";
import { db } from "@/lib/db";
import { formatMarketplaceMoney } from "@/lib/marketplace-admin";
import {
  adminMarketplaceActor,
  adminMarketplaceClient,
} from "@/lib/marketplace";

export const dynamic = "force-dynamic";

type CaseMessage = {
  id: string;
  author_type: string;
  author_reference: string;
  body: string;
  created_at: string;
};
type CaseHistory = {
  id: string;
  case_number: string;
  subject: string;
  status: string;
  created_at: string;
};
type CaseDetail = {
  id: string;
  case_number: string;
  buyer_reference: string;
  seller_id: string;
  category: string;
  subject: string;
  status: string;
  priority: string;
  assigned_to?: string | null;
  resolution?: string | null;
  created_at: string;
  last_message_at: string;
  risk_score: number;
  risk_level: string;
  risk_signals?: Array<{
    code: string;
    label: string;
    weight: number;
    subject: string;
  }> | null;
  risk_summary?: string | null;
  risk_engine?: string | null;
  risk_scanned_at?: string | null;
  messages: CaseMessage[];
  sellerOrder: {
    id: string;
    orderNumber: string;
    state: string;
    totalMinor: number;
    currency: string;
  };
  order: { id: string; orderNumber: string; status: string; createdAt: string };
  seller: {
    id: string;
    userId: string;
    slug: string;
    displayName: string;
    status: string;
    ratingAverage: number;
    ratingCount: number;
    createdAt: string;
  };
  buyerHistory: CaseHistory[];
  sellerHistory: CaseHistory[];
};

export default async function MarketplaceCasePage({
  params,
}: {
  params: { id: string };
}) {
  const actor = await requireMarketplaceCapability(
    "VIEW_MARKETPLACE",
    `/marketplace/cases/${params.id}`,
  );
  const result = await adminMarketplaceClient()
    .admin<{ item: CaseDetail }>(
      adminMarketplaceActor(actor),
      "cases",
      new URLSearchParams({ id: params.id }),
    )
    .catch(() => null);
  if (!result?.item) notFound();
  const item = result.item;
  const canResolve = canUseCapability(
    moderationActor(actor),
    "TCGREC",
    "RESOLVE_ORDERS",
  );
  const canReviewIdentityRisk = canUseCapability(
    moderationActor(actor),
    "TCGREC",
    "BAN_USERS",
  );
  const [buyerRisk, sellerRisk] = canReviewIdentityRisk
    ? await Promise.all([
        getCoreAccountRiskReview(item.buyer_reference),
        getCoreAccountRiskReview(item.seller.userId),
      ])
    : [null, null];
  if (canReviewIdentityRisk) {
    await db.tcgAdminAuditLog.create({
      data: {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "marketplace.case.identity-risk.review",
        targetType: "marketplace_case",
        targetId: item.id,
        metadata: {
          buyerCandidateCount: buyerRisk?.candidates.size ?? 0,
          sellerCandidateCount: sellerRisk?.candidates.size ?? 0,
        },
      },
    });
  }
  const closed = ["RESOLVED", "CLOSED"].includes(item.status);

  return (
    <>
      <Link className="marketplace-back-link" href="/marketplace/cases">
        <ArrowLeft /> Back to customer cases
      </Link>
      <PageHeader
        eyebrow={`Customer case · ${item.case_number}`}
        title={item.subject}
        description={`${item.category.replace(/_/g, " ")} · Opened ${formatDate(item.created_at)}`}
      >
        <div className="pill-row">
          <StatusPill value={item.priority} />
          <StatusPill value={item.status} />
        </div>
      </PageHeader>

      <section className="marketplace-case-summary">
        <div>
          <span>Seller order</span>
          <strong>{item.sellerOrder.orderNumber}</strong>
          <small>
            {formatMarketplaceMoney(
              item.sellerOrder.totalMinor,
              item.sellerOrder.currency,
            )}{" "}
            · {item.sellerOrder.state.replace(/_/g, " ")}
          </small>
        </div>
        <div>
          <span>Buyer</span>
          <strong>{item.buyer_reference}</strong>
          {canReviewIdentityRisk && (
            <small>
              {buyerRisk?.candidates.size ?? 0} security/name link(s); open
              account for full review
            </small>
          )}
          <Link href={`/users/${item.buyer_reference}`}>Open account</Link>
        </div>
        <div>
          <span>Seller</span>
          <strong>{item.seller.displayName}</strong>
          <small>
            {item.seller.status} ·{" "}
            {Number(item.seller.ratingAverage).toFixed(1)} (
            {item.seller.ratingCount})
          </small>
          {canReviewIdentityRisk && (
            <small>
              {sellerRisk?.candidates.size ?? 0} security/name link(s); open
              account for full review
            </small>
          )}
          <Link href={`/users/${item.seller.userId}`}>Open account</Link>
        </div>
        <div>
          <span>Owner</span>
          <strong>{item.assigned_to ?? "Unassigned"}</strong>
          <small>Last activity {formatDate(item.last_message_at)}</small>
        </div>
      </section>

      <div className="marketplace-case-layout">
        <main>
          <section className="panel">
            <div className="panel__header">
              <div>
                <p className="eyebrow">Conversation</p>
                <h2>Case messages</h2>
              </div>
              <span>
                {item.messages.length} message
                {item.messages.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="case-timeline">
              {item.messages.map((message) => (
                <article
                  className={`case-message case-message--${message.author_type.toLowerCase()}`}
                  key={message.id}
                >
                  <header>
                    <div>
                      <StatusPill value={message.author_type} />
                      <strong>{message.author_reference}</strong>
                    </div>
                    <time>{formatDate(message.created_at)}</time>
                  </header>
                  <p>{message.body}</p>
                </article>
              ))}
            </div>
            {canResolve && !closed && <CaseMessageForm id={item.id} />}
          </section>

          {canResolve && (
            <section className="panel">
              <div className="panel__header">
                <div>
                  <p className="eyebrow">Workflow</p>
                  <h2>Case controls</h2>
                </div>
              </div>
              <div className="case-control-grid">
                {!closed && (
                  <CaseActionForm
                    id={item.id}
                    action="review"
                    label="Take for review"
                    priority={item.priority}
                  />
                )}
                {!closed && (
                  <CaseRequestForm
                    id={item.id}
                    action="request-buyer"
                    label="Request from buyer"
                    priority={item.priority}
                  />
                )}
                {!closed && (
                  <CaseRequestForm
                    id={item.id}
                    action="request-seller"
                    label="Request from seller"
                    priority={item.priority}
                  />
                )}
                {!closed && (
                  <CaseResolutionForm
                    id={item.id}
                    action="resolve"
                    label="Resolve case"
                  />
                )}
                {!closed && (
                  <CaseResolutionForm
                    id={item.id}
                    action="close"
                    label="Close case"
                  />
                )}
                {closed && (
                  <CaseActionForm
                    id={item.id}
                    action="reopen"
                    label="Reopen case"
                    priority={item.priority}
                  />
                )}
              </div>
            </section>
          )}
        </main>

        <aside>
          <section className="panel case-risk-panel">
            <div className="panel__header">
              <div>
                <p className="eyebrow">Decision support</p>
                <h2>Risk review</h2>
              </div>
              <StatusPill value={item.risk_level} />
            </div>
            <div className="case-risk-score">
              <strong>{item.risk_score}</strong>
              <span>
                / 100
                <br />
                deterministic score
              </span>
            </div>
            <p>
              {item.risk_summary ??
                "Run a scan to summarize available transaction and account indicators."}
            </p>
            {!!item.risk_signals?.length && (
              <ul>
                {item.risk_signals.map((signal) => (
                  <li key={signal.code}>
                    <ShieldAlert />
                    <span>
                      <strong>{signal.label}</strong>
                      <small>
                        {signal.subject} · +{signal.weight}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {item.risk_scanned_at && (
              <small className="case-risk-panel__meta">
                {item.risk_engine ?? "RULES_V1"} · scanned{" "}
                {formatDate(item.risk_scanned_at)}
              </small>
            )}
            <div className="notice">
              <Bot /> Risk summaries assist review only. Verify the underlying
              evidence before acting.
            </div>
            {canResolve && (
              <form action={marketplaceAdminAction}>
                <input type="hidden" name="resource" value="cases" />
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="action" value="scan-risk" />
                <button className="button button--secondary">
                  Refresh risk review
                </button>
              </form>
            )}
          </section>

          {item.resolution && (
            <section className="panel">
              <p className="eyebrow">Resolution</p>
              <p className="case-resolution-copy">{item.resolution}</p>
            </section>
          )}
          <CaseHistory
            title="Buyer case history"
            items={item.buyerHistory}
            currentId={item.id}
          />
          <CaseHistory
            title="Seller case history"
            items={item.sellerHistory}
            currentId={item.id}
          />
        </aside>
      </div>
    </>
  );
}

function HiddenCaseFields({ id, action }: { id: string; action: string }) {
  return (
    <>
      <input type="hidden" name="resource" value="cases" />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
    </>
  );
}

function PrioritySelect({ value }: { value: string }) {
  return (
    <label>
      Priority
      <select name="priority" defaultValue={value}>
        {["LOW", "NORMAL", "HIGH", "URGENT"].map((priority) => (
          <option key={priority}>{priority}</option>
        ))}
      </select>
    </label>
  );
}

function CaseMessageForm({ id }: { id: string }) {
  return (
    <form action={marketplaceAdminAction} className="case-compose">
      <HiddenCaseFields id={id} action="message" />
      <label>
        Reply to participants
        <textarea
          name="message"
          minLength={2}
          maxLength={4000}
          rows={4}
          placeholder="Write a clear update for the buyer and seller…"
          required
        />
      </label>
      <button className="button">Send reply</button>
    </form>
  );
}

function CaseActionForm({
  id,
  action,
  label,
  priority,
}: {
  id: string;
  action: string;
  label: string;
  priority: string;
}) {
  return (
    <form action={marketplaceAdminAction} className="case-control">
      <HiddenCaseFields id={id} action={action} />
      <h3>{label}</h3>
      <p>
        {action === "reopen"
          ? "Return this case to active review."
          : "Assign the case to yourself and move it into review."}
      </p>
      <PrioritySelect value={priority} />
      <ConfirmButton
        className="button button--small button--secondary"
        message={`${label}?`}
      >
        {label}
      </ConfirmButton>
    </form>
  );
}

function CaseRequestForm({
  id,
  action,
  label,
  priority,
}: {
  id: string;
  action: string;
  label: string;
  priority: string;
}) {
  return (
    <form action={marketplaceAdminAction} className="case-control">
      <HiddenCaseFields id={id} action={action} />
      <h3>{label}</h3>
      <PrioritySelect value={priority} />
      <label>
        Information needed
        <textarea
          name="message"
          minLength={2}
          maxLength={4000}
          rows={3}
          required
        />
      </label>
      <button className="button button--small button--secondary">
        Send request
      </button>
    </form>
  );
}

function CaseResolutionForm({
  id,
  action,
  label,
}: {
  id: string;
  action: string;
  label: string;
}) {
  return (
    <form
      action={marketplaceAdminAction}
      className="case-control case-control--resolution"
    >
      <HiddenCaseFields id={id} action={action} />
      <h3>{label}</h3>
      <label>
        Resolution
        <textarea
          name="resolution"
          minLength={action === "resolve" ? 3 : undefined}
          maxLength={4000}
          rows={3}
          required={action === "resolve"}
        />
      </label>
      <ConfirmButton
        className={`button button--small${action === "close" ? " button--danger" : ""}`}
        message={`${label}?`}
      >
        {label}
      </ConfirmButton>
    </form>
  );
}

function CaseHistory({
  title,
  items,
  currentId,
}: {
  title: string;
  items: CaseHistory[];
  currentId: string;
}) {
  return (
    <section className="panel case-history">
      <div className="panel__header">
        <h2>{title}</h2>
        <span>{items.length}</span>
      </div>
      {items.map((item) => (
        <Link
          className={item.id === currentId ? "is-current" : ""}
          href={`/marketplace/cases/${item.id}`}
          key={item.id}
        >
          <span>
            <strong>{item.case_number}</strong>
            <small>{item.subject}</small>
          </span>
          <StatusPill value={item.status} />
        </Link>
      ))}
    </section>
  );
}
