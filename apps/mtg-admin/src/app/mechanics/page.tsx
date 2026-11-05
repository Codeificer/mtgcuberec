/**
 * Mechanics — Unknown / New Mechanic Workflow (Spec §13.5, §24.4)
 *
 * Shows cards that received NEEDS_REVIEW during parsing because
 * their Oracle text contained unrecognised mechanics or text patterns.
 *
 * Reviewers can:
 * 1. Browse affected cards grouped by unrecognised text span
 * 2. Open an "Discover effects" job to propose new ontology entries
 * 3. View pending effect proposals and accept/reject them
 * 4. Accepting creates a new ontology version and queues reprocessing
 *    of only the affected cards/pairs
 */

import { adminFetch } from "@/lib/api";
import type { Metadata } from "next";
import { PostButton, PostForm } from "@repo/mtg-ui";

export const metadata: Metadata = { title: "Mechanics — MTG Admin" };

interface ReviewItem {
  id: string;
  reason: string;
  oracleId: string | null;
  confidence: number | null;
  proposedData: Record<string, unknown> | null;
  createdAt: string;
}

interface EffectProposal {
  id: string;
  name: string;
  description: string | null;
  textPatterns: string[];
  affectedCardCount: number;
  ontologyVersion: string;
  status: string; // PENDING | ACCEPTED | REJECTED
  createdAt: string;
}

interface PageProps {
  searchParams: {
    page?: string;
    status?: string;
    job_started?: string;
    error?: string;
  };
}

export default async function MechanicsPage({ searchParams }: PageProps) {
  const page = parseInt(searchParams.page ?? "1", 10);
  const statusFilter = searchParams.status ?? "NEEDS_REVIEW";

  let mechanicsItems: ReviewItem[] = [];
  let proposals: EffectProposal[] = [];
  let totalItems = 0;
  const PAGE_SIZE = 20;

  try {
    const data = await adminFetch<{ items: ReviewItem[]; total: number }>(
      `/v1/admin/review/queue?item_type=unknown_mechanic&status=${statusFilter}&page=${page}&page_size=${PAGE_SIZE}`
    );
    mechanicsItems = data.items ?? [];
    totalItems = data.total ?? 0;
  } catch (_) {}

  try {
    const data = await adminFetch<{ effects: EffectProposal[] }>(
      `/v1/admin/ontology/effects?status=PENDING`
    );
    proposals = data.effects ?? [];
  } catch (_) {}

  const totalPages = Math.ceil(totalItems / PAGE_SIZE);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
        <h1 style={{ color: "var(--cr-foreground)" }}>Mechanics Workflow</h1>
        <PostButton action="/api/mechanics/discover" style={btnPrimary}>
          Run Ontology Discovery
        </PostButton>
      </div>
      <p style={{ color: "var(--cr-foreground-secondary)", marginBottom: "24px", fontSize: "14px" }}>
        Cards whose Oracle text contains unknown or ambiguous mechanics. Accept or define
        mechanics to trigger targeted reprocessing of only the affected cards.
      </p>

      {searchParams.job_started === "1" && (
        <Banner color="#3b82f6" msg="Ontology discovery job queued. Results will appear below when complete." />
      )}
      {searchParams.error && (
        <Banner color="#ef4444" msg={`Error: ${searchParams.error}`} />
      )}

      {/* Pending effect proposals */}
      {proposals.length > 0 && (
        <section style={{ marginBottom: "32px" }}>
          <h2 style={sectionHeading}>Pending Effect Proposals ({proposals.length})</h2>
          <p style={{ color: "var(--cr-foreground-secondary)", fontSize: "13px", marginBottom: "12px" }}>
            These effect concepts were discovered but not yet accepted into the ontology.
            Accepting will create a new ontology version and queue affected card reparsing.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {proposals.map((p) => (
              <ProposalCard key={p.id} proposal={p} />
            ))}
          </div>
        </section>
      )}

      {/* Affected cards list */}
      <section>
        <div style={{ display: "flex", gap: "12px", alignItems: "center", marginBottom: "12px" }}>
          <h2 style={{ ...sectionHeading, margin: 0 }}>
            Cards Needing Mechanic Review ({totalItems})
          </h2>
          <StatusFilterLinks current={statusFilter} />
        </div>

        {mechanicsItems.length === 0 ? (
          <div style={{ color: "var(--cr-foreground-muted)", fontSize: "13px", padding: "24px 0" }}>
            No items in this status.
          </div>
        ) : (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {mechanicsItems.map((item) => (
                <MechanicItem key={item.id} item={item} />
              ))}
            </div>

            {totalPages > 1 && (
              <Pagination page={page} totalPages={totalPages} statusFilter={statusFilter} />
            )}
          </>
        )}
      </section>
    </div>
  );
}

/* ─── Sub-components ──────────────────────────────────────────────────────── */

function ProposalCard({ proposal }: { proposal: EffectProposal }) {
  return (
    <div
      style={{
        background: "var(--cr-card-background)",
        border: "1px solid #f59e0b44",
        borderRadius: "8px",
        padding: "16px",
        display: "grid",
        gridTemplateColumns: "1fr auto",
        gap: "16px",
        alignItems: "start",
      }}
    >
      <div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "6px" }}>
          <span style={{ fontWeight: "bold", color: "var(--cr-foreground)" }}>{proposal.name}</span>
          <span
            style={{
              background: "#f59e0b22",
              color: "#f59e0b",
              padding: "1px 7px",
              borderRadius: "10px",
              fontSize: "10px",
              fontWeight: "bold",
            }}
          >
            PENDING
          </span>
          <span style={{ color: "var(--cr-foreground-muted)", fontSize: "11px" }}>
            {proposal.affectedCardCount} affected cards
          </span>
        </div>
        {proposal.description && (
          <p style={{ color: "var(--cr-foreground-secondary)", fontSize: "13px", margin: "0 0 8px" }}>
            {proposal.description}
          </p>
        )}
        {proposal.textPatterns.length > 0 && (
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {proposal.textPatterns.map((p) => (
              <code
                key={p}
                style={{
                  background: "var(--cr-background)",
                  border: "1px solid var(--cr-card-border)",
                  borderRadius: "4px",
                  padding: "1px 6px",
                  fontSize: "11px",
                  color: "var(--cr-primary)",
                }}
              >
                {p}
              </code>
            ))}
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: "8px" }}>
        <PostButton
          action={`/api/mechanics/effects/${proposal.id}/accept`}
          style={{ ...btnSmall, background: "#22c55e22", color: "#22c55e", border: "1px solid #22c55e44" }}
        >
          Accept
        </PostButton>
        <PostButton
          action={`/api/mechanics/effects/${proposal.id}/reject`}
          style={{ ...btnSmall, background: "#ef444422", color: "#ef4444", border: "1px solid #ef444444" }}
        >
          Reject
        </PostButton>
      </div>
    </div>
  );
}

function MechanicItem({ item }: { item: ReviewItem }) {
  const mechanic = (item.proposedData as { unrecognised_text?: string; mechanic?: string } | null);
  return (
    <div
      style={{
        background: "var(--cr-card-background)",
        border: "1px solid var(--cr-card-border)",
        borderRadius: "8px",
        padding: "12px 16px",
        display: "grid",
        gridTemplateColumns: "1fr auto",
        gap: "12px",
        alignItems: "center",
      }}
    >
      <div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "4px" }}>
          <span style={{ color: "var(--cr-foreground)", fontWeight: "bold", fontSize: "13px" }}>
            {item.oracleId ?? "—"}
          </span>
          {item.confidence !== null && (
            <span style={{ color: "var(--cr-foreground-muted)", fontSize: "11px" }}>
              conf: {((item.confidence ?? 0) * 100).toFixed(0)}%
            </span>
          )}
        </div>
        <div style={{ color: "var(--cr-foreground-secondary)", fontSize: "12px" }}>
          {item.reason}
        </div>
        {mechanic?.unrecognised_text && (
          <code
            style={{
              display: "inline-block",
              marginTop: "4px",
              background: "var(--cr-background)",
              border: "1px solid var(--cr-card-border)",
              borderRadius: "4px",
              padding: "1px 6px",
              fontSize: "11px",
              color: "#f59e0b",
            }}
          >
            {mechanic.unrecognised_text}
          </code>
        )}
      </div>
      <a
        href={`/review/${item.id}`}
        style={{
          color: "var(--cr-primary)",
          fontSize: "12px",
          textDecoration: "none",
          border: "1px solid var(--cr-primary-subtle)",
          padding: "5px 10px",
          borderRadius: "5px",
          whiteSpace: "nowrap",
        }}
      >
        Review →
      </a>
    </div>
  );
}

function StatusFilterLinks({ current }: { current: string }) {
  const statuses = [
    { value: "NEEDS_REVIEW", label: "Pending" },
    { value: "RESOLVED", label: "Resolved" },
  ];
  return (
    <div style={{ display: "flex", gap: "8px" }}>
      {statuses.map((s) => (
        <a
          key={s.value}
          href={`/mechanics?status=${s.value}`}
          style={{
            fontSize: "11px",
            padding: "3px 10px",
            borderRadius: "10px",
            textDecoration: "none",
            background: current === s.value ? "var(--cr-primary)" : "var(--cr-card-background)",
            color: current === s.value ? "var(--cr-primary-foreground)" : "var(--cr-foreground-secondary)",
            border: "1px solid",
            borderColor: current === s.value ? "var(--cr-primary)" : "var(--cr-card-border)",
          }}
        >
          {s.label}
        </a>
      ))}
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  statusFilter,
}: {
  page: number;
  totalPages: number;
  statusFilter: string;
}) {
  return (
    <div style={{ display: "flex", gap: "8px", marginTop: "16px", alignItems: "center" }}>
      {page > 1 && (
        <a href={`/mechanics?page=${page - 1}&status=${statusFilter}`} style={pageLink}>
          ← Prev
        </a>
      )}
      <span style={{ color: "var(--cr-foreground-muted)", fontSize: "13px" }}>
        Page {page} of {totalPages}
      </span>
      {page < totalPages && (
        <a href={`/mechanics?page=${page + 1}&status=${statusFilter}`} style={pageLink}>
          Next →
        </a>
      )}
    </div>
  );
}

function Banner({ color, msg }: { color: string; msg: string }) {
  return (
    <div
      style={{
        background: `${color}18`,
        border: `1px solid ${color}44`,
        color,
        borderRadius: "6px",
        padding: "10px 14px",
        fontSize: "13px",
        marginBottom: "16px",
      }}
    >
      {msg}
    </div>
  );
}

/* ─── styles ──────────────────────────────────────────────────────────────── */

const btnPrimary: React.CSSProperties = {
  background: "var(--cr-primary)",
  color: "var(--cr-primary-foreground)",
  padding: "9px 18px",
  borderRadius: "6px",
  border: "none",
  cursor: "pointer",
  fontSize: "13px",
  fontWeight: "bold",
};

const btnSmall: React.CSSProperties = {
  padding: "5px 12px",
  borderRadius: "5px",
  cursor: "pointer",
  fontSize: "12px",
  fontWeight: "bold",
  background: "transparent",
};

const sectionHeading: React.CSSProperties = {
  color: "var(--cr-foreground-secondary)",
  fontSize: "14px",
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  marginBottom: "8px",
};

const pageLink: React.CSSProperties = {
  color: "var(--cr-primary)",
  textDecoration: "none",
  fontSize: "13px",
  padding: "4px 10px",
  border: "1px solid var(--cr-primary-subtle)",
  borderRadius: "5px",
};
