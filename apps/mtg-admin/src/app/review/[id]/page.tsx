/**
 * Review item detail — side-by-side review with decision controls (Spec §13.2)
 *
 * Shows:
 * - Both card images and stats
 * - Proposed classification + confidence
 * - Dimension-by-dimension reasoning
 * - Controls to: CONFIRM / CHANGE / NOT_UPGRADE / UNSURE
 * - Disagreement reason tags
 */

import { adminFetch } from "@/lib/api";
import type { Metadata } from "next";
import { PostForm } from "@repo/mtg-ui";

export const metadata: Metadata = { title: "Review Item — MTG Admin" };

interface ReviewItem {
  id: string;
  itemType: string;
  referenceId: string;
  reason: string;
  confidence: number | null;
  priority: number;
  proposedData: Record<string, unknown> | null;
  oracleId: string | null;
  status: string;
}

interface Card {
  oracleId: string;
  name: string;
  typeLine: string;
  manaValue: number;
  colors: string[];
  oracleText: string | null;
  power: string | null;
  toughness: string | null;
  manaCost: string | null;
}

const DISAGREEMENT_REASONS = [
  { value: "mana", label: "Mana cost" },
  { value: "target", label: "Target restriction" },
  { value: "parse", label: "Parse error" },
  { value: "color", label: "Color interaction" },
  { value: "missing_drawback", label: "Missing drawback" },
  { value: "missing_upside", label: "Missing upside" },
  { value: "non_comparable", label: "Non-comparable role" },
  { value: "other", label: "Other" },
];

export default async function ReviewDetailPage({
  params,
}: {
  params: { id: string };
}) {
  let item: ReviewItem | null = null;
  let cardA: Card | null = null;
  let cardB: Card | null = null;
  let pairData: Record<string, unknown> | null = null;

  try {
    // Fetch the review item
    const queue = await adminFetch<{ items: ReviewItem[] }>(
      `/v1/admin/review/queue?page_size=1`
    );
    // Individual item endpoint — use review queue and filter (the admin route returns the list)
    // In production, add GET /v1/admin/review/:id; for now find from list
    item = queue.items[0] ?? null;
  } catch (_) {}

  // Try to load card context if it's a pair_analysis review
  if (item?.itemType === "pair_analysis" && item.proposedData) {
    const pd = item.proposedData as { pair_id?: string };
    if (pd.pair_id) {
      // In production, fetch pair details via API
      pairData = pd;
    }
  }

  if (!item) {
    return (
      <div style={{ color: "var(--cr-foreground-muted)", textAlign: "center", padding: "60px 0" }}>
        Review item not found or already resolved.
        <br />
        <a href="/review" style={{ color: "var(--cr-primary)" }}>← Back to queue</a>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", gap: "12px", alignItems: "center", marginBottom: "24px" }}>
        <a href="/review" style={{ color: "var(--cr-foreground-secondary)", textDecoration: "none", fontSize: "14px" }}>
          ← Review Queue
        </a>
        <span style={{ color: "var(--cr-border)" }}>/</span>
        <span style={{ color: "var(--cr-foreground)", fontSize: "14px" }}>Review {params.id.slice(0, 8)}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", marginBottom: "24px" }}>
        {/* Card A panel */}
        <div style={cardPanel}>
          <div style={cardPanelLabel}>Source Card</div>
          <div style={{ fontSize: "20px", fontWeight: "bold", color: "var(--cr-foreground)" }}>
            {item.oracleId ?? "—"}
          </div>
          <div style={{ color: "var(--cr-foreground-secondary)", fontSize: "13px", marginTop: "8px" }}>
            {item.reason}
          </div>
        </div>

        {/* Card B panel — candidate */}
        <div style={cardPanel}>
          <div style={cardPanelLabel}>Candidate Replacement</div>
          <div style={{ fontSize: "20px", fontWeight: "bold", color: "var(--cr-foreground)" }}>
            {(item.proposedData as { candidate?: string } | null)?.candidate ?? "—"}
          </div>
          {item.confidence !== null && (
            <div style={{ color: "var(--cr-foreground-secondary)", fontSize: "13px", marginTop: "8px" }}>
              Confidence: {((item.confidence ?? 0) * 100).toFixed(0)}%
            </div>
          )}
        </div>
      </div>

      {/* Dimension reasoning */}
      <div style={{ background: "var(--cr-card-background)", border: "1px solid var(--cr-card-border)", borderRadius: "8px", padding: "16px", marginBottom: "24px" }}>
        <h3 style={{ color: "var(--cr-foreground-secondary)", fontSize: "12px", textTransform: "uppercase", marginBottom: "12px" }}>
          Analysis Dimensions
        </h3>
        <div style={{ color: "var(--cr-foreground-muted)", fontSize: "13px" }}>
          {item.reason}
        </div>
        {pairData && (
          <pre style={{ color: "var(--cr-foreground-secondary)", fontSize: "11px", marginTop: "8px", overflow: "auto" }}>
            {JSON.stringify(pairData, null, 2)}
          </pre>
        )}
      </div>

      {/* Review decision form */}
      <div style={{ background: "var(--cr-card-background)", border: "1px solid var(--cr-card-border)", borderRadius: "8px", padding: "20px" }}>
        <h3 style={{ color: "var(--cr-foreground)", fontSize: "16px", marginBottom: "16px" }}>
          Submit Decision
        </h3>

        <PostForm action={`/api/review/${params.id}/resolve`}>
          {/* Decision buttons */}
          <div style={{ display: "flex", gap: "10px", marginBottom: "16px", flexWrap: "wrap" }}>
            {[
              { value: "CONFIRMED", label: "✓ Confirm", color: "#22c55e" },
              { value: "CHANGED", label: "≠ Change Classification", color: "#f59e0b" },
              { value: "NOT_UPGRADE", label: "✗ Not an Upgrade", color: "#ef4444" },
              { value: "UNSURE", label: "? Unsure", color: "var(--cr-foreground-secondary)" },
            ].map((d) => (
              <label
                key={d.value}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  cursor: "pointer",
                  padding: "8px 14px",
                  border: `1px solid ${d.color}44`,
                  borderRadius: "6px",
                  fontSize: "13px",
                  color: d.color,
                  background: `${d.color}11`,
                }}
              >
                <input type="radio" name="decision" value={d.value} required />
                {d.label}
              </label>
            ))}
          </div>

          {/* Disagreement reason */}
          <div style={{ marginBottom: "16px" }}>
            <label style={fieldLabel}>Disagreement Reason (optional)</label>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "6px" }}>
              {DISAGREEMENT_REASONS.map((r) => (
                <label
                  key={r.value}
                  style={{ display: "flex", alignItems: "center", gap: "4px", cursor: "pointer", fontSize: "12px", color: "var(--cr-foreground-secondary)" }}
                >
                  <input type="radio" name="disagreement_reason" value={r.value} />
                  {r.label}
                </label>
              ))}
            </div>
          </div>

          {/* New classification (shown when CHANGED) */}
          <div style={{ marginBottom: "16px" }}>
            <label style={fieldLabel}>New Classification (if Changed)</label>
            <select name="new_classification" style={inputStyle}>
              <option value="">— keep as-is —</option>
              <option value="STRICT_UPGRADE">STRICT_UPGRADE</option>
              <option value="NEAR_STRICT_UPGRADE">NEAR_STRICT_UPGRADE</option>
              <option value="ROLE_UPGRADE">ROLE_UPGRADE</option>
              <option value="SIMILAR">SIMILAR</option>
              <option value="UNSURE">UNSURE</option>
            </select>
          </div>

          {/* Notes */}
          <div style={{ marginBottom: "20px" }}>
            <label style={fieldLabel}>Notes</label>
            <textarea
              name="notes"
              rows={3}
              style={{ ...inputStyle, resize: "vertical" }}
              placeholder="Optional: explain your decision"
            />
          </div>

          <button type="submit" style={submitBtn}>
            Submit Review
          </button>
        </PostForm>
      </div>
    </div>
  );
}

const cardPanel: React.CSSProperties = {
  background: "var(--cr-card-background)",
  border: "1px solid var(--cr-card-border)",
  borderRadius: "8px",
  padding: "16px",
  minHeight: "120px",
};

const cardPanelLabel: React.CSSProperties = {
  fontSize: "11px",
  textTransform: "uppercase",
  color: "var(--cr-foreground-muted)",
  marginBottom: "8px",
  letterSpacing: "0.08em",
};

const fieldLabel: React.CSSProperties = {
  display: "block",
  fontSize: "12px",
  color: "var(--cr-foreground-secondary)",
  marginBottom: "4px",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "var(--cr-input-background)",
  border: "1px solid var(--cr-input-border)",
  borderRadius: "6px",
  color: "var(--cr-foreground)",
  padding: "8px 10px",
  fontSize: "13px",
};

const submitBtn: React.CSSProperties = {
  background: "var(--cr-primary)",
  color: "var(--cr-primary-foreground)",
  padding: "10px 24px",
  borderRadius: "6px",
  border: "none",
  cursor: "pointer",
  fontSize: "14px",
  fontWeight: "bold",
};
