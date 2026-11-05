/**
 * Scoring Configuration — Section 13.4
 * Admins can adjust vector weights, color-change penalties, confidence thresholds, and presets.
 */

import { adminFetch } from "@/lib/api";
import type { Metadata } from "next";
import { PostForm } from "@repo/mtg-ui";

export const metadata: Metadata = { title: "Scoring Config — MTG Admin" };

interface ScoringVersion {
  id: string;
  version: string;
  name: string;
  isActive: boolean;
  publishedAt: string | null;
  createdAt: string;
  colorChangePenalty: number;
  confidenceThreshold: number;
  recommendationThreshold: number;
  notes: string | null;
}

export default async function ScoringConfigPage() {
  let versions: ScoringVersion[] = [];
  try {
    versions = await adminFetch<ScoringVersion[]>("/v1/admin/scoring/versions");
  } catch (e) {
    console.error("Scoring versions fetch failed", e);
  }

  const active = versions.find((v) => v.isActive);

  return (
    <div>
      <h1 style={{ color: "var(--cr-foreground)", marginBottom: "8px" }}>Scoring Configuration</h1>
      <p style={{ color: "var(--cr-foreground-secondary)", marginBottom: "24px" }}>
        Manage scoring vector weights, color-change penalties, and thresholds.
        Changes take effect after activating a version.
      </p>

      {active && (
        <div
          style={{
            background: "#14532d22",
            border: "1px solid #22c55e44",
            borderRadius: "8px",
            padding: "16px",
            marginBottom: "24px",
          }}
        >
          <div style={{ fontSize: "12px", color: "#22c55e", marginBottom: "4px", textTransform: "uppercase" }}>
            Active Version
          </div>
          <div style={{ fontSize: "18px", fontWeight: "bold", color: "var(--cr-foreground)" }}>
            v{active.version} — {active.name}
          </div>
          <div style={{ fontSize: "13px", color: "var(--cr-foreground-secondary)", marginTop: "4px" }}>
            Color change penalty: {(active.colorChangePenalty * 100).toFixed(0)}% ·
            Confidence threshold: {(active.confidenceThreshold * 100).toFixed(0)}% ·
            Recommendation threshold: {active.recommendationThreshold}/100
          </div>
        </div>
      )}

      <h2 style={{ color: "var(--cr-foreground-secondary)", fontSize: "14px", textTransform: "uppercase", marginBottom: "12px" }}>
        All Versions
      </h2>

      {versions.length === 0 ? (
        <div style={{ color: "var(--cr-foreground-muted)" }}>No scoring versions configured.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {versions.map((v) => (
            <div
              key={v.id}
              style={{
                background: "var(--cr-card-background)",
                border: v.isActive ? "1px solid #22c55e66" : "1px solid var(--cr-card-border)",
                borderRadius: "8px",
                padding: "16px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <span style={{ fontWeight: "bold", color: "var(--cr-foreground)" }}>v{v.version}</span>
                  <span style={{ color: "var(--cr-foreground-secondary)", fontSize: "14px" }}>{v.name}</span>
                  {v.isActive && (
                    <span
                      style={{
                        background: "#22c55e22",
                        color: "#22c55e",
                        padding: "2px 8px",
                        borderRadius: "12px",
                        fontSize: "11px",
                      }}
                    >
                      ACTIVE
                    </span>
                  )}
                </div>
                <div style={{ fontSize: "12px", color: "var(--cr-foreground-muted)", marginTop: "4px" }}>
                  Created: {new Date(v.createdAt).toLocaleDateString()}
                  {v.publishedAt && ` · Published: ${new Date(v.publishedAt).toLocaleDateString()}`}
                </div>
                {v.notes && <div style={{ fontSize: "13px", color: "var(--cr-foreground-secondary)", marginTop: "4px" }}>{v.notes}</div>}
              </div>
              {!v.isActive && (
                <PostForm action="/api/scoring/activate">
                  <input type="hidden" name="versionId" value={v.id} />
                  <button
                    type="submit"
                    style={{
                      background: "var(--cr-primary)",
                      color: "var(--cr-primary-foreground)",
                      padding: "6px 14px",
                      borderRadius: "6px",
                      border: "none",
                      cursor: "pointer",
                      fontSize: "13px",
                    }}
                  >
                    Activate
                  </button>
                </PostForm>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
