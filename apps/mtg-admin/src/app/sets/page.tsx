/**
 * Sets management — Section 13.1
 */

import type { Metadata } from "next";
import { PostButton, PostForm } from "@repo/mtg-ui";
import { adminFetch } from "@/lib/api";

export const metadata: Metadata = { title: "Sets — MTG Admin" };

interface Job {
  id: string;
  type: string;
  status: string;
  progress: number | null;
  submitted_at: string;
  started_at: string | null;
  completed_at: string | null;
  error: string | null;
  sync_stats: {
    new_cards: number;
    updated_cards: number;
    unchanged_cards: number;
    total_cards: number;
  } | null;
}

interface PageProps {
  searchParams: { job_id?: string; error?: string };
}

export default async function SetsPage({ searchParams }: PageProps) {
  let job: Job | null = null;

  if (searchParams.job_id) {
    try {
      job = await adminFetch<Job>(`/v1/jobs/${searchParams.job_id}`);
    } catch (_) {}
  }

  const isRunning = job && (job.status === "PENDING" || job.status === "RUNNING");

  return (
    <div>
      <h1 style={{ color: "var(--cr-foreground)", marginBottom: "8px" }}>Set Management</h1>
      <p style={{ color: "var(--cr-foreground-secondary)", marginBottom: "24px" }}>
        Trigger Scryfall syncs, monitor ingestion jobs, and reprocess sets.
      </p>

      {/* Error banner */}
      {searchParams.error && (
        <div style={{ ...banner, borderColor: "#ef444444", color: "#ef4444", background: "#ef444410" }}>
          Error: {searchParams.error.replace(/_/g, " ")}
        </div>
      )}

      {/* Job status panel */}
      {job && (
        <section style={{ ...sectionStyle, borderColor: statusBorderColor(job.status) }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: "12px", textTransform: "uppercase", color: "var(--cr-foreground-muted)", marginBottom: "4px" }}>
                Job — {job.type.replace(/_/g, " ")}
              </div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <StatusBadge status={job.status} />
                <span style={{ fontFamily: "monospace", fontSize: "11px", color: "var(--cr-foreground-muted)" }}>
                  {job.id}
                </span>
              </div>
            </div>
            {/* Auto-refresh while running */}
            {isRunning && <AutoRefresh intervalMs={3000} />}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", marginTop: "12px" }}>
            <Stat label="Submitted" value={formatTime(job.submitted_at)} />
            <Stat label="Started" value={job.started_at ? formatTime(job.started_at) : "—"} />
            <Stat label="Completed" value={job.completed_at ? formatTime(job.completed_at) : "—"} />
          </div>

          {job.progress != null && (
            <div style={{ marginTop: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--cr-foreground-muted)", marginBottom: "4px" }}>
                <span>Progress</span>
                <span>{job.progress}%</span>
              </div>
              <div style={{ background: "var(--cr-background)", borderRadius: "4px", height: "6px", overflow: "hidden" }}>
                <div style={{ background: "var(--cr-primary)", height: "100%", width: `${job.progress}%`, transition: "width 0.3s" }} />
              </div>
            </div>
          )}

          {job.error && (
            <div style={{ marginTop: "10px", background: "#ef444410", border: "1px solid #ef444444", borderRadius: "6px", padding: "10px", fontSize: "12px", color: "#ef4444" }}>
              {job.error}
            </div>
          )}

          {job.sync_stats && job.sync_stats.total_cards > 0 && (
            <div style={{ display: "flex", gap: "16px", marginTop: "12px" }}>
              <RecordStat
                label="New"
                value={job.sync_stats.new_cards}
                color="#22c55e"
                total={job.sync_stats.total_cards}
              />
              <RecordStat
                label="Updated"
                value={job.sync_stats.updated_cards}
                color="#3b82f6"
                total={job.sync_stats.total_cards}
              />
              <RecordStat
                label="Unchanged"
                value={job.sync_stats.unchanged_cards}
                color="var(--cr-foreground-muted)"
                total={job.sync_stats.total_cards}
              />
              <div style={{ marginLeft: "auto", textAlign: "right" }}>
                <div style={{ fontSize: "20px", fontWeight: "bold", color: "var(--cr-foreground)" }}>
                  {job.sync_stats.total_cards.toLocaleString()}
                </div>
                <div style={{ fontSize: "11px", color: "var(--cr-foreground-muted)" }}>total cards</div>
              </div>
            </div>
          )}

          {job.status === "COMPLETED" && (
            <div style={{ marginTop: "10px", color: "#22c55e", fontSize: "13px" }}>
              ✓ Sync complete.{job.sync_stats?.new_cards
                ? ` ${job.sync_stats.new_cards.toLocaleString()} new cards queued for parsing.`
                : " Cards are up to date."}
            </div>
          )}
        </section>
      )}

      {/* Scryfall Sync */}
      <section style={sectionStyle}>
        <h2 style={{ color: "var(--cr-foreground)", fontSize: "16px", marginBottom: "12px" }}>
          Scryfall Sync
        </h2>
        <p style={{ color: "var(--cr-foreground-secondary)", fontSize: "14px", marginBottom: "16px" }}>
          Fetch the latest Oracle card bulk data from Scryfall. Only changed cards are
          reprocessed. New cards are queued for parsing automatically.
        </p>
        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          <PostButton action="/api/sets/sync" style={btnPrimary}>
            Sync from Scryfall
          </PostButton>
          <span style={{ color: "var(--cr-foreground-muted)", fontSize: "13px" }}>
            Returns a job ID — progress shown above
          </span>
        </div>
      </section>

      {/* Ingest specific set */}
      <section style={sectionStyle}>
        <h2 style={{ color: "var(--cr-foreground)", fontSize: "16px", marginBottom: "12px" }}>
          Ingest Specific Set
        </h2>
        <p style={{ color: "var(--cr-foreground-secondary)", fontSize: "14px", marginBottom: "16px" }}>
          Trigger ingestion for a specific set code (e.g. <code style={{ color: "var(--cr-primary)" }}>MH3</code>, <code style={{ color: "var(--cr-primary)" }}>OTJ</code>).
        </p>
        <PostForm action="/api/sets/ingest" style={{ display: "flex", gap: "12px" }}>
          <input name="setCode" placeholder="Set code (e.g. MH3)" style={inputStyle} />
          <button type="submit" style={btnSecondary}>Ingest Set</button>
        </PostForm>
      </section>
    </div>
  );
}

/* ── helpers ──────────────────────────────────────────────────────────────── */

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    PENDING: "var(--cr-foreground-secondary)",
    RUNNING: "#3b82f6",
    COMPLETED: "#22c55e",
    FAILED: "#ef4444",
  };
  const c = colors[status] ?? "var(--cr-foreground-muted)";
  return (
    <span style={{ background: `${c}22`, color: c, padding: "2px 8px", borderRadius: "10px", fontSize: "11px", fontWeight: "bold" }}>
      {status}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: "11px", color: "var(--cr-foreground-muted)", marginBottom: "2px" }}>{label}</div>
      <div style={{ fontSize: "13px", color: "var(--cr-foreground-secondary)" }}>{value}</div>
    </div>
  );
}

function RecordStat({
  label,
  value,
  color,
  total,
}: {
  label: string;
  value: number;
  color: string;
  total: number;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: "80px" }}>
      <div style={{ fontSize: "22px", fontWeight: "bold", color }}>{value.toLocaleString()}</div>
      <div style={{ fontSize: "11px", color: "var(--cr-foreground-muted)" }}>{label}</div>
      <div style={{ background: "var(--cr-background)", borderRadius: "3px", height: "4px", overflow: "hidden", width: "80px" }}>
        <div style={{ background: color, height: "100%", width: `${pct}%` }} />
      </div>
      <div style={{ fontSize: "10px", color: "var(--cr-border-strong)" }}>{pct}%</div>
    </div>
  );
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function statusBorderColor(status: string) {
  const m: Record<string, string> = { RUNNING: "#3b82f644", COMPLETED: "#22c55e44", FAILED: "#ef444444" };
  return m[status] ?? "var(--cr-card-border)";
}

/**
 * Auto-refreshes the page every `intervalMs` while mounted.
 * Server component can't do this directly — we embed a tiny inline script.
 */
function AutoRefresh({ intervalMs }: { intervalMs: number }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-before-interactive-script-in-document */}
      <script
        dangerouslySetInnerHTML={{
          __html: `setTimeout(function(){ window.location.reload(); }, ${intervalMs});`,
        }}
      />
      <span style={{ fontSize: "11px", color: "#3b82f6", animation: "pulse 1.5s infinite" }}>
        ↻ refreshing…
      </span>
    </>
  );
}

/* ── styles ───────────────────────────────────────────────────────────────── */

const sectionStyle: React.CSSProperties = {
  background: "var(--cr-card-background)",
  border: "1px solid var(--cr-card-border)",
  borderRadius: "8px",
  padding: "20px",
  marginBottom: "16px",
};

const banner: React.CSSProperties = {
  border: "1px solid",
  borderRadius: "6px",
  padding: "10px 14px",
  fontSize: "13px",
  marginBottom: "16px",
};

const btnPrimary: React.CSSProperties = {
  background: "var(--cr-primary)",
  color: "var(--cr-primary-foreground)",
  padding: "8px 20px",
  borderRadius: "6px",
  border: "none",
  cursor: "pointer",
  fontSize: "14px",
};

const btnSecondary: React.CSSProperties = {
  background: "var(--cr-surface-elevated)",
  color: "var(--cr-foreground)",
  padding: "8px 20px",
  borderRadius: "6px",
  border: "none",
  cursor: "pointer",
  fontSize: "14px",
};

const inputStyle: React.CSSProperties = {
  background: "var(--cr-input-background)",
  border: "1px solid var(--cr-input-border)",
  borderRadius: "6px",
  color: "var(--cr-foreground)",
  padding: "8px 12px",
  fontSize: "14px",
  width: "200px",
};
