/**
 * Review Queue — shows open pair analysis and card parse review items.
 * Section 13.2: Review Queue UI
 */

import { adminFetch } from "@/lib/api";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Review Queue — MTG Admin" };

interface ReviewItem {
  id: string;
  itemType: string;
  referenceId: string;
  reason: string;
  confidence: number | null;
  priority: number;
  createdAt: string;
}

interface ReviewQueue {
  items: ReviewItem[];
  total: number;
  has_next: boolean;
}

export default async function ReviewQueuePage({
  searchParams,
}: {
  searchParams: { type?: string; page?: string };
}) {
  const page = parseInt(searchParams.page ?? "1", 10);
  const type = searchParams.type ?? "";
  const qsType = type ? `&type=${type}` : "";

  let queue: ReviewQueue = { items: [], total: 0, has_next: false };
  try {
    queue = await adminFetch<ReviewQueue>(
      `/v1/admin/review/queue?page=${page}&page_size=20${qsType}`
    );
  } catch (e) {
    console.error("Review queue fetch failed", e);
  }

  return (
    <div>
      <h1 style={{ color: "var(--cr-foreground)", marginBottom: "8px" }}>Review Queue</h1>
      <p style={{ color: "var(--cr-foreground-secondary)", marginBottom: "24px" }}>
        {queue.total} open items — human review required
      </p>

      {/* Filter tabs */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "20px" }}>
        {["", "pair_analysis", "card_parse", "unknown_mechanic"].map((t) => (
          <a
            key={t}
            href={`/review?type=${t}`}
            style={{
              padding: "6px 14px",
              borderRadius: "20px",
              background: type === t ? "var(--cr-primary)" : "var(--cr-surface-elevated)",
              color: type === t ? "var(--cr-primary-foreground)" : "var(--cr-foreground)",
              textDecoration: "none",
              fontSize: "13px",
            }}
          >
            {t === "" ? "All" : t.replace("_", " ")}
          </a>
        ))}
      </div>

      {queue.items.length === 0 ? (
        <div style={{ color: "var(--cr-foreground-muted)", textAlign: "center", padding: "60px 0" }}>
          No open review items
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {queue.items.map((item) => (
            <ReviewItemCard key={item.id} item={item} />
          ))}
        </div>
      )}

      {/* Pagination */}
      <div style={{ display: "flex", gap: "8px", marginTop: "24px" }}>
        {page > 1 && (
          <a href={`/review?type=${type}&page=${page - 1}`} style={pageBtn}>
            ← Previous
          </a>
        )}
        {queue.has_next && (
          <a href={`/review?type=${type}&page=${page + 1}`} style={pageBtn}>
            Next →
          </a>
        )}
      </div>
    </div>
  );
}

function ReviewItemCard({ item }: { item: ReviewItem }) {
  const typeColor: Record<string, string> = {
    pair_analysis: "#f59e0b",
    card_parse: "#06b6d4",
    unknown_mechanic: "#ef4444",
  };

  return (
    <div
      style={{
        background: "var(--cr-card-background)",
        border: "1px solid var(--cr-card-border)",
        borderRadius: "8px",
        padding: "16px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
      }}
    >
      <div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "6px" }}>
          <span
            style={{
              background: `${typeColor[item.itemType] ?? "var(--cr-primary)"}22`,
              color: typeColor[item.itemType] ?? "var(--cr-primary)",
              padding: "2px 8px",
              borderRadius: "12px",
              fontSize: "11px",
              fontWeight: "bold",
              textTransform: "uppercase",
            }}
          >
            {item.itemType.replace("_", " ")}
          </span>
          {item.confidence !== null && (
            <span style={{ fontSize: "12px", color: "var(--cr-foreground-secondary)" }}>
              conf: {(item.confidence * 100).toFixed(0)}%
            </span>
          )}
          <span style={{ fontSize: "12px", color: "var(--cr-foreground-muted)" }}>
            priority: {item.priority}
          </span>
        </div>
        <div style={{ fontSize: "14px", color: "var(--cr-foreground)", marginBottom: "4px" }}>
          {item.reason}
        </div>
        <div style={{ fontSize: "12px", color: "var(--cr-foreground-muted)" }}>
          ID: {item.referenceId} · {new Date(item.createdAt).toLocaleDateString()}
        </div>
      </div>
      <a
        href={`/review/${item.id}`}
        style={{
          background: "var(--cr-primary)",
          color: "var(--cr-primary-foreground)",
          padding: "6px 14px",
          borderRadius: "6px",
          textDecoration: "none",
          fontSize: "13px",
          whiteSpace: "nowrap",
        }}
      >
        Review →
      </a>
    </div>
  );
}

const pageBtn: React.CSSProperties = {
  background: "var(--cr-surface-elevated)",
  color: "var(--cr-foreground)",
  padding: "8px 16px",
  borderRadius: "6px",
  textDecoration: "none",
  fontSize: "14px",
};
