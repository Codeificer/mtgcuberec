"use client";

import { useEffect, useState, useCallback } from "react";

interface JobCounts {
  pending: number;
  running: number;
  completed: number;
  failed: number;
}

interface PipelineStats {
  parse_card: JobCounts;
  embed_card: JobCounts;
  analyze_pair: JobCounts;
  recalculate_rankings: JobCounts;
}

interface DashboardData {
  total_cards: number;
  review_queue_open: number;
  scoring_version: string | null;
  pipeline: PipelineStats;
}

interface RecentJob {
  job_id: string;
  type: string;
  status: string;
  progress: number | null;
  started_at: string | null;
  completed_at: string | null;
  error: string | null;
}

const STAGES: Array<{ label: string; key: keyof PipelineStats; color: string }> = [
  { label: "Parse",        key: "parse_card",           color: "#f59e0b" },
  { label: "Embed",        key: "embed_card",            color: "#3b82f6" },
  { label: "Pair Analysis",key: "analyze_pair",          color: "#7c3aed" },
  { label: "Rankings",     key: "recalculate_rankings",  color: "#22c55e" },
];

async function fetchDashboard(): Promise<DashboardData> {
  const res = await fetch(`/api/pipeline/dashboard`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Dashboard fetch failed: ${res.status}`);
  return res.json();
}

async function fetchRecentJobs(): Promise<RecentJob[]> {
  // Use the jobs endpoint via the admin API route we already have
  const res = await fetch(`/api/pipeline/recent-jobs`, { cache: "no-store" });
  if (!res.ok) return [];
  const data = await res.json();
  return data.jobs ?? [];
}

export default function PipelineDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [recentJobs, setRecentJobs] = useState<RecentJob[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshInterval, setRefreshInterval] = useState(5);

  const refresh = useCallback(async () => {
    try {
      const [dash, jobs] = await Promise.allSettled([fetchDashboard(), fetchRecentJobs()]);
      if (dash.status === "fulfilled") {
        setData(dash.value);
        setError(null);
      } else {
        setError(String(dash.reason));
      }
      if (jobs.status === "fulfilled") setRecentJobs(jobs.value);
      setLastUpdated(new Date());
    } catch (e) {
      setError(String(e));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const id = setInterval(refresh, refreshInterval * 1000);
    return () => clearInterval(id);
  }, [refresh, refreshInterval]);

  const totalActive = data
    ? Object.values(data.pipeline).reduce((s, c) => s + c.pending + c.running, 0)
    : 0;

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
        <div>
          <h1 style={{ color: "var(--cr-foreground)", margin: 0 }}>MTG Analysis Dashboard</h1>
          <p style={{ color: "var(--cr-foreground-muted)", fontSize: "13px", margin: "4px 0 0" }}>
            {lastUpdated
              ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
              : "Loading…"}
          </p>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <label style={{ color: "var(--cr-foreground-muted)", fontSize: "12px" }}>Refresh every</label>
          {[3, 5, 10, 30].map((s) => (
            <button
              key={s}
              onClick={() => setRefreshInterval(s)}
              style={{
                background: refreshInterval === s ? "var(--cr-primary)" : "var(--cr-card-background)",
                color: refreshInterval === s ? "var(--cr-primary-foreground)" : "var(--cr-foreground-muted)",
                border: "1px solid var(--cr-card-border)",
                borderRadius: "5px",
                padding: "3px 8px",
                fontSize: "12px",
                cursor: "pointer",
              }}
            >
              {s}s
            </button>
          ))}
          <button
            onClick={refresh}
            style={{ background: "var(--cr-card-background)", color: "var(--cr-foreground-secondary)", border: "1px solid var(--cr-card-border)", borderRadius: "5px", padding: "3px 10px", fontSize: "12px", cursor: "pointer" }}
          >
            ↻ Now
          </button>
        </div>
      </div>

      {error && (
        <div style={{ background: "#ef444410", border: "1px solid #ef444444", color: "#ef4444", borderRadius: "6px", padding: "10px 14px", fontSize: "13px", marginBottom: "16px" }}>
          API unreachable: {error}
        </div>
      )}

      {/* Stat cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "24px" }}>
        <StatCard label="Total Cards" value={data?.total_cards?.toLocaleString() ?? "—"} color="#06b6d4" href="/cards" />
        <StatCard label="Review Queue" value={data?.review_queue_open ?? "—"} color="#ef4444" href="/review" />
        <StatCard label="Jobs Active" value={totalActive > 0 ? totalActive.toLocaleString() : data ? "0" : "—"} color="#22c55e" href="/sets" />
        <StatCard label="Scoring" value={data?.scoring_version ? `v${data.scoring_version}` : "—"} color="#8b5cf6" href="/scoring" />
      </div>

      {/* Pipeline bars */}
      <section style={{ marginBottom: "24px" }}>
        <SectionLabel>Analysis Pipeline</SectionLabel>
        {!data ? (
          <div style={{ color: "var(--cr-foreground-muted)", fontSize: "13px", padding: "16px 0" }}>Loading pipeline…</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {STAGES.map(({ label, key, color }) => {
              const c = data.pipeline[key];
              const total = c.pending + c.running + c.completed + c.failed;
              const pct = total > 0 ? (c.completed / total) * 100 : 0;
              const active = c.pending + c.running;
              return (
                <div key={key} style={{ background: "var(--cr-card-background)", border: "1px solid var(--cr-card-border)", borderRadius: "8px", padding: "12px 16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <span style={{ fontWeight: "bold", color: "var(--cr-foreground)", fontSize: "14px" }}>{label}</span>
                      {c.running > 0 && <Pill color="#3b82f6">{c.running} running</Pill>}
                      {c.pending > 0 && <Pill color="var(--cr-foreground-secondary)">{c.pending.toLocaleString()} queued</Pill>}
                      {c.failed > 0 && <Pill color="#ef4444">{c.failed} failed</Pill>}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--cr-foreground-muted)" }}>
                      <span style={{ color, fontWeight: "bold" }}>{c.completed.toLocaleString()}</span>
                      {" / "}
                      <span>{total.toLocaleString()}</span>
                      <span style={{ marginLeft: "8px", color: "var(--cr-border)" }}>({pct.toFixed(1)}%)</span>
                    </div>
                  </div>
                  <div style={{ background: "var(--cr-background)", borderRadius: "4px", height: "6px", overflow: "hidden" }}>
                    <div style={{ background: color, height: "100%", width: `${pct}%`, transition: "width 0.6s ease" }} />
                  </div>
                  {active > 0 && (
                    <div style={{ marginTop: "4px", height: "2px", background: "var(--cr-background)", borderRadius: "2px", overflow: "hidden" }}>
                      <div style={{
                        background: color,
                        height: "100%",
                        width: "30%",
                        opacity: 0.4,
                        animation: "slide 1.5s linear infinite",
                      }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent jobs feed */}
      <section style={{ marginBottom: "24px" }}>
        <SectionLabel>Recent Jobs</SectionLabel>
        {recentJobs.length === 0 ? (
          <div style={{ color: "var(--cr-foreground-muted)", fontSize: "13px" }}>No recent jobs.</div>
        ) : (
          <div style={{ background: "var(--cr-card-background)", border: "1px solid var(--cr-card-border)", borderRadius: "8px", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
              <thead>
                <tr style={{ background: "var(--cr-background)", borderBottom: "1px solid var(--cr-card-border)" }}>
                  {["Type", "Status", "Progress", "Started", "Duration"].map(h => (
                    <th key={h} style={{ padding: "8px 12px", textAlign: "left", color: "var(--cr-foreground-muted)", fontWeight: "bold" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentJobs.map((job, i) => {
                  const started = job.started_at ? new Date(job.started_at) : null;
                  const ended = job.completed_at ? new Date(job.completed_at) : null;
                  const durationMs = started && ended ? ended.getTime() - started.getTime() : null;
                  const statusColor: Record<string, string> = {
                    COMPLETED: "#22c55e", RUNNING: "#3b82f6", PENDING: "var(--cr-foreground-secondary)", FAILED: "#ef4444",
                  };
                  return (
                    <tr key={job.job_id} style={{ borderBottom: i < recentJobs.length - 1 ? "1px solid var(--cr-card-border)" : "none", background: i % 2 === 0 ? "var(--cr-card-background)" : "var(--cr-surface)" }}>
                      <td style={{ padding: "7px 12px", color: "var(--cr-foreground-secondary)", fontFamily: "monospace" }}>
                        {job.type.replace(/_/g, " ")}
                      </td>
                      <td style={{ padding: "7px 12px" }}>
                        <span style={{ background: `${statusColor[job.status] ?? "var(--cr-foreground-muted)"}22`, color: statusColor[job.status] ?? "var(--cr-foreground-muted)", padding: "1px 6px", borderRadius: "6px", fontSize: "10px", fontWeight: "bold" }}>
                          {job.status}
                        </span>
                      </td>
                      <td style={{ padding: "7px 12px" }}>
                        {job.progress != null ? (
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <div style={{ background: "var(--cr-background)", borderRadius: "3px", height: "4px", width: "60px", overflow: "hidden" }}>
                              <div style={{ background: statusColor[job.status] ?? "var(--cr-foreground-muted)", height: "100%", width: `${job.progress}%` }} />
                            </div>
                            <span style={{ color: "var(--cr-foreground-muted)" }}>{job.progress}%</span>
                          </div>
                        ) : "—"}
                      </td>
                      <td style={{ padding: "7px 12px", color: "var(--cr-foreground-muted)" }}>
                        {started ? started.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"}
                      </td>
                      <td style={{ padding: "7px 12px", color: "var(--cr-foreground-muted)" }}>
                        {durationMs != null ? formatDuration(durationMs) : job.status === "RUNNING" ? "running…" : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Quick actions */}
      <section>
        <SectionLabel>Quick Actions</SectionLabel>
        <div style={{ display: "flex", gap: "10px", marginTop: "10px", flexWrap: "wrap" }}>
          {[
            { href: "/sets", label: "Sync & Sets" },
            { href: "/review", label: "Review Queue" },
            { href: "/cards", label: "Card Inspector" },
            { href: "/mechanics", label: "Mechanics" },
            { href: "/scoring", label: "Scoring Config" },
            { href: "/evaluation", label: "Evaluation Lab" },
          ].map(({ href, label }) => (
            <a key={href} href={href} style={{ background: "var(--cr-surface-elevated)", color: "var(--cr-foreground)", padding: "8px 16px", borderRadius: "6px", textDecoration: "none", fontSize: "13px" }}>
              {label} →
            </a>
          ))}
        </div>
      </section>

      <style>{`
        @keyframes slide {
          from { transform: translateX(-100%); }
          to   { transform: translateX(400%); }
        }
      `}</style>
    </div>
  );
}

function StatCard({ label, value, color, href }: { label: string; value: string | number; color: string; href: string }) {
  return (
    <a href={href} style={{ background: "var(--cr-card-background)", border: `1px solid ${color}33`, borderRadius: "8px", padding: "18px", textDecoration: "none", display: "block" }}>
      <div style={{ fontSize: "28px", fontWeight: "bold", color, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: "12px", color: "var(--cr-foreground-muted)", marginTop: "6px" }}>{label}</div>
    </a>
  );
}

function Pill({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span style={{ background: `${color}22`, color, padding: "1px 7px", borderRadius: "8px", fontSize: "10px", fontWeight: "bold" }}>
      {children}
    </span>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: "11px", color: "var(--cr-foreground-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "10px" }}>
      {children}
    </div>
  );
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
}
