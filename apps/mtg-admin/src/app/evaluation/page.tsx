/**
 * Evaluation Lab (Spec §24.7)
 *
 * Features:
 * - Create and manage named evaluation datasets
 * - Launch comparison runs: baseline version vs candidate version
 * - View aggregate metrics (improved / regressed / unchanged / newly uncertain)
 * - Drill into case-by-case diffs with human judgment controls
 * - Promote a candidate version to production (only after review)
 * - Historical quality-trend view across versions
 */

import { adminFetch } from "@/lib/api";
import type { Metadata } from "next";
import { PostForm, PostButton } from "@repo/mtg-ui";

export const metadata: Metadata = { title: "Evaluation Lab — MTG Admin" };

interface EvalDataset {
  id: string;
  name: string;
  description: string | null;
  caseCount: number;
  createdAt: string;
}

interface EvalRun {
  id: string;
  datasetId: string;
  datasetName: string;
  baselineVersion: string;
  candidateVersion: string;
  status: string; // PENDING | RUNNING | COMPLETED | FAILED
  improved: number | null;
  regressed: number | null;
  unchanged: number | null;
  newlyUncertain: number | null;
  totalCases: number | null;
  createdAt: string;
  completedAt: string | null;
}

interface OutputVersion {
  id: string;
  version: string;
  label: string | null;
  isProduction: boolean;
  createdAt: string;
}

interface PageProps {
  searchParams: {
    tab?: string;
    run_id?: string;
    job_started?: string;
    promoted?: string;
    error?: string;
  };
}

export default async function EvaluationLabPage({ searchParams }: PageProps) {
  const tab = searchParams.tab ?? "runs";

  let datasets: EvalDataset[] = [];
  let runs: EvalRun[] = [];
  let outputVersions: OutputVersion[] = [];
  let selectedRun: EvalRun | null = null;
  let runCases: unknown[] = [];

  try {
    const data = await adminFetch<{ datasets: EvalDataset[] }>("/v1/evaluations");
    datasets = data.datasets ?? [];
  } catch (_) {}

  try {
    const data = await adminFetch<{ runs: EvalRun[] }>("/v1/evaluations/runs?limit=20");
    runs = data.runs ?? [];
  } catch (_) {}

  try {
    const data = await adminFetch<{ versions: OutputVersion[] }>("/v1/outputs?limit=30");
    outputVersions = data.versions ?? [];
  } catch (_) {}

  if (searchParams.run_id) {
    selectedRun = runs.find((r) => r.id === searchParams.run_id) ?? null;
    if (selectedRun?.status === "COMPLETED") {
      try {
        const data = await adminFetch<{ cases: unknown[] }>(
          `/v1/evaluations/${selectedRun.id}/compare`
        );
        runCases = data.cases ?? [];
      } catch (_) {}
    }
  }

  return (
    <div>
      <h1 style={{ color: "var(--cr-foreground)", marginBottom: "8px" }}>Evaluation Lab</h1>
      <p style={{ color: "var(--cr-foreground-secondary)", marginBottom: "20px", fontSize: "14px" }}>
        Test parser, scoring, and model changes against curated evaluation datasets before
        promoting to production. Each run records provenance and allows side-by-side diff review.
      </p>

      {searchParams.job_started === "1" && (
        <Banner color="#3b82f6" msg="Evaluation run queued. Results will update when processing completes." />
      )}
      {searchParams.promoted === "1" && (
        <Banner color="#22c55e" msg="Output version promoted to production." />
      )}
      {searchParams.error && (
        <Banner color="#ef4444" msg={`Error: ${searchParams.error}`} />
      )}

      {/* Tab bar */}
      <TabBar current={tab} />

      {/* ── Runs tab ─────────────────────────────────────────────────────── */}
      {tab === "runs" && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <h2 style={sectionHeading}>Comparison Runs</h2>
            {datasets.length > 0 && outputVersions.length >= 2 && (
              <NewRunForm datasets={datasets} versions={outputVersions} />
            )}
          </div>

          {runs.length === 0 ? (
            <div style={{ color: "var(--cr-foreground-muted)", fontSize: "13px" }}>
              No evaluation runs yet.
              {datasets.length === 0 && " Create a dataset first on the Datasets tab."}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {runs.map((run) => (
                <RunCard key={run.id} run={run} isSelected={run.id === searchParams.run_id} />
              ))}
            </div>
          )}

          {/* Selected run case diff */}
          {selectedRun?.status === "COMPLETED" && (
            <div style={{ marginTop: "28px" }}>
              <h2 style={sectionHeading}>
                Case Diff — {selectedRun.datasetName} · {selectedRun.baselineVersion} vs {selectedRun.candidateVersion}
              </h2>
              {runCases.length === 0 ? (
                <div style={{ color: "var(--cr-foreground-muted)", fontSize: "13px" }}>No case data available.</div>
              ) : (
                <CaseDiffTable cases={runCases as CaseDiffRow[]} runId={selectedRun.id} />
              )}
            </div>
          )}
        </>
      )}

      {/* ── Datasets tab ─────────────────────────────────────────────────── */}
      {tab === "datasets" && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <h2 style={sectionHeading}>Evaluation Datasets</h2>
          </div>

          {/* Create dataset form */}
          <div style={{ ...card, marginBottom: "24px" }}>
            <div style={{ fontWeight: "bold", color: "var(--cr-foreground)", marginBottom: "12px", fontSize: "14px" }}>
              Create New Dataset
            </div>
            <PostForm action="/api/evaluation/datasets" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div>
                <label style={labelStyle}>Name</label>
                <input type="text" name="name" required style={inputStyle} placeholder="e.g. Direct damage upgrades" />
              </div>
              <div>
                <label style={labelStyle}>Description (optional)</label>
                <textarea name="description" rows={2} style={{ ...inputStyle, resize: "vertical" }} />
              </div>
              <div>
                <label style={labelStyle}>
                  Seed card pairs (oracle_id pairs, one per line: <code style={{ color: "var(--cr-primary)" }}>source_id,candidate_id,expected_classification</code>)
                </label>
                <textarea
                  name="seed_pairs"
                  rows={6}
                  style={{ ...inputStyle, fontFamily: "monospace", fontSize: "11px", resize: "vertical" }}
                  placeholder={"abc123,def456,STRICT_UPGRADE\nghi789,jkl012,SIMILAR"}
                />
              </div>
              <div>
                <button type="submit" style={btnPrimary}>Create Dataset</button>
              </div>
            </PostForm>
          </div>

          {/* Dataset list */}
          {datasets.length === 0 ? (
            <div style={{ color: "var(--cr-foreground-muted)", fontSize: "13px" }}>No datasets yet.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {datasets.map((ds) => (
                <div key={ds.id} style={card}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontWeight: "bold", color: "var(--cr-foreground)" }}>{ds.name}</div>
                      {ds.description && (
                        <div style={{ color: "var(--cr-foreground-secondary)", fontSize: "13px", marginTop: "2px" }}>{ds.description}</div>
                      )}
                      <div style={{ color: "var(--cr-foreground-muted)", fontSize: "11px", marginTop: "4px" }}>
                        {ds.caseCount} cases · Created {new Date(ds.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <a
                      href={`/api/evaluation/datasets/${ds.id}/export`}
                      style={{ color: "var(--cr-foreground-secondary)", fontSize: "12px", textDecoration: "none" }}
                    >
                      Export ↓
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── Versions / Promote tab ───────────────────────────────────────── */}
      {tab === "versions" && (
        <>
          <h2 style={sectionHeading}>Output Versions</h2>
          <p style={{ color: "var(--cr-foreground-secondary)", fontSize: "13px", marginBottom: "16px" }}>
            Published output versions are immutable. Promote a version to production by setting it
            as the active default. Prior versions remain accessible for rollback.
          </p>

          {outputVersions.length === 0 ? (
            <div style={{ color: "var(--cr-foreground-muted)", fontSize: "13px" }}>No output versions yet.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {outputVersions.map((v) => (
                <OutputVersionRow key={v.id} version={v} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ─── Sub-components ──────────────────────────────────────────────────────── */

interface CaseDiffRow {
  pairId: string;
  sourceCard: string;
  candidateCard: string;
  expectedClassification: string | null;
  baselineClassification: string | null;
  candidateClassification: string | null;
  verdict: "improved" | "regressed" | "unchanged" | "uncertain";
}

function CaseDiffTable({ cases, runId }: { cases: CaseDiffRow[]; runId: string }) {
  const verdictColor: Record<string, string> = {
    improved: "#22c55e",
    regressed: "#ef4444",
    unchanged: "var(--cr-foreground-muted)",
    uncertain: "#f59e0b",
  };

  return (
    <div>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: "12px",
          color: "var(--cr-foreground-secondary)",
        }}
      >
        <thead>
          <tr style={{ background: "var(--cr-card-background)", borderBottom: "1px solid var(--cr-card-border)" }}>
            {["Source", "Candidate", "Expected", "Baseline", "Candidate", "Verdict", "Action"].map(
              (h) => (
                <th
                  key={h}
                  style={{ padding: "8px 10px", textAlign: "left", color: "var(--cr-foreground-muted)", fontWeight: "bold" }}
                >
                  {h}
                </th>
              )
            )}
          </tr>
        </thead>
        <tbody>
          {cases.map((c, i) => (
            <tr
              key={c.pairId}
              style={{
                background: i % 2 === 0 ? "var(--cr-card-background)" : "var(--cr-surface)",
                borderBottom: "1px solid var(--cr-card-border)",
              }}
            >
              <td style={td}>{c.sourceCard}</td>
              <td style={td}>{c.candidateCard}</td>
              <td style={{ ...td, color: "var(--cr-primary)" }}>{c.expectedClassification ?? "—"}</td>
              <td style={td}>{c.baselineClassification ?? "—"}</td>
              <td style={td}>{c.candidateClassification ?? "—"}</td>
              <td style={td}>
                <span
                  style={{
                    background: `${verdictColor[c.verdict]}22`,
                    color: verdictColor[c.verdict],
                    padding: "2px 7px",
                    borderRadius: "8px",
                    fontWeight: "bold",
                    fontSize: "10px",
                  }}
                >
                  {c.verdict.toUpperCase()}
                </span>
              </td>
              <td style={td}>
                <PostForm action={`/api/evaluation/runs/${runId}/cases/${c.pairId}/judge`} style={{ display: "inline" }}>
                  <select
                    name="judgment"
                    style={{
                      background: "var(--cr-input-background)",
                      border: "1px solid var(--cr-input-border)",
                      color: "var(--cr-foreground)",
                      fontSize: "11px",
                      borderRadius: "4px",
                      padding: "2px 4px",
                    }}
                  >
                    <option value="">Judge…</option>
                    <option value="correct">Correct</option>
                    <option value="acceptable">Acceptable</option>
                    <option value="wrong">Wrong</option>
                  </select>
                  <button
                    type="submit"
                    style={{
                      marginLeft: "4px",
                      background: "var(--cr-primary)",
                      color: "var(--cr-primary-foreground)",
                      border: "none",
                      borderRadius: "4px",
                      padding: "2px 8px",
                      fontSize: "11px",
                      cursor: "pointer",
                    }}
                  >
                    Save
                  </button>
                </PostForm>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RunCard({ run, isSelected }: { run: EvalRun; isSelected: boolean }) {
  const statusColor: Record<string, string> = {
    COMPLETED: "#22c55e",
    RUNNING: "#3b82f6",
    PENDING: "var(--cr-foreground-secondary)",
    FAILED: "#ef4444",
  };
  const color = statusColor[run.status] ?? "var(--cr-foreground-secondary)";
  const hasResults = run.status === "COMPLETED";

  return (
    <div
      style={{
        background: "var(--cr-card-background)",
        border: `1px solid ${isSelected ? "var(--cr-primary)" : "var(--cr-card-border)"}`,
        borderRadius: "8px",
        padding: "14px 16px",
        display: "grid",
        gridTemplateColumns: "1fr auto",
        gap: "12px",
        alignItems: "center",
      }}
    >
      <div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "4px" }}>
          <span style={{ fontWeight: "bold", color: "var(--cr-foreground)", fontSize: "14px" }}>
            {run.datasetName}
          </span>
          <span
            style={{
              background: `${color}22`,
              color,
              padding: "1px 7px",
              borderRadius: "8px",
              fontSize: "10px",
              fontWeight: "bold",
            }}
          >
            {run.status}
          </span>
        </div>
        <div style={{ color: "var(--cr-foreground-secondary)", fontSize: "12px" }}>
          {run.baselineVersion} vs {run.candidateVersion}
        </div>
        {hasResults && run.totalCases != null && (
          <div style={{ display: "flex", gap: "12px", marginTop: "6px" }}>
            <Metric label="Improved" value={run.improved ?? 0} color="#22c55e" total={run.totalCases} />
            <Metric label="Regressed" value={run.regressed ?? 0} color="#ef4444" total={run.totalCases} />
            <Metric label="Unchanged" value={run.unchanged ?? 0} color="var(--cr-foreground-muted)" total={run.totalCases} />
            <Metric label="Uncertain" value={run.newlyUncertain ?? 0} color="#f59e0b" total={run.totalCases} />
          </div>
        )}
      </div>
      {hasResults && (
        <a
          href={`/evaluation?tab=runs&run_id=${run.id}`}
          style={{
            color: "var(--cr-primary)",
            fontSize: "12px",
            textDecoration: "none",
            border: "1px solid var(--cr-primary-subtle)",
            padding: "5px 10px",
            borderRadius: "5px",
          }}
        >
          {isSelected ? "Close ↑" : "View Diff →"}
        </a>
      )}
    </div>
  );
}

function Metric({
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
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <span style={{ fontWeight: "bold", color, fontSize: "16px" }}>{value}</span>
      <span style={{ color: "var(--cr-foreground-muted)", fontSize: "10px" }}>
        {label} ({total > 0 ? ((value / total) * 100).toFixed(0) : 0}%)
      </span>
    </div>
  );
}

function OutputVersionRow({ version }: { version: OutputVersion }) {
  return (
    <div
      style={{
        ...card,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        border: version.isProduction ? "1px solid #22c55e44" : "1px solid var(--cr-card-border)",
      }}
    >
      <div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <span style={{ fontWeight: "bold", color: "var(--cr-foreground)" }}>v{version.version}</span>
          {version.label && <span style={{ color: "var(--cr-foreground-secondary)", fontSize: "13px" }}>{version.label}</span>}
          {version.isProduction && (
            <span
              style={{
                background: "#22c55e22",
                color: "#22c55e",
                padding: "2px 8px",
                borderRadius: "10px",
                fontSize: "11px",
              }}
            >
              PRODUCTION
            </span>
          )}
        </div>
        <div style={{ color: "var(--cr-foreground-muted)", fontSize: "11px", marginTop: "4px" }}>
          Created {new Date(version.createdAt).toLocaleDateString()}
        </div>
      </div>
      {!version.isProduction && (
        <PostButton
          action={`/api/evaluation/versions/${version.id}/promote`}
          style={{ ...btnPrimary, background: "#22c55e", fontSize: "12px", padding: "7px 14px" }}
        >
          Promote to Production
        </PostButton>
      )}
    </div>
  );
}

function NewRunForm({
  datasets,
  versions,
}: {
  datasets: EvalDataset[];
  versions: OutputVersion[];
}) {
  return (
    <PostForm action="/api/evaluation/runs" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
      <select name="dataset_id" style={smallSelect} required>
        <option value="">Dataset…</option>
        {datasets.map((d) => (
          <option key={d.id} value={d.id}>{d.name}</option>
        ))}
      </select>
      <select name="baseline_version" style={smallSelect} required>
        <option value="">Baseline…</option>
        {versions.map((v) => (
          <option key={v.id} value={v.version}>v{v.version}{v.isProduction ? " (prod)" : ""}</option>
        ))}
      </select>
      <select name="candidate_version" style={smallSelect} required>
        <option value="">Candidate…</option>
        {versions.map((v) => (
          <option key={v.id} value={v.version}>v{v.version}{v.isProduction ? " (prod)" : ""}</option>
        ))}
      </select>
      <button type="submit" style={btnPrimary}>Run</button>
    </PostForm>
  );
}

function TabBar({ current }: { current: string }) {
  const tabs = [
    { id: "runs", label: "Comparison Runs" },
    { id: "datasets", label: "Datasets" },
    { id: "versions", label: "Output Versions" },
  ];
  return (
    <div style={{ display: "flex", gap: "0", marginBottom: "24px", borderBottom: "1px solid var(--cr-border)" }}>
      {tabs.map((t) => (
        <a
          key={t.id}
          href={`/evaluation?tab=${t.id}`}
          style={{
            padding: "10px 18px",
            textDecoration: "none",
            fontSize: "13px",
            fontWeight: current === t.id ? "bold" : "normal",
            color: current === t.id ? "var(--cr-primary)" : "var(--cr-foreground-secondary)",
            borderBottom: current === t.id ? "2px solid var(--cr-primary)" : "2px solid transparent",
            marginBottom: "-1px",
          }}
        >
          {t.label}
        </a>
      ))}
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

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "var(--cr-input-background)",
  border: "1px solid var(--cr-input-border)",
  borderRadius: "6px",
  color: "var(--cr-foreground)",
  padding: "8px 10px",
  fontSize: "13px",
  boxSizing: "border-box",
};

const smallSelect: React.CSSProperties = {
  background: "var(--cr-input-background)",
  border: "1px solid var(--cr-input-border)",
  borderRadius: "6px",
  color: "var(--cr-foreground)",
  padding: "6px 8px",
  fontSize: "12px",
};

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

const sectionHeading: React.CSSProperties = {
  color: "var(--cr-foreground-secondary)",
  fontSize: "14px",
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  margin: 0,
};

const card: React.CSSProperties = {
  background: "var(--cr-card-background)",
  border: "1px solid var(--cr-card-border)",
  borderRadius: "8px",
  padding: "16px",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: "12px",
  color: "var(--cr-foreground-secondary)",
  marginBottom: "4px",
};

const td: React.CSSProperties = {
  padding: "7px 10px",
  verticalAlign: "middle",
};
