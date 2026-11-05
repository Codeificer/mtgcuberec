"use client";

import {
  Fragment,
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import type { TrainingPair, Classification } from "@/lib/training-sets";
import {
  CardHoverPreview,
  CubeCardFilter,
  countActiveFilters,
  emptyFilters,
} from "@repo/mtg-ui";
import type { CubeCardFilterOptions, CubeCardFilters } from "@repo/mtg-ui";
import { parseCardList } from "@repo/mtg-domain";
import { X } from "lucide-react";

type ExpectedChange = "improved" | "maintained" | "unchanged" | "regressed";

export type TrainingSetsMap = Record<
  string,
  {
    label: string;
    pairs: TrainingPair[];
    recommendedContextCards?: string[];
  }
>;

interface PersistedDatasetSummary {
  id: string;
  external_key: string | null;
  name: string;
  revision: number;
  source_type: string;
  content_hash: string;
  total_cases: number;
  cases: Array<{
    external_case_key: string;
    case_type?: string;
    source_name: string;
    candidate_name: string;
    expected_label: Classification;
    include_in_strict_training: boolean;
    notes?: string | null;
    metadata?: Record<string, unknown>;
  }>;
}

interface DatasetHistoryEntry extends PersistedDatasetSummary {
  dataset_id: string;
  created_at: string;
  added_count: number;
  removed_count: number;
  changed_count: number;
  changes: string[];
}

const DATASET_CSV_TEMPLATE = `source_card,candidate_card,classification,reason
Grizzly Bears,Walking Corpse,equivalent_reference,"Same mana value and stats in the destination color."
Cancel,Dissolve,strict,"Same counterspell plus scry 1."`;

const VALID_UPLOAD_CLASSIFICATIONS = new Set<Classification>([
  "strict",
  "strict_with_type_caveat",
  "strict_contextual",
  "near_strict",
  "equivalent_reference",
  "not_strict_reference",
]);

function parseCsvRecords(raw: string): Record<string, string>[] {
  const rows: string[][] = [];
  let fields: string[] = [];
  let field = "";
  let inQuote = false;

  const commitRow = () => {
    fields.push(field);
    field = "";
    if (fields.some((value) => value.trim().length > 0)) rows.push(fields);
    fields = [];
  };

  for (let index = 0; index < raw.length; index++) {
    const character = raw[index];
    const next = raw[index + 1];
    if (inQuote) {
      if (character === '"' && next === '"') {
        field += '"';
        index++;
      } else if (character === '"') {
        inQuote = false;
      } else {
        field += character;
      }
    } else if (character === '"') {
      inQuote = true;
    } else if (character === ",") {
      fields.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && next === "\n") index++;
      commitRow();
    } else {
      field += character;
    }
  }
  if (inQuote) throw new Error("CSV contains an unterminated quoted field.");
  if (field.length > 0 || fields.length > 0) commitRow();
  if (rows.length < 2)
    throw new Error("Include a header row and at least one replacement pair.");

  const headers = rows[0]!.map((header) =>
    header
      .replace(/^\uFEFF/, "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_"),
  );
  return rows
    .slice(1)
    .map((row) =>
      Object.fromEntries(
        headers.map((header, index) => [header, row[index]?.trim() ?? ""]),
      ),
    );
}

function normalizeUploadedClassification(
  value: unknown,
  rowNumber: number,
): Classification {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase();
  const aliases: Record<string, Classification> = {
    strict_candidate: "strict",
    high_confidence_with_caveat: "near_strict",
    near_strict_candidate: "near_strict",
  };
  const classification = aliases[normalized] ?? normalized;
  if (!VALID_UPLOAD_CLASSIFICATIONS.has(classification as Classification)) {
    throw new Error(
      `Row ${rowNumber}: invalid classification "${String(value ?? "")}".`,
    );
  }
  return classification as Classification;
}

function parseUploadedPairs(raw: string): TrainingPair[] {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error("Choose a file or paste dataset rows first.");

  let records: Array<Record<string, unknown>>;
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed);
    const candidateRecords = Array.isArray(parsed) ? parsed : parsed?.pairs;
    if (!Array.isArray(candidateRecords)) {
      throw new Error(
        "JSON must be an array of rows or an object with a pairs array.",
      );
    }
    records = candidateRecords;
  } else {
    records = parseCsvRecords(trimmed);
  }

  if (records.length === 0)
    throw new Error("The dataset contains no replacement pairs.");
  return records.map((record, index) => {
    const rowNumber = index + 2;
    const sourceName = String(
      record.source_card ?? record.old_card ?? record.source_name ?? "",
    ).trim();
    const candidateName = String(
      record.candidate_card ?? record.new_card ?? record.candidate_name ?? "",
    ).trim();
    if (!sourceName || !candidateName) {
      throw new Error(
        `Row ${rowNumber}: source_card and candidate_card are required.`,
      );
    }
    const classification = normalizeUploadedClassification(
      record.classification ?? record.expected_label,
      rowNumber,
    );
    const reason = String(
      record.reason ??
        record.automation_reason ??
        record.notes ??
        record.upgrade_evidence ??
        "",
    ).trim();
    return {
      rank: Number(record.rank) || index + 1,
      old_card: sourceName,
      new_card: candidateName,
      classification,
      upgrade_type: String(record.upgrade_type ?? "uploaded_pair"),
      old_mana_cost: String(record.old_mana_cost ?? ""),
      new_mana_cost: String(record.new_mana_cost ?? ""),
      automation_reason: reason,
      include_in_strict_training:
        typeof record.include_in_strict_training === "boolean"
          ? record.include_in_strict_training
          : ["strict", "strict_with_type_caveat", "strict_contextual"].includes(
              classification,
            ),
      validation_note: String(
        record.validation_note ??
          "Verify card data and the expected classification before accepting.",
      ),
    };
  });
}

function persistedDatasetToTrainingSet(dataset: PersistedDatasetSummary) {
  return {
    label: dataset.name,
    pairs: dataset.cases.map((evaluationCase, index): TrainingPair => ({
      rank: Number(evaluationCase.metadata?.rank) || index + 1,
      old_card: evaluationCase.source_name,
      new_card: evaluationCase.candidate_name,
      classification: evaluationCase.expected_label,
      upgrade_type: String(
        evaluationCase.metadata?.upgradeType ?? "uploaded_pair",
      ),
      old_mana_cost: "",
      new_mana_cost: "",
      automation_reason: evaluationCase.notes ?? "",
      include_in_strict_training: evaluationCase.include_in_strict_training,
      validation_note: "Persisted validation dataset.",
    })),
  };
}

const CLASS_META: Record<
  Classification,
  { label: string; color: string; tier: number; description: string }
> = {
  strict: {
    label: "Strict",
    color: "var(--cr-success)",
    tier: 1,
    description:
      "The candidate is unambiguously better in the same role, with no meaningful downside. Safe to auto-accept as an upgrade.",
  },
  strict_with_type_caveat: {
    label: "Strict (Type Caveat)",
    color: "#84cc16",
    tier: 2,
    description:
      "A strict upgrade except that its creature or card type changes, which can affect type-based synergies.",
  },
  strict_contextual: {
    label: "Strict (Contextual)",
    color: "#f59e0b",
    tier: 3,
    description:
      "An upgrade in the tested deck or format, but not necessarily in every environment.",
  },
  near_strict: {
    label: "Near-Strict",
    color: "#f97316",
    tier: 4,
    description:
      "A strong overall improvement with a notable caveat that prevents it from being a strict upgrade.",
  },
  equivalent_reference: {
    label: "Equivalent",
    color: "#06b6d4",
    tier: 5,
    description:
      "A functionally equivalent replacement. Neither card is a clear upgrade over the other.",
  },
  not_strict_reference: {
    label: "Tradeoff",
    color: "var(--cr-danger)",
    tier: 6,
    description:
      "A valid replacement with meaningful gains and losses. The candidate does not clearly dominate the source card.",
  },
};

const ALL_CLASSIFICATIONS = Object.keys(CLASS_META) as Classification[];

function ClassificationLabel({
  classification,
  prefix = "",
  compact = false,
}: {
  classification: string;
  prefix?: string;
  compact?: boolean;
}) {
  const meta = CLASS_META[classification as Classification];
  const label = meta?.label ?? classification;
  const description =
    meta?.description ?? "Expected classification for this card pair.";
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const color = meta?.color ?? "var(--cr-foreground-muted)";

  const showDefinition = () => {
    if (triggerRef.current)
      setAnchorRect(triggerRef.current.getBoundingClientRect());
  };

  const tooltipWidth = 290;
  const tooltipLeft = anchorRect
    ? Math.max(
        8,
        Math.min(anchorRect.left, window.innerWidth - tooltipWidth - 8),
      )
    : 0;
  const tooltipTop = anchorRect
    ? anchorRect.bottom + 8 + 92 > window.innerHeight
      ? Math.max(8, anchorRect.top - 100)
      : anchorRect.bottom + 8
    : 0;

  return (
    <>
      <span
        ref={triggerRef}
        aria-label={`${prefix}${label}. ${description}`}
        tabIndex={0}
        onMouseEnter={showDefinition}
        onMouseLeave={() => setAnchorRect(null)}
        onFocus={showDefinition}
        onBlur={() => setAnchorRect(null)}
        style={{
          display: "inline-block",
          cursor: "help",
          fontSize: compact ? "9px" : "11px",
          lineHeight: 1.25,
          padding: compact ? "2px 5px" : "3px 7px",
          borderRadius: "4px",
          background: `${meta?.color ?? "var(--cr-foreground-muted)"}22`,
          color,
          textDecoration: "underline dotted",
          textUnderlineOffset: "3px",
          outlineColor: color,
        }}
      >
        {prefix}
        {label}
      </span>
      {anchorRect &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: "fixed",
              zIndex: 10020,
              top: tooltipTop,
              left: tooltipLeft,
              width: tooltipWidth,
              maxWidth: "calc(100vw - 16px)",
              boxSizing: "border-box",
              pointerEvents: "none",
              border: `1px solid ${color}`,
              borderRadius: "7px",
              background: "var(--cr-surface)",
              boxShadow: "var(--cr-shadow-lg)",
              padding: "9px 11px",
              color: "var(--cr-foreground-secondary)",
              fontSize: "11px",
              lineHeight: 1.45,
            }}
          >
            <div style={{ color, fontWeight: 800, marginBottom: "3px" }}>
              {label}
            </div>
            <div>{description}</div>
          </div>,
          document.body,
        )}
    </>
  );
}

const COLOR_SHIFT_OPTIONS = [
  { value: "W", label: "White", color: "var(--cr-foreground)" },
  { value: "U", label: "Blue", color: "var(--cr-secondary)" },
  { value: "B", label: "Black", color: "var(--cr-primary)" },
  { value: "R", label: "Red", color: "#fb7185" },
  { value: "G", label: "Green", color: "var(--cr-success)" },
  { value: "C", label: "Colorless", color: "var(--cr-foreground-secondary)" },
] as const;

function expectedClassificationSet(classification: Classification): string[] {
  switch (classification) {
    case "strict":
      return ["STRICT_UPGRADE"];
    case "strict_with_type_caveat":
      return ["STRICT_UPGRADE", "NEAR_STRICT_UPGRADE"];
    case "strict_contextual":
    case "near_strict":
      return ["NEAR_STRICT_UPGRADE", "ROLE_UPGRADE"];
    case "equivalent_reference":
    case "not_strict_reference":
      return ["SIMILAR"];
  }
}

function relevanceGrade(classification: Classification): number {
  switch (classification) {
    case "strict":
      return 3;
    case "strict_with_type_caveat":
    case "strict_contextual":
      return 2;
    case "near_strict":
      return 1;
    case "equivalent_reference":
    case "not_strict_reference":
      // These remain approved source -> candidate replacements. Grade 1 means
      // useful swap without claiming the candidate is a strict upgrade.
      return 1;
  }
}

interface StrategyDescriptor {
  key: string;
  strategyKey?: string;
  family: string;
  version: string;
  label: string;
  description: string;
  strategyType: string;
  defaultConfig: any;
  deprecated: boolean;
}

interface EvaluationSuiteSummary {
  id: string;
  dataset_id: string;
  dataset: {
    id: string;
    name: string;
    external_key: string | null;
    revision: number;
  };
  name: string;
  description?: string | null;
  setup: {
    baseline_variant_key: string;
    mode: "RANKING" | "PAIR_ONLY";
    variants: Array<{
      variant_key: string;
      strategy_key: string;
      config: Record<string, unknown>;
      modifiers?: Array<{
        strategy_key: string;
        config: Record<string, unknown>;
      }>;
    }>;
    thresholds: { score: number; rank: number };
    context_name?: string;
    requested_change?: string;
    automatic_replacements?: { max_changes: number };
    context_card_oracle_ids?: string[];
    locked_card_oracle_ids?: string[];
    context_cards?: Array<{ oracle_id: string; quantity: number }>;
    test_changes?: Array<{
      source_name: string;
      candidate_name: string;
      expected_label: string;
    }>;
  };
  source_run_id?: string | null;
  runs_count: number;
  latest_run?: {
    id: string;
    status: string;
    createdAt: string;
    completedAt?: string | null;
    comparison_counts?: {
      improved: number;
      unchanged: number;
      regressed: number;
    } | null;
    expectation_counts?: {
      expected: number;
      unexpected: number;
      unvalidated: number;
    } | null;
  } | null;
  last_completed_run?: {
    id: string;
    status: string;
    createdAt: string;
    completedAt?: string | null;
    comparison_counts?: {
      improved: number;
      unchanged: number;
      regressed: number;
    } | null;
    expectation_counts?: {
      expected: number;
      unexpected: number;
      unvalidated: number;
    } | null;
  } | null;
}

interface EvaluationSuiteGroupSummary {
  id: string;
  dataset_id: string;
  dataset: EvaluationSuiteSummary["dataset"];
  name: string;
  description?: string | null;
  direct_suites: EvaluationSuiteSummary[];
  suites: EvaluationSuiteSummary[];
  children: EvaluationSuiteGroupSummary[];
  parent_group_ids: string[];
  comparison_counts: {
    improved: number;
    unchanged: number;
    regressed: number;
  };
  expectation_counts: {
    expected: number;
    unexpected: number;
    unvalidated: number;
  };
}

interface EvaluationSuiteRunSummary {
  id: string;
  status: string;
  progress: number;
  error_message?: string | null;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;
  comparison_counts?: EvaluationSuiteGroupSummary["comparison_counts"] | null;
  expectation_counts?: EvaluationSuiteGroupSummary["expectation_counts"] | null;
}

const SUITE_BATCH_SUBMISSION_CONCURRENCY = 4;

function collectNestedGroupSuites(
  group: EvaluationSuiteGroupSummary,
): EvaluationSuiteSummary[] {
  const suites = new Map<string, EvaluationSuiteSummary>();
  const visit = (current: EvaluationSuiteGroupSummary) => {
    for (const suite of current.direct_suites) suites.set(suite.id, suite);
    for (const child of current.children) visit(child);
  };
  visit(group);
  return [...suites.values()];
}

/** Returns the run that "View latest" should navigate to: the last completed run,
 *  falling back to latest_run only if it is itself completed. Returns null when
 *  no completed run is available. */
function getLastCompletedRun(suite: EvaluationSuiteSummary) {
  if (suite.last_completed_run) return suite.last_completed_run;
  if (suite.latest_run?.status === "COMPLETED") return suite.latest_run;
  return null;
}

function formatRunTimestamp(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function SuiteComparisonCounts({
  counts,
}: {
  counts: NonNullable<
    NonNullable<EvaluationSuiteSummary["latest_run"]>["comparison_counts"]
  >;
}) {
  const items = [
    { label: "Improved", value: counts.improved, color: "#16a34a" },
    {
      label: "Unchanged",
      value: counts.unchanged,
      color: "var(--cr-foreground-muted)",
    },
    { label: "Regressed", value: counts.regressed, color: "#dc2626" },
  ];

  return (
    <div
      aria-label={`${counts.improved} improved, ${counts.unchanged} unchanged, ${counts.regressed} regressed`}
      style={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "10px",
        marginTop: "9px",
      }}
    >
      {items.map((item) => (
        <span
          key={item.label}
          title={`${item.label}: ${item.value}`}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            color: "var(--cr-foreground-secondary)",
            fontSize: "9px",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "20px",
              height: "20px",
              borderRadius: "999px",
              background: item.color,
              color: "#fff",
              fontSize: "9px",
              fontWeight: 800,
              lineHeight: 1,
              boxShadow: `0 0 0 1px ${item.color}55`,
            }}
          >
            {item.value}
          </span>
          {item.label}
        </span>
      ))}
    </div>
  );
}

function SuiteExpectationCounts({
  counts,
}: {
  counts: NonNullable<
    NonNullable<EvaluationSuiteSummary["latest_run"]>["expectation_counts"]
  >;
}) {
  const items = [
    { label: "Expected", value: counts.expected, color: "#16a34a" },
    { label: "Unexpected", value: counts.unexpected, color: "#dc2626" },
    ...(counts.unvalidated > 0
      ? [
          {
            label: "Unvalidated",
            value: counts.unvalidated,
            color: "var(--cr-warning)",
          },
        ]
      : []),
  ];

  return (
    <div
      aria-label={`${counts.expected} expected, ${counts.unexpected} unexpected${counts.unvalidated ? `, ${counts.unvalidated} unvalidated` : ""}`}
      style={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "10px",
        marginTop: "7px",
      }}
    >
      {items.map((item) => (
        <span
          key={item.label}
          title={`${item.label}: ${item.value}`}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            color: "var(--cr-foreground-secondary)",
            fontSize: "9px",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: "16px",
              height: "16px",
              borderRadius: "999px",
              background: item.color,
              color: "#fff",
              display: "inline-grid",
              placeItems: "center",
              fontSize: "8px",
              fontWeight: 800,
            }}
          >
            {item.value}
          </span>
          {item.label}
        </span>
      ))}
    </div>
  );
}

function SuiteGroupCard({
  group,
  depth = 0,
  running,
  runningProgress,
  onRun,
  onEdit,
  onRunSuite,
  onViewSuite,
  onViewHistory,
}: {
  group: EvaluationSuiteGroupSummary;
  depth?: number;
  running: boolean;
  runningProgress?: { submitted: number; total: number } | null;
  onRun: (group: EvaluationSuiteGroupSummary) => void;
  onEdit: (group: EvaluationSuiteGroupSummary) => void;
  onRunSuite: (suite: EvaluationSuiteSummary) => void;
  onViewSuite: (suite: EvaluationSuiteSummary) => void;
  onViewHistory: (suite: EvaluationSuiteSummary) => void;
}) {
  const [open, setOpen] = useState(false);
  const completedSuiteCount = group.suites.filter(
    (suite) => suite.latest_run?.status === "COMPLETED",
  ).length;
  const pendingSuiteCount = group.suites.filter(
    (suite) => suite.latest_run?.status === "PENDING",
  ).length;
  return (
    <div
      style={{
        marginBottom: "10px",
        marginLeft: depth ? "14px" : 0,
        padding: "12px",
        border: `1px solid var(--cr-primary)`,
        borderRadius: "7px",
        background: "var(--cr-surface-elevated)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "10px",
          alignItems: "flex-start",
        }}
      >
        <div>
          <div
            style={{
              color: "var(--cr-foreground-secondary)",
              fontWeight: 800,
              fontSize: "13px",
            }}
          >
            {depth === 0 ? "Test Suite Group" : "Nested Group"} · {group.name}
          </div>
          {group.description && (
            <div
              style={{
                marginTop: "4px",
                color: "var(--cr-foreground-secondary)",
                fontSize: "10px",
              }}
            >
              {group.description}
            </div>
          )}
          <div
            style={{
              marginTop: "5px",
              color: "var(--cr-primary)",
              fontSize: "10px",
            }}
          >
            {group.suites.length} suite{group.suites.length === 1 ? "" : "s"}{" "}
            total
            {group.children.length > 0
              ? ` · ${group.children.length} nested group${group.children.length === 1 ? "" : "s"}`
              : ""}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            gap: "6px",
            flexWrap: "wrap",
            justifyContent: "flex-end",
          }}
        >
          <button
            type="button"
            onClick={() => setOpen((current) => !current)}
            aria-expanded={open}
            style={{
              border: "1px solid var(--cr-primary)",
              borderRadius: "5px",
              background: "var(--cr-primary-subtle)",
              color: "var(--cr-foreground)",
              padding: "6px 9px",
              fontSize: "10px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {open ? "Close" : "Open"}
          </button>
          <button
            type="button"
            onClick={() => onEdit(group)}
            style={{
              border: "1px solid var(--cr-primary)",
              borderRadius: "5px",
              background: "var(--cr-surface-elevated)",
              color: "var(--cr-foreground-secondary)",
              padding: "6px 9px",
              fontSize: "10px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onRun(group)}
            disabled={running || group.suites.length === 0}
            style={{
              border: 0,
              borderRadius: "5px",
              background: "var(--cr-primary)",
              color: "#fff",
              padding: "6px 10px",
              fontSize: "10px",
              fontWeight: 800,
              cursor: running ? "wait" : "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {running
              ? runningProgress
                ? `Queueing ${runningProgress.submitted}/${runningProgress.total}…`
                : "Starting…"
              : "Rerun group"}
          </button>
        </div>
      </div>
      {completedSuiteCount > 0 ? (
        <>
          <SuiteComparisonCounts counts={group.comparison_counts} />
          <SuiteExpectationCounts counts={group.expectation_counts} />
        </>
      ) : (
        <div
          style={{
            color: "var(--cr-foreground-muted)",
            fontSize: "9px",
            marginTop: "8px",
          }}
        >
          No completed run results
          {pendingSuiteCount > 0
            ? ` · ${pendingSuiteCount} pending`
            : " · ready to run"}
        </div>
      )}
      {open && group.direct_suites.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: "7px",
            marginTop: "10px",
          }}
        >
          {group.direct_suites.map((suite) => (
            <div
              key={suite.id}
              style={{
                border: "1px solid var(--cr-primary)",
                borderRadius: "6px",
                background: "var(--cr-surface-elevated)",
                padding: "9px",
              }}
            >
              <div
                style={{
                  color: "var(--cr-foreground)",
                  fontSize: "11px",
                  fontWeight: 800,
                }}
              >
                {suite.name}
              </div>
              {suite.description && (
                <div
                  style={{
                    color: "var(--cr-foreground-muted)",
                    fontSize: "9px",
                    lineHeight: 1.4,
                    marginTop: "3px",
                  }}
                >
                  {suite.description}
                </div>
              )}
              {suite.setup.automatic_replacements && (
                <div
                  title={suite.setup.requested_change}
                  style={{
                    display: "inline-block",
                    marginTop: "7px",
                    borderRadius: "4px",
                    background: "var(--cr-primary-subtle)",
                    color: "var(--cr-success)",
                    padding: "3px 6px",
                    fontSize: "9px",
                    fontWeight: 700,
                  }}
                >
                  Auto-select {suite.setup.automatic_replacements.max_changes}{" "}
                  changes
                </div>
              )}
              {suite.latest_run?.status === "COMPLETED" &&
                suite.latest_run.comparison_counts && (
                  <SuiteComparisonCounts
                    counts={suite.latest_run.comparison_counts}
                  />
                )}
              {suite.latest_run?.status === "COMPLETED" &&
                suite.latest_run.expectation_counts && (
                  <SuiteExpectationCounts
                    counts={suite.latest_run.expectation_counts}
                  />
                )}
              {suite.latest_run?.status === "PENDING" && (
                <div
                  style={{
                    color: "var(--cr-warning)",
                    fontSize: "9px",
                    marginTop: "7px",
                  }}
                >
                  Run pending · results not available yet
                </div>
              )}
              <div style={{ display: "flex", gap: "6px", marginTop: "8px" }}>
                <button
                  type="button"
                  onClick={() => onRunSuite(suite)}
                  disabled={running}
                  style={{
                    border: 0,
                    borderRadius: "4px",
                    background: "var(--cr-primary)",
                    color: "#fff",
                    padding: "5px 8px",
                    fontSize: "9px",
                    fontWeight: 700,
                    cursor: running ? "wait" : "pointer",
                  }}
                >
                  Run again
                </button>
                {getLastCompletedRun(suite) && (
                  <button
                    type="button"
                    onClick={() => onViewSuite(suite)}
                    style={{
                      border: "1px solid var(--cr-border-strong)",
                      borderRadius: "4px",
                      background: "var(--cr-surface)",
                      color: "var(--cr-foreground-secondary)",
                      padding: "5px 8px",
                      fontSize: "9px",
                      cursor: "pointer",
                    }}
                  >
                    View latest
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onViewHistory(suite)}
                  style={{
                    border: "1px solid var(--cr-border-strong)",
                    borderRadius: "4px",
                    background: "var(--cr-surface)",
                    color: "var(--cr-foreground-secondary)",
                    padding: "5px 8px",
                    fontSize: "9px",
                    cursor: "pointer",
                  }}
                >
                  History ({suite.runs_count})
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {open && group.children.length > 0 && (
        <div style={{ marginTop: "10px" }}>
          {group.children.map((child) => (
            <SuiteGroupCard
              key={child.id}
              group={child}
              depth={depth + 1}
              running={running}
              runningProgress={runningProgress}
              onRun={onRun}
              onEdit={onEdit}
              onRunSuite={onRunSuite}
              onViewSuite={onViewSuite}
              onViewHistory={onViewHistory}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface BiasCard {
  oracleId: string;
  name: string;
  typeLine?: string;
  imageUrl?: string | null;
  quantity?: number;
}

const ADVANCED_CONTEXT_MODIFIER_KEYS = new Set([
  "modifier-mana-curve-fit-v1",
  "modifier-budget-efficiency-v1",
  "modifier-value-upgrade-v1",
  "modifier-bling-upgrade-v1",
  "modifier-effect-coverage-v1",
  "modifier-color-balance-v1",
  "modifier-role-preservation-v1",
  "modifier-archetype-fit-v1",
  "modifier-typal-density-v1",
]);

function ModifierJsonConfigEditor({
  value,
  onChange,
}: {
  value: Record<string, unknown>;
  onChange: (value: Record<string, unknown>) => void;
}) {
  const [draft, setDraft] = useState(() => JSON.stringify(value, null, 2));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(JSON.stringify(value, null, 2));
  }, [value]);

  const commit = () => {
    try {
      const parsed = JSON.parse(draft);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Configuration must be a JSON object.");
      }
      setError(null);
      onChange(parsed);
    } catch (caught: any) {
      setError(caught?.message ?? "Invalid JSON configuration.");
    }
  };

  return (
    <details style={{ margin: "7px 0 0 22px" }}>
      <summary
        style={{
          cursor: "pointer",
          color: "var(--cr-primary)",
          fontSize: "9px",
        }}
      >
        Advanced configuration
      </summary>
      <textarea
        aria-label="Modifier JSON configuration"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        spellCheck={false}
        rows={Math.min(14, Math.max(6, draft.split("\n").length))}
        style={{
          width: "100%",
          marginTop: "6px",
          boxSizing: "border-box",
          resize: "vertical",
          background: "var(--cr-surface)",
          color: "var(--cr-foreground-secondary)",
          border: `1px solid ${error ? "var(--cr-danger)" : "var(--cr-border)"}`,
          borderRadius: "4px",
          padding: "6px",
          fontFamily: "monospace",
          fontSize: "9px",
          lineHeight: 1.35,
        }}
      />
      {error && (
        <div
          style={{
            color: "var(--cr-danger)",
            fontSize: "9px",
            marginTop: "3px",
          }}
        >
          {error}
        </div>
      )}
    </details>
  );
}

function CardNameSearchInput({
  label,
  value,
  onChange,
  disabled = false,
  confirmedValue,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  confirmedValue?: string;
}) {
  const [results, setResults] = useState<BiasCard[]>([]);
  const [searching, setSearching] = useState(false);
  const selectedNameRef = useRef("");

  useEffect(() => {
    const trimmed = value.trim();
    if (
      disabled ||
      trimmed.length < 2 ||
      trimmed === selectedNameRef.current ||
      trimmed === confirmedValue
    ) {
      setResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(
          `/api/cards?q=${encodeURIComponent(trimmed)}&limit=8`,
          { cache: "no-store", signal: controller.signal },
        );
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error ?? `HTTP ${response.status}`);
        setResults(body.cards ?? []);
      } catch (error: any) {
        if (error?.name !== "AbortError") setResults([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, disabled, confirmedValue]);

  return (
    <div style={{ position: "relative", minWidth: 0 }}>
      <input
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          selectedNameRef.current = "";
          onChange(event.target.value);
        }}
        placeholder={label}
        autoComplete="off"
        style={{
          width: "100%",
          boxSizing: "border-box",
          border: "1px solid var(--cr-border-strong)",
          borderRadius: "5px",
          background: "var(--cr-surface)",
          color: "var(--cr-foreground)",
          padding: "7px 8px",
          fontSize: "11px",
        }}
      />
      {(searching || results.length > 0) && (
        <div
          style={{
            position: "absolute",
            zIndex: 40,
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            maxHeight: "220px",
            overflowY: "auto",
            border: "1px solid var(--cr-border-strong)",
            borderRadius: "5px",
            background: "var(--cr-surface)",
            boxShadow: "var(--cr-shadow-lg)",
          }}
        >
          {searching ? (
            <div
              style={{
                padding: "8px",
                color: "var(--cr-foreground-muted)",
                fontSize: "10px",
              }}
            >
              Searching cards…
            </div>
          ) : (
            results.map((card) => (
              <button
                key={card.oracleId}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  selectedNameRef.current = card.name;
                  onChange(card.name);
                  setResults([]);
                }}
                style={{
                  display: "block",
                  width: "100%",
                  border: 0,
                  borderBottom: "1px solid var(--cr-border)",
                  background: "transparent",
                  color: "var(--cr-foreground)",
                  cursor: "pointer",
                  padding: "7px 8px",
                  textAlign: "left",
                }}
              >
                <div style={{ fontSize: "11px", fontWeight: 650 }}>
                  {card.name}
                </div>
                {card.typeLine && (
                  <div
                    style={{
                      marginTop: "2px",
                      color: "var(--cr-foreground-muted)",
                      fontSize: "9px",
                    }}
                  >
                    {card.typeLine}
                  </div>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

interface AdvancedCardResult extends BiasCard {
  manaCost?: string | null;
  manaValue?: number;
  colors?: string[];
  oracleText?: string | null;
  power?: string | null;
  toughness?: string | null;
  set?: string | null;
  rarity?: string | null;
}

function AdvancedCardSearchDialog({
  fieldLabel,
  initialValue,
  onSelect,
  onClose,
}: {
  fieldLabel: "Source card" | "Candidate card";
  initialValue: string;
  onSelect: (card: AdvancedCardResult) => void;
  onClose: () => void;
}) {
  const [filters, setFilters] = useState<CubeCardFilters>(() => ({
    ...emptyFilters(),
    query: initialValue.trim(),
  }));
  const [results, setResults] = useState<AdvancedCardResult[]>([]);
  const [total, setTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterOptions, setFilterOptions] = useState<CubeCardFilterOptions>();

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/cards/filter-options", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error ?? `HTTP ${response.status}`);
        setFilterOptions(body);
      })
      .catch((fetchError: any) => {
        if (fetchError?.name !== "AbortError") setFilterOptions(undefined);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const query = filters.query.trim();
    const filtersWithoutQuery = { ...filters, query: "" };
    const hasCatalogFilter = countActiveFilters(filtersWithoutQuery) > 0;
    if (query.length < 2 && !hasCatalogFilter) {
      setResults([]);
      setTotal(0);
      setSearching(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setError(null);
      try {
        const params = new URLSearchParams({ advanced: "true", limit: "100" });
        if (query) params.set("q", query);
        const listKeys: Array<
          keyof Pick<
            CubeCardFilters,
            | "colors"
            | "supertypes"
            | "types"
            | "subtypes"
            | "rarities"
            | "sets"
            | "formats"
            | "oracleTags"
            | "artTags"
            | "keywords"
          >
        > = [
          "colors",
          "supertypes",
          "types",
          "subtypes",
          "rarities",
          "sets",
          "formats",
          "oracleTags",
          "artTags",
          "keywords",
        ];
        for (const key of listKeys) {
          if (filters[key].length > 0)
            params.set(key, JSON.stringify(filters[key]));
        }
        if (filters.exactColors) params.set("exactColors", "true");
        for (const key of [
          "cmcMin",
          "cmcMax",
          "powerMin",
          "powerMax",
          "toughnessMin",
          "toughnessMax",
          "oracleText",
        ] as const) {
          if (filters[key]) params.set(key, filters[key]);
        }

        const response = await fetch(`/api/cards?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error ?? `HTTP ${response.status}`);
        setResults(body.cards ?? []);
        setTotal(Number(body.total) || 0);
      } catch (fetchError: any) {
        if (fetchError?.name !== "AbortError") {
          setResults([]);
          setTotal(0);
          setError(fetchError?.message ?? "Could not search the card catalog.");
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filters]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 12000,
        display: "grid",
        placeItems: "center",
        padding: "20px",
        background: "rgba(0, 0, 0, 0.6)",
        backdropFilter: "blur(3px)",
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Advanced search for ${fieldLabel.toLowerCase()}`}
        style={{
          width: "min(1040px, 100%)",
          maxHeight: "calc(100vh - 40px)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          border: "1px solid var(--cr-border-strong)",
          borderRadius: "10px",
          background: "var(--cr-surface)",
          color: "var(--cr-foreground)",
          boxShadow: "var(--cr-shadow-lg)",
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            padding: "13px 16px",
            borderBottom: "1px solid var(--cr-border)",
          }}
        >
          <div>
            <div style={{ fontSize: "14px", fontWeight: 800 }}>
              Advanced card search
            </div>
            <div
              style={{
                marginTop: "2px",
                color: "var(--cr-foreground-muted)",
                fontSize: "10px",
              }}
            >
              Choose a card to use as the {fieldLabel.toLowerCase()}.
            </div>
          </div>
          <button
            type="button"
            aria-label="Close advanced card search"
            onClick={onClose}
            style={{
              width: "30px",
              height: "30px",
              display: "grid",
              placeItems: "center",
              border: "1px solid var(--cr-border-strong)",
              borderRadius: "6px",
              background: "var(--cr-surface-elevated)",
              color: "var(--cr-foreground-secondary)",
              cursor: "pointer",
            }}
          >
            <X size={15} />
          </button>
        </header>

        <div style={{ overflowY: "auto", padding: "14px 16px 18px" }}>
          <CubeCardFilter
            filters={filters}
            onChange={setFilters}
            filteredCount={results.length}
            totalCount={total}
            filterOptions={filterOptions}
            selectionSlot={<span>Click a card to select it</span>}
          />

          {searching ? (
            <div
              style={{
                padding: "44px 12px",
                color: "var(--cr-foreground-muted)",
                textAlign: "center",
                fontSize: "12px",
              }}
            >
              Searching the card catalog…
            </div>
          ) : error ? (
            <div
              role="alert"
              style={{
                marginTop: "14px",
                padding: "10px",
                border: "1px solid var(--cr-danger)",
                borderRadius: "6px",
                color: "var(--cr-danger)",
                fontSize: "11px",
              }}
            >
              {error}
            </div>
          ) : results.length > 0 ? (
            <div
              style={{
                marginTop: "14px",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(138px, 1fr))",
                gap: "10px",
              }}
            >
              {results.map((card) => (
                <button
                  key={card.oracleId}
                  type="button"
                  aria-label={`Select ${card.name} as ${fieldLabel.toLowerCase()}`}
                  onClick={() => onSelect(card)}
                  style={{
                    minWidth: 0,
                    padding: "7px",
                    border: "1px solid var(--cr-border)",
                    borderRadius: "8px",
                    background: "var(--cr-surface)",
                    color: "var(--cr-foreground)",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <img
                    src={card.imageUrl || cardImageUrl(card.name, "normal")}
                    alt=""
                    onError={(event) => {
                      const image = event.currentTarget;
                      const fallback = cardImageUrl(card.name, "small");
                      if (image.src !== fallback) image.src = fallback;
                      else image.style.display = "none";
                    }}
                    style={{
                      width: "100%",
                      aspectRatio: "5 / 7",
                      display: "block",
                      objectFit: "cover",
                      borderRadius: "6px",
                      background: "var(--cr-surface-elevated)",
                    }}
                  />
                  <div
                    style={{
                      marginTop: "7px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      fontSize: "11px",
                      fontWeight: 750,
                    }}
                    title={card.name}
                  >
                    {card.name}
                  </div>
                  <div
                    style={{
                      marginTop: "2px",
                      minHeight: "24px",
                      overflow: "hidden",
                      color: "var(--cr-foreground-muted)",
                      fontSize: "9px",
                      lineHeight: 1.3,
                    }}
                  >
                    {card.typeLine || "Card"}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div
              style={{
                padding: "44px 12px",
                color: "var(--cr-foreground-muted)",
                textAlign: "center",
                fontSize: "12px",
              }}
            >
              {countActiveFilters(filters) > 0
                ? "No cards match these filters."
                : "Search by name or open Filters to browse the catalog."}
            </div>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}

interface CoreRecDeck {
  id: string;
  name: string;
  description?: string | null;
  archetype?: string | null;
  colors: string[];
  createdAt: string;
  cardCount: number;
  resolvedCardCount: number;
  uniqueCardCount: number;
  missingCardCount: number;
  cards: BiasCard[];
}

interface RankedCandidatePreview {
  rank: number;
  candidateOracleId: string;
  candidateName: string;
  score: number;
  classification: string;
  isTarget: boolean;
}

interface RankingContextPreview {
  schemaVersion: "evaluation-ranking-context-v3";
  targetRank: number;
  eligibleCandidateCount: number;
  candidates: RankedCandidatePreview[];
  windowStartRank: number;
  windowEndRank: number;
  totalAbove: number;
  totalBelow: number;
  omittedAbove: number;
  omittedBelow: number;
}

interface MissingInputDetail {
  scope: string;
  variantName?: string;
  code: string | null;
  message: string;
}

const VARIANT_ACCENT_COLORS = [
  "#38bdf8",
  "#a855f7",
  "#f59e0b",
  "#22c55e",
  "#f43f5e",
  "#14b8a6",
  "#e879f9",
  "#84cc16",
  "#fb7185",
  "#60a5fa",
];

function verdictColor(verdict: string): string {
  if (verdict === "improved") return "#22c55e";
  if (verdict === "regressed") return "#ef4444";
  if (verdict === "maintained") return "#38bdf8";
  if (verdict === "input_missing") return "#eab308";
  if (verdict === "error") return "#f97316";
  return "#94a3b8";
}

function displayedVerdict(
  verdict: string,
  baselineRank: number | null | undefined,
): string {
  return verdict === "unchanged" && baselineRank === 1 ? "maintained" : verdict;
}

function ExpectedChangeLabel({
  change,
}: {
  change: string | null | undefined;
}) {
  const normalized = change ?? "unchanged";
  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 5px",
        borderRadius: "4px",
        background: `${verdictColor(normalized)}22`,
        color: verdictColor(normalized),
        fontSize: "9px",
        fontWeight: 800,
        whiteSpace: "nowrap",
      }}
    >
      {normalized.toUpperCase()}
    </span>
  );
}

function dashedInitials(value: string): string {
  const initials = value
    .split("-")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return initials || value;
}

function CompactVariantName({ name }: { name: string }) {
  return (
    <span
      title={name}
      aria-label={name}
      style={{
        cursor: "help",
        textDecoration: "underline",
        textDecorationStyle: "dotted",
        textUnderlineOffset: "3px",
      }}
    >
      {dashedInitials(name)}
    </span>
  );
}

function MetricLabel({ label, help }: { label: string; help: string }) {
  const triggerRef = useRef<HTMLElement>(null);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);

  const showDefinition = () => {
    if (triggerRef.current)
      setAnchorRect(triggerRef.current.getBoundingClientRect());
  };

  const tooltipWidth = 320;
  const tooltipLeft = anchorRect
    ? Math.max(
        8,
        Math.min(anchorRect.left, window.innerWidth - tooltipWidth - 8),
      )
    : 0;
  const tooltipTop = anchorRect
    ? anchorRect.bottom + 8 + 110 > window.innerHeight
      ? Math.max(8, anchorRect.top - 118)
      : anchorRect.bottom + 8
    : 0;

  return (
    <>
      <abbr
        ref={triggerRef}
        aria-label={`${label}. ${help}`}
        tabIndex={0}
        onMouseEnter={showDefinition}
        onMouseLeave={() => setAnchorRect(null)}
        onFocus={showDefinition}
        onBlur={() => setAnchorRect(null)}
        style={{
          cursor: "help",
          textDecoration: "underline dotted",
          textDecorationColor: "var(--cr-foreground-muted)",
          textUnderlineOffset: "3px",
          outlineColor: "var(--cr-secondary)",
        }}
      >
        {label}
      </abbr>
      {anchorRect &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: "fixed",
              zIndex: 10020,
              top: tooltipTop,
              left: tooltipLeft,
              width: tooltipWidth,
              maxWidth: "calc(100vw - 16px)",
              boxSizing: "border-box",
              pointerEvents: "none",
              border: "1px solid var(--cr-secondary)",
              borderRadius: "7px",
              background: "var(--cr-surface)",
              boxShadow: "var(--cr-shadow-lg)",
              padding: "9px 11px",
              color: "var(--cr-foreground-secondary)",
              fontSize: "11px",
              lineHeight: 1.45,
            }}
          >
            <div
              style={{
                color: "var(--cr-secondary)",
                fontWeight: 800,
                marginBottom: "3px",
              }}
            >
              {label}
            </div>
            <div>{help}</div>
          </div>,
          document.body,
        )}
    </>
  );
}

function getVariantResult(
  evaluationCase: any,
  variantKey: string,
  baselineVariantKey: string,
  primaryCandidateVariantKey: string | null,
) {
  if (
    evaluationCase?.resultsByVariant &&
    variantKey in evaluationCase.resultsByVariant
  ) {
    return evaluationCase.resultsByVariant[variantKey];
  }
  if (variantKey === baselineVariantKey)
    return evaluationCase?.baselineResult ?? null;
  if (variantKey === primaryCandidateVariantKey)
    return evaluationCase?.candidateResult ?? null;
  return null;
}

function getVariantDelta(
  evaluationCase: any,
  variantKey: string,
  primaryCandidateVariantKey: string | null,
) {
  if (
    evaluationCase?.deltasByVariant &&
    variantKey in evaluationCase.deltasByVariant
  ) {
    return evaluationCase.deltasByVariant[variantKey];
  }
  if (variantKey === primaryCandidateVariantKey)
    return evaluationCase?.delta ?? null;
  return null;
}

function getVariantAssessment(
  evaluationCase: any,
  variantKey: string,
  primaryCandidateVariantKey: string | null,
) {
  if (
    evaluationCase?.changeAssessmentsByVariant &&
    variantKey in evaluationCase.changeAssessmentsByVariant
  ) {
    return evaluationCase.changeAssessmentsByVariant[variantKey];
  }
  if (variantKey === primaryCandidateVariantKey) {
    return evaluationCase?.changeAssessment ?? null;
  }
  return null;
}

function getBudgetPriceImpact(result: any) {
  const impact = result?.output?.diagnostics?.budgetEfficiencyModifier;
  if (!impact) return null;
  return {
    sourcePrice: impact.sourcePrice == null ? null : Number(impact.sourcePrice),
    candidatePrice:
      impact.candidatePrice == null ? null : Number(impact.candidatePrice),
    savings: Number(impact.savings),
    priceSource: impact.priceSource,
  };
}

function BudgetPriceImpact({
  result,
  compact = false,
}: {
  result: any;
  compact?: boolean;
}) {
  const impact = getBudgetPriceImpact(result);
  if (!impact) return null;
  const money = (value: number | null) =>
    value !== null && Number.isFinite(value) ? `$${value.toFixed(2)}` : "—";
  const pricesAvailable =
    impact.sourcePrice !== null && impact.candidatePrice !== null;
  const savingsColor =
    impact.savings > 0
      ? "var(--cr-success)"
      : impact.savings < 0
        ? "var(--cr-danger)"
        : "var(--cr-foreground-muted)";

  return (
    <div
      title={`Source ${money(impact.sourcePrice)}; candidate ${money(impact.candidatePrice)}; savings ${money(impact.savings)}${impact.priceSource === "configured_test_price" ? "; configured test prices" : ""}`}
      style={{
        marginTop: compact ? "3px" : "8px",
        color: "var(--cr-foreground-secondary)",
        fontSize: compact ? "9px" : "11px",
        whiteSpace: compact ? "nowrap" : "normal",
      }}
    >
      {money(impact.sourcePrice)} → {money(impact.candidatePrice)} ·{" "}
      {pricesAvailable ? (
        <span style={{ color: savingsColor, fontWeight: 700 }}>
          {impact.savings >= 0 ? "save" : "costs"}{" "}
          {money(Math.abs(impact.savings))}
        </span>
      ) : (
        <span style={{ color: "var(--cr-warning)", fontWeight: 700 }}>
          price unavailable
        </span>
      )}
      {!compact && impact.priceSource === "configured_test_price" && (
        <span style={{ color: "var(--cr-foreground-muted)" }}>
          {" "}
          · test prices
        </span>
      )}
    </div>
  );
}

function getAllCaseDeltas(evaluationCase: any): any[] {
  const keyedDeltas = Object.values(evaluationCase?.deltasByVariant ?? {});
  return keyedDeltas.length > 0
    ? keyedDeltas
    : evaluationCase?.delta
      ? [evaluationCase.delta]
      : [];
}

function getMissingInputDetails(
  evaluationCase: any,
  variantKeys: string[],
  baselineVariantKey: string,
  primaryCandidateVariantKey: string | null,
  standalone = false,
): MissingInputDetail[] {
  const details = variantKeys
    .map((variantKey) => ({
      scope: standalone
        ? "Result"
        : variantKey === baselineVariantKey
          ? "Baseline"
          : "Candidate",
      variantName: variantKey,
      result: getVariantResult(
        evaluationCase,
        variantKey,
        baselineVariantKey,
        primaryCandidateVariantKey,
      ),
    }))
    .filter(
      ({ result }) =>
        result?.status === "INPUT_MISSING" ||
        result?.errorCode === "INPUT_MISSING" ||
        result?.errorCode === "PAIR_NOT_SCORED",
    )
    .map(({ scope, result }) => ({
      scope,
      code: result?.errorCode ?? null,
      message:
        result?.errorMessage ??
        (result?.errorCode === "PAIR_NOT_SCORED"
          ? "The source-to-candidate pair could not be scored."
          : "The required scoring input was not recorded for this result."),
    }));

  if (
    details.length === 0 &&
    getAllCaseDeltas(evaluationCase).some(
      (delta) => delta?.verdict === "input_missing",
    )
  ) {
    return [
      {
        scope: "Input",
        code: null,
        message:
          "Missing-input details were not recorded for this older run. Re-run it to capture the exact prerequisite.",
      },
    ];
  }

  return details;
}

function getRankingContext(result: any): RankingContextPreview | null {
  const context = result?.output?.diagnostics?.rankingContext;
  if (
    context?.schemaVersion !== "evaluation-ranking-context-v3" ||
    !Array.isArray(context.candidates)
  ) {
    return null;
  }
  return context as RankingContextPreview;
}

function RankPreviewPortal({
  result,
  anchorRect,
  accentColor,
  onMouseEnter,
  onMouseLeave,
}: {
  result: any;
  anchorRect: DOMRect;
  accentColor: string;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}) {
  const context = getRankingContext(result);
  const width = 420;
  const viewportPadding = 8;
  const maxHeight = Math.min(480, window.innerHeight - viewportPadding * 2);

  let left = anchorRect.left;
  if (left + width > window.innerWidth - viewportPadding) {
    left = anchorRect.right - width;
  }
  left = Math.max(viewportPadding, left);

  let top = anchorRect.bottom + 8;
  if (top + maxHeight > window.innerHeight - viewportPadding) {
    top = Math.max(viewportPadding, anchorRect.top - maxHeight - 8);
  }

  return createPortal(
    <div
      role="tooltip"
      style={{
        position: "fixed",
        zIndex: 10000,
        top,
        left,
        width,
        maxWidth: `calc(100vw - ${viewportPadding * 2}px)`,
        maxHeight,
        overflow: "hidden",
        pointerEvents: "auto",
        border: `1px solid ${accentColor}`,
        borderRadius: "8px",
        background: "var(--cr-surface)",
        boxShadow: "0 14px 40px rgba(0, 0, 0, 0.7)",
        color: "var(--cr-foreground)",
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div
        style={{
          padding: "10px 12px",
          borderBottom: "1px solid var(--cr-border)",
        }}
      >
        <div style={{ color: accentColor, fontWeight: 700, fontSize: "12px" }}>
          {result.variantKey ?? "Strategy"} ranking
        </div>
        <div
          style={{
            marginTop: "3px",
            color: "var(--cr-foreground-secondary)",
            fontSize: "11px",
          }}
        >
          This pair is rank #{result.rank} of{" "}
          {result.eligibleCandidateCount ?? "?"} eligible candidates.
        </div>
      </div>

      {!context ? (
        <div
          style={{
            padding: "12px",
            color: "var(--cr-foreground-muted)",
            fontSize: "11px",
            lineHeight: 1.5,
          }}
        >
          The expanded ranking window was not captured for this run. Re-run the
          comparison in Ranking mode to enable this preview.
        </div>
      ) : context.candidates.length === 0 ? (
        <div
          style={{
            padding: "12px",
            color: "var(--cr-success)",
            fontSize: "11px",
          }}
        >
          No ranked cards were captured.
        </div>
      ) : (
        <>
          <div
            style={{
              padding: "7px 12px",
              color: "var(--cr-foreground-muted)",
              fontSize: "10px",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            Ranks {context.windowStartRank}–{context.windowEndRank} of{" "}
            {context.eligibleCandidateCount}
          </div>
          <div style={{ maxHeight: maxHeight - 115, overflowY: "auto" }}>
            {context.candidates.map((candidate) => (
              <div
                key={`${candidate.rank}-${candidate.candidateOracleId}`}
                style={{
                  display: "grid",
                  gridTemplateColumns: "42px minmax(0, 1fr) 58px",
                  gap: "8px",
                  alignItems: "center",
                  padding: "5px 12px",
                  borderTop: "1px solid var(--cr-border)",
                  fontSize: "11px",
                  background: candidate.isTarget
                    ? `${accentColor}18`
                    : "transparent",
                }}
              >
                <span
                  style={{
                    color: candidate.isTarget
                      ? accentColor
                      : "var(--cr-foreground-muted)",
                    fontWeight: candidate.isTarget ? 800 : 400,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  #{candidate.rank}
                </span>
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  <CardHoverPreview
                    name={candidate.candidateName}
                    previewZIndex={10001}
                  >
                    <span
                      style={{
                        color: candidate.isTarget
                          ? accentColor
                          : "var(--cr-foreground)",
                        cursor: "help",
                        textDecoration: "underline dotted",
                        textUnderlineOffset: "3px",
                      }}
                    >
                      {candidate.candidateName}
                    </span>
                  </CardHoverPreview>
                  {candidate.isTarget && (
                    <span
                      style={{
                        marginLeft: "6px",
                        color: accentColor,
                        fontSize: "9px",
                        fontWeight: 800,
                      }}
                    >
                      MATCH
                    </span>
                  )}
                  <span
                    style={{
                      marginLeft: "6px",
                      color: "var(--cr-foreground-muted)",
                      fontSize: "9px",
                    }}
                  >
                    {candidate.classification}
                  </span>
                </span>
                <span
                  style={{
                    textAlign: "right",
                    color: "var(--cr-foreground-secondary)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {candidate.score.toFixed(0)} pts
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}

function RankHoverPreview({
  result,
  accentColor,
  compact = false,
}: {
  result: any;
  accentColor: string;
  compact?: boolean;
}) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  if (result?.score === null || result?.score === undefined) {
    return <>N/A</>;
  }

  const scoreLabel = `${result.score.toFixed(0)} pts`;
  if (result.rank === null || result.rank === undefined) {
    return (
      <>
        {compact
          ? `${result.score.toFixed(0)} · #-`
          : `${scoreLabel} (Rank #-)`}
      </>
    );
  }

  const showPreview = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (triggerRef.current) {
      setAnchorRect(triggerRef.current.getBoundingClientRect());
    }
  };

  const hidePreview = () => {
    if (closeTimerRef.current !== null)
      window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setAnchorRect(null);
      closeTimerRef.current = null;
    }, 120);
  };

  return (
    <>
      <span
        ref={triggerRef}
        tabIndex={0}
        aria-label={`${scoreLabel}, rank ${result.rank}. Hover for candidates ranked above.`}
        onMouseEnter={showPreview}
        onMouseLeave={hidePreview}
        onFocus={showPreview}
        onBlur={() => setAnchorRect(null)}
        onClick={(event) => event.stopPropagation()}
        style={{
          display: "inline-block",
          cursor: "help",
          textDecoration: "underline",
          textDecorationStyle: "dotted",
          textUnderlineOffset: "3px",
          outlineColor: accentColor,
        }}
      >
        {compact
          ? `${result.score.toFixed(0)} · #${result.rank}`
          : `${scoreLabel} (Rank #${result.rank})`}
      </span>
      {anchorRect && (
        <RankPreviewPortal
          result={result}
          anchorRect={anchorRect}
          accentColor={accentColor}
          onMouseEnter={showPreview}
          onMouseLeave={hidePreview}
        />
      )}
    </>
  );
}

function cardImageUrl(
  name: string,
  version: "small" | "normal" = "small",
): string {
  return `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}&format=image&version=${version}`;
}

function RankingCards({
  result,
  accentColor,
  filter,
}: {
  result: any;
  accentColor: string;
  filter: string;
}) {
  if (result?.rank === null || result?.rank === undefined) return null;

  const context = getRankingContext(result);
  if (!context) {
    return (
      <div
        style={{
          marginBottom: "12px",
          color: "var(--cr-foreground-muted)",
          fontSize: "11px",
        }}
      >
        The expanded ranking window was not captured for this older run. Re-run
        in Ranking mode to populate it.
      </div>
    );
  }

  const normalizedFilter = filter.trim().toLowerCase();
  const cards = normalizedFilter
    ? context.candidates.filter((card) =>
        [
          card.candidateName,
          card.classification,
          String(card.rank),
          card.isTarget ? "match current" : "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedFilter),
      )
    : context.candidates;

  return (
    <div style={{ marginBottom: "14px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "8px",
          alignItems: "baseline",
          marginBottom: "7px",
        }}
      >
        <span style={{ color: "var(--cr-foreground-muted)", fontSize: "11px" }}>
          Ranking window
        </span>
        <span style={{ color: "var(--cr-foreground-muted)", fontSize: "10px" }}>
          {normalizedFilter
            ? `${cards.length} of ${context.candidates.length} shown • `
            : ""}
          Ranks {context.windowStartRank}–{context.windowEndRank} of{" "}
          {context.eligibleCandidateCount} • match #{result.rank}
        </span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(102px, 1fr))",
          gap: "8px",
          maxHeight: "560px",
          overflowY: "auto",
          overscrollBehavior: "contain",
          padding: "8px",
          border: "1px solid var(--cr-border)",
          borderRadius: "7px",
          background: "var(--cr-surface)",
        }}
      >
        {cards.length === 0 && (
          <div
            style={{
              gridColumn: "1 / -1",
              padding: "18px",
              textAlign: "center",
              color: "var(--cr-foreground-muted)",
              fontSize: "11px",
            }}
          >
            No ranked cards match “{filter.trim()}”.
          </div>
        )}
        {cards.map((card) => {
          const isCurrent = card.isTarget;
          return (
            <CardHoverPreview
              key={`${card.rank}-${card.candidateOracleId}`}
              name={card.candidateName}
              imageUrl={cardImageUrl(card.candidateName, "normal")}
              fallbackImageUrl={cardImageUrl(card.candidateName, "small")}
              as="div"
              style={{
                minWidth: 0,
                border: `1px solid ${isCurrent ? accentColor : "var(--cr-border)"}`,
                borderRadius: "7px",
                background: isCurrent
                  ? `${accentColor}12`
                  : "var(--cr-surface)",
                padding: "6px",
                boxShadow: isCurrent ? `0 0 0 1px ${accentColor}44` : "none",
              }}
            >
              <div
                style={{
                  position: "relative",
                  aspectRatio: "0.714",
                  overflow: "hidden",
                  borderRadius: "5px",
                  background: "var(--cr-surface-elevated)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cardImageUrl(card.candidateName)}
                  alt={card.candidateName}
                  loading="lazy"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
                <span
                  style={{
                    position: "absolute",
                    left: "5px",
                    top: "5px",
                    padding: "2px 5px",
                    borderRadius: "4px",
                    background: "rgba(2, 6, 23, 0.9)",
                    color: isCurrent ? accentColor : "var(--cr-foreground)",
                    fontSize: "10px",
                    fontWeight: 800,
                  }}
                >
                  #{card.rank}
                </span>
                {isCurrent && (
                  <span
                    style={{
                      position: "absolute",
                      right: "5px",
                      top: "5px",
                      padding: "2px 4px",
                      borderRadius: "4px",
                      background: accentColor,
                      color: "var(--cr-surface)",
                      fontSize: "8px",
                      fontWeight: 800,
                    }}
                  >
                    CURRENT
                  </span>
                )}
              </div>
              <div
                title={card.candidateName}
                style={{
                  marginTop: "5px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  color: isCurrent ? accentColor : "var(--cr-foreground)",
                  fontSize: "10px",
                  fontWeight: 700,
                }}
              >
                {card.candidateName}
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "4px",
                  marginTop: "2px",
                  color: "var(--cr-foreground-muted)",
                  fontSize: "9px",
                }}
              >
                <span>{card.score?.toFixed?.(0) ?? card.score} pts</span>
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {card.classification}
                </span>
              </div>
            </CardHoverPreview>
          );
        })}
      </div>
    </div>
  );
}

function AutomaticDeckReplacementPlan({ result }: { result: any }) {
  const plan = result?.output?.diagnostics?.automaticDeckReplacement;
  if (!plan || !Array.isArray(plan.suggestions)) return null;

  return (
    <div
      style={{
        marginBottom: "12px",
        border: `1px solid ${plan.validation?.passed ? "var(--cr-success)" : "var(--cr-warning)"}`,
        borderRadius: "7px",
        background: plan.validation?.passed
          ? "var(--cr-primary-subtle)"
          : "var(--cr-primary-subtle)",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "9px 10px",
          borderBottom: "1px solid var(--cr-border)",
        }}
      >
        <div
          style={{
            color: "var(--cr-foreground)",
            fontSize: "11px",
            fontWeight: 800,
          }}
        >
          Suggested deck changes
        </div>
        <div
          style={{
            marginTop: "3px",
            color: "var(--cr-foreground-secondary)",
            fontSize: "10px",
            lineHeight: 1.4,
          }}
        >
          {plan.requestedChange} · {plan.suggestions.length} of{" "}
          {plan.requestedChanges} selected
        </div>
        {plan.deckImprovement && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "7px",
              flexWrap: "wrap",
              marginTop: "7px",
              fontSize: "10px",
            }}
          >
            <span
              style={{
                padding: "2px 6px",
                borderRadius: "999px",
                background: plan.deckImprovement.improved
                  ? "var(--cr-success)"
                  : "var(--cr-warning)",
                color: "var(--cr-surface)",
                fontWeight: 800,
              }}
            >
              {plan.deckImprovement.marker === "DECK_IMPROVED"
                ? "DECK IMPROVED"
                : "NO MEASURABLE IMPROVEMENT"}
            </span>
            <span style={{ color: "var(--cr-foreground-secondary)" }}>
              Strength {Number(plan.deckImprovement.scoreBefore).toFixed(2)} →{" "}
              {Number(plan.deckImprovement.scoreAfter).toFixed(2)} (
              {Number(plan.deckImprovement.scoreDelta) >= 0 ? "+" : ""}
              {Number(plan.deckImprovement.scoreDelta).toFixed(2)}) · EDH{" "}
              {plan.deckImprovement.edhPowerLevelBefore} →{" "}
              {plan.deckImprovement.edhPowerLevelAfter}
            </span>
          </div>
        )}
      </div>
      {plan.suggestions.map((suggestion: any) => (
        <div
          key={`${suggestion.sourceOracleId}-${suggestion.candidateOracleId}`}
          style={{
            display: "grid",
            gridTemplateColumns: "24px minmax(0, 1fr) 54px",
            gap: "7px",
            alignItems: "start",
            padding: "8px 10px",
            borderTop: "1px solid rgba(51, 65, 85, 0.75)",
            fontSize: "11px",
          }}
        >
          <span style={{ color: "var(--cr-foreground-muted)" }}>
            #{suggestion.rank}
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ color: "var(--cr-foreground)", fontWeight: 700 }}>
              <CardHoverPreview name={suggestion.sourceName}>
                <span style={{ textDecoration: "underline dotted" }}>
                  {suggestion.sourceName}
                </span>
              </CardHoverPreview>{" "}
              <span style={{ color: "var(--cr-foreground-muted)" }}>→</span>{" "}
              <CardHoverPreview name={suggestion.candidateName}>
                <span
                  style={{
                    color: "var(--cr-secondary)",
                    textDecoration: "underline dotted",
                  }}
                >
                  {suggestion.candidateName}
                </span>
              </CardHoverPreview>
            </div>
            <div
              style={{
                marginTop: "3px",
                color: "var(--cr-foreground-muted)",
                fontSize: "9px",
                lineHeight: 1.4,
              }}
            >
              {suggestion.reason}
              {suggestion.modifierContribution > 0
                ? ` Requested-change contribution +${suggestion.modifierContribution}.`
                : ""}
              {Number.isFinite(Number(suggestion.deckStrengthDelta))
                ? ` Projected deck-strength ${Number(suggestion.deckStrengthDelta) >= 0 ? "+" : ""}${Number(suggestion.deckStrengthDelta).toFixed(2)}.`
                : ""}
            </div>
          </div>
          <span
            style={{
              color: "var(--cr-foreground-secondary)",
              textAlign: "right",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {Number(suggestion.score).toFixed(0)} pts
          </span>
        </div>
      ))}
    </div>
  );
}

function StrategyResultDetail({
  title,
  variantName,
  result,
  accentColor,
  rankingCardFilter,
}: {
  title: string;
  variantName?: string;
  result: any;
  accentColor: string;
  rankingCardFilter: string;
}) {
  return (
    <section
      style={{
        background: "var(--cr-surface-elevated)",
        border: "1px solid var(--cr-border)",
        borderRadius: "8px",
        padding: "14px",
      }}
    >
      <div
        style={{ color: accentColor, fontWeight: 700, marginBottom: "10px" }}
      >
        {title}
        {variantName ? (
          <>
            {" "}
            — <CompactVariantName name={variantName} />
          </>
        ) : (
          ""
        )}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "8px",
          fontSize: "12px",
          marginBottom: "10px",
        }}
      >
        <div>
          <span style={{ color: "var(--cr-foreground-muted)" }}>
            Classification
          </span>
          <div style={{ marginTop: "2px", fontWeight: 700 }}>
            {result?.classification ?? "N/A"}
          </div>
        </div>
        <div>
          <span style={{ color: "var(--cr-foreground-muted)" }}>
            Confidence
          </span>
          <div style={{ marginTop: "2px", fontWeight: 700 }}>
            {result?.confidence != null
              ? `${(result.confidence * 100).toFixed(0)}%`
              : "N/A"}
          </div>
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <span style={{ color: "var(--cr-foreground-muted)" }}>
            Score and rank
          </span>
          <div style={{ marginTop: "2px" }}>
            <RankHoverPreview result={result} accentColor={accentColor} />
          </div>
          <BudgetPriceImpact result={result} />
        </div>
      </div>

      <AutomaticDeckReplacementPlan result={result} />

      <RankingCards
        result={result}
        accentColor={accentColor}
        filter={rankingCardFilter}
      />

      <div style={{ fontSize: "12px", lineHeight: 1.55 }}>
        <div
          style={{ color: "var(--cr-foreground-muted)", marginBottom: "3px" }}
        >
          Primary reason
        </div>
        <div>
          {result?.output?.reason?.primary ?? result?.errorMessage ?? "N/A"}
        </div>
      </div>

      {result?.output?.reason?.tradeoffs?.length > 0 && (
        <div style={{ marginTop: "10px", fontSize: "11px" }}>
          <div
            style={{ color: "var(--cr-foreground-muted)", marginBottom: "3px" }}
          >
            Tradeoffs
          </div>
          {result.output.reason.tradeoffs.map(
            (tradeoff: string, index: number) => (
              <div
                key={`${tradeoff}-${index}`}
                style={{ color: "var(--cr-warning)", marginTop: "2px" }}
              >
                • {tradeoff}
              </div>
            ),
          )}
        </div>
      )}

      {result?.output?.components?.length > 0 && (
        <div style={{ marginTop: "12px" }}>
          <div
            style={{
              color: "var(--cr-foreground-muted)",
              fontSize: "11px",
              marginBottom: "5px",
            }}
          >
            Score components
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {result.output.components.map((component: any, index: number) => (
              <div
                key={`${component.key}-${index}`}
                style={{
                  background: "var(--cr-surface)",
                  border: "1px solid var(--cr-border)",
                  borderRadius: "5px",
                  padding: "7px 8px",
                  fontSize: "11px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "8px",
                  }}
                >
                  <strong style={{ color: "var(--cr-foreground-secondary)" }}>
                    {component.key}
                  </strong>
                  <span
                    style={{
                      color:
                        component.contribution >= 0
                          ? "var(--cr-success)"
                          : "var(--cr-danger)",
                    }}
                  >
                    {component.contribution >= 0 ? "+" : ""}
                    {component.contribution}
                  </span>
                </div>
                <div
                  style={{
                    color: "var(--cr-foreground-muted)",
                    marginTop: "3px",
                    lineHeight: 1.45,
                  }}
                >
                  {component.explanation}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function DeckContextCardPicker({
  cards,
  onChange,
  savedDecks,
  savedDecksLoading,
  savedDecksError,
  selectedSavedDeckId,
  onSelectedSavedDeckIdChange,
  onRefreshSavedDecks,
}: {
  cards: BiasCard[];
  onChange: (cards: BiasCard[]) => void;
  savedDecks: CoreRecDeck[];
  savedDecksLoading: boolean;
  savedDecksError: string | null;
  selectedSavedDeckId: string;
  onSelectedSavedDeckIdChange: (deckId: string) => void;
  onRefreshSavedDecks: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BiasCard[]>([]);
  const [searching, setSearching] = useState(false);
  const [deckText, setDeckText] = useState("");
  const [importingDeck, setImportingDeck] = useState(false);
  const [deckImportMessage, setDeckImportMessage] = useState<string | null>(
    null,
  );

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(
          `/api/cards?q=${encodeURIComponent(trimmed)}&limit=12`,
          { cache: "no-store", signal: controller.signal },
        );
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error ?? `HTTP ${response.status}`);
        const selectedIds = new Set(cards.map((card) => card.oracleId));
        setResults(
          (body.cards ?? []).filter(
            (card: BiasCard) => !selectedIds.has(card.oracleId),
          ),
        );
      } catch (error: any) {
        if (error?.name !== "AbortError") setResults([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, cards]);

  const addCard = (card: BiasCard) => {
    if (!cards.some((selected) => selected.oracleId === card.oracleId)) {
      onChange([...cards, { ...card, quantity: 1 }]);
    }
    setQuery("");
    setResults([]);
  };

  const selectSavedDeck = (deckId: string) => {
    onSelectedSavedDeckIdChange(deckId);
    if (!deckId) return;
    const deck = savedDecks.find((savedDeck) => savedDeck.id === deckId);
    if (!deck) return;
    onChange(deck.cards.map((card) => ({ ...card })));
    setDeckText("");
    setDeckImportMessage(
      deck.missingCardCount > 0
        ? `Loaded ${deck.resolvedCardCount} of ${deck.cardCount} mainboard cards from ${deck.name}; ${deck.missingCardCount} could not be matched to an Oracle card.`
        : `Loaded ${deck.cardCount} mainboard cards from ${deck.name}.`,
    );
  };

  const importDeck = async () => {
    const includedLines: string[] = [];
    let includeSection = true;
    for (const rawLine of deckText.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (/^(sideboard|maybeboard|considering)$/i.test(line)) {
        includeSection = false;
        continue;
      }
      if (/^(deck|mainboard|commander|commanders|companion)$/i.test(line)) {
        includeSection = true;
        continue;
      }
      if (includeSection) includedLines.push(rawLine);
    }
    const entries = parseCardList(includedLines.join("\n"));
    if (entries.length === 0) {
      setDeckImportMessage("Paste at least one main-deck card first.");
      return;
    }

    setImportingDeck(true);
    setDeckImportMessage(null);
    try {
      const response = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: entries.map((entry) => ({
            name: entry.name,
            quantity: entry.quantity,
          })),
        }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.error ?? `HTTP ${response.status}`);
      onChange(body.cards ?? []);
      const unresolved = body.unresolved ?? [];
      setDeckImportMessage(
        unresolved.length > 0
          ? `Loaded ${body.cards?.length ?? 0} unique cards. Could not resolve: ${unresolved.slice(0, 6).join(", ")}${unresolved.length > 6 ? ` and ${unresolved.length - 6} more` : ""}.`
          : `Loaded ${body.cards?.length ?? 0} unique cards from the deck.`,
      );
    } catch (error: any) {
      setDeckImportMessage(error.message ?? "Could not import the deck.");
    } finally {
      setImportingDeck(false);
    }
  };

  const totalCards = cards.reduce(
    (total, card) => total + Math.max(1, card.quantity ?? 1),
    0,
  );

  return (
    <div
      style={{
        marginTop: "10px",
        background: "var(--cr-surface)",
        border: "1px solid var(--cr-border)",
        borderRadius: "5px",
        padding: "9px",
      }}
    >
      <div
        style={{
          color: "var(--cr-secondary)",
          fontSize: "11px",
          fontWeight: 700,
          marginBottom: "4px",
        }}
      >
        Deck context
      </div>
      <div
        style={{
          color: "var(--cr-foreground-muted)",
          fontSize: "10px",
          lineHeight: 1.4,
          marginBottom: "7px",
        }}
      >
        Choose a ready-to-use deck, paste a main deck, or add cards
        individually. The selected cards provide mana-curve, color, effect,
        archetype, typal, and synergy context. Sideboard and maybeboard sections
        are ignored.
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          marginBottom: "7px",
        }}
      >
        <select
          aria-label="Choose a deck for synergy context"
          value={selectedSavedDeckId}
          onChange={(event) => selectSavedDeck(event.target.value)}
          disabled={savedDecksLoading}
          style={{
            flex: 1,
            minWidth: 0,
            background: "var(--cr-surface-elevated)",
            color: "var(--cr-foreground)",
            border: "1px solid var(--cr-border-strong)",
            borderRadius: "4px",
            padding: "6px 8px",
            fontSize: "10px",
          }}
        >
          <option value="">
            {savedDecksLoading
              ? "Loading decks…"
              : savedDecks.length === 0
                ? "No decks available"
                : "Choose a deck…"}
          </option>
          {savedDecks.map((deck) => (
            <option key={deck.id} value={deck.id}>
              {deck.name} ({deck.cardCount} cards)
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={onRefreshSavedDecks}
          disabled={savedDecksLoading}
          style={{
            border: "1px solid var(--cr-border-strong)",
            borderRadius: "4px",
            background: "var(--cr-surface-elevated)",
            color: "var(--cr-foreground-secondary)",
            padding: "5px 7px",
            fontSize: "9px",
            cursor: savedDecksLoading ? "wait" : "pointer",
          }}
        >
          Refresh
        </button>
      </div>
      {savedDecksError && (
        <div
          style={{
            color: "var(--cr-warning)",
            fontSize: "9px",
            lineHeight: 1.35,
            marginBottom: "7px",
          }}
        >
          {savedDecksError}
        </div>
      )}

      <textarea
        aria-label="Paste deck list for synergy context"
        value={deckText}
        onChange={(event) => setDeckText(event.target.value)}
        placeholder={"4 Lightning Bolt\n2 Monastery Swiftspear\n1 Sol Ring"}
        rows={5}
        style={{
          width: "100%",
          boxSizing: "border-box",
          resize: "vertical",
          background: "var(--cr-surface-elevated)",
          color: "var(--cr-foreground)",
          border: "1px solid var(--cr-border-strong)",
          borderRadius: "4px",
          padding: "6px 8px",
          fontSize: "10px",
          lineHeight: 1.4,
        }}
      />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          margin: "6px 0 8px",
        }}
      >
        <button
          type="button"
          onClick={importDeck}
          disabled={importingDeck || !deckText.trim()}
          style={{
            border: 0,
            borderRadius: "4px",
            background: deckText.trim()
              ? "var(--cr-secondary)"
              : "var(--cr-border)",
            color: "#fff",
            padding: "5px 8px",
            fontSize: "10px",
            fontWeight: 700,
            cursor: importingDeck
              ? "wait"
              : deckText.trim()
                ? "pointer"
                : "not-allowed",
          }}
        >
          {importingDeck ? "Resolving…" : "Load deck"}
        </button>
        {cards.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            style={{
              border: 0,
              background: "transparent",
              color: "var(--cr-foreground-muted)",
              padding: 0,
              fontSize: "9px",
              cursor: "pointer",
            }}
          >
            Clear deck
          </button>
        )}
      </div>
      {deckImportMessage && (
        <div
          style={{
            color: "var(--cr-foreground-muted)",
            fontSize: "9px",
            lineHeight: 1.35,
            marginBottom: "7px",
          }}
        >
          {deckImportMessage}
        </div>
      )}

      {cards.length > 0 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "5px",
            marginBottom: "7px",
          }}
        >
          {cards.map((card) => (
            <span
              key={card.oracleId}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                maxWidth: "100%",
                border: "1px solid var(--cr-border-strong)",
                borderRadius: "999px",
                background: "var(--cr-surface-elevated)",
                padding: "3px 7px",
                color: "var(--cr-foreground)",
                fontSize: "10px",
              }}
            >
              <input
                aria-label={`Quantity for ${card.name}`}
                type="number"
                min="1"
                max="99"
                value={card.quantity ?? 1}
                onChange={(event) =>
                  onChange(
                    cards.map((selected) =>
                      selected.oracleId === card.oracleId
                        ? {
                            ...selected,
                            quantity: Math.max(
                              1,
                              Math.min(99, Number(event.target.value) || 1),
                            ),
                          }
                        : selected,
                    ),
                  )
                }
                style={{
                  width: "31px",
                  border: 0,
                  background: "transparent",
                  color: "var(--cr-primary)",
                  padding: 0,
                  fontSize: "9px",
                }}
              />
              <span
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {card.name}
              </span>
              <button
                type="button"
                aria-label={`Remove ${card.name} from deck synergy context`}
                onClick={() =>
                  onChange(
                    cards.filter(
                      (selected) => selected.oracleId !== card.oracleId,
                    ),
                  )
                }
                style={{
                  border: 0,
                  background: "transparent",
                  color: "var(--cr-foreground-muted)",
                  cursor: "pointer",
                  padding: 0,
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div style={{ position: "relative" }}>
        <input
          aria-label="Search cards to add to the deck synergy context"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search cards to add…"
          style={{
            width: "100%",
            boxSizing: "border-box",
            background: "var(--cr-surface-elevated)",
            color: "var(--cr-foreground)",
            border: "1px solid var(--cr-border-strong)",
            borderRadius: "4px",
            padding: "6px 8px",
            fontSize: "11px",
          }}
        />
        {(searching || results.length > 0) && (
          <div
            style={{
              position: "absolute",
              zIndex: 20,
              top: "calc(100% + 4px)",
              left: 0,
              right: 0,
              maxHeight: "230px",
              overflowY: "auto",
              border: "1px solid var(--cr-border-strong)",
              borderRadius: "5px",
              background: "var(--cr-surface)",
              boxShadow: "var(--cr-shadow-lg)",
            }}
          >
            {searching ? (
              <div
                style={{
                  padding: "8px",
                  color: "var(--cr-foreground-muted)",
                  fontSize: "10px",
                }}
              >
                Searching local cards…
              </div>
            ) : (
              results.map((card) => (
                <button
                  key={card.oracleId}
                  type="button"
                  onClick={() => addCard(card)}
                  style={{
                    display: "block",
                    width: "100%",
                    border: 0,
                    borderBottom: "1px solid var(--cr-border)",
                    background: "transparent",
                    color: "var(--cr-foreground)",
                    cursor: "pointer",
                    padding: "7px 8px",
                    textAlign: "left",
                  }}
                >
                  <div style={{ fontSize: "11px", fontWeight: 650 }}>
                    {card.name}
                  </div>
                  {card.typeLine && (
                    <div
                      style={{
                        marginTop: "2px",
                        color: "var(--cr-foreground-muted)",
                        fontSize: "9px",
                      }}
                    >
                      {card.typeLine}
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        )}
      </div>
      <div
        style={{
          marginTop: "5px",
          color: "var(--cr-foreground-muted)",
          fontSize: "9px",
        }}
      >
        {cards.length === 0
          ? "No deck loaded."
          : `${totalCards} cards across ${cards.length} unique card${cards.length === 1 ? "" : "s"}.`}
      </div>
    </div>
  );
}

function ValidationDatasetTypeahead({
  value,
  datasets,
  onChange,
}: {
  value: string;
  datasets: TrainingSetsMap;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const entries = useMemo(() => Object.entries(datasets), [datasets]);
  const selected = datasets[value];
  const normalizedQuery = query.trim().toLowerCase();
  const filteredEntries = useMemo(
    () =>
      normalizedQuery
        ? entries.filter(
            ([key, dataset]) =>
              key.toLowerCase().includes(normalizedQuery) ||
              dataset.label.toLowerCase().includes(normalizedQuery),
          )
        : entries,
    [entries, normalizedQuery],
  );

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <div
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
      style={{ position: "relative", width: "min(300px, 70vw)" }}
    >
      <button
        type="button"
        aria-label="Validation dataset"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        style={{
          width: "100%",
          height: "34px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          background: "var(--cr-surface-elevated)",
          color: "var(--cr-foreground)",
          border: "1px solid var(--cr-border)",
          borderRadius: "6px",
          padding: "0 10px",
          cursor: "pointer",
          fontSize: "12px",
          textAlign: "left",
        }}
      >
        <span
          style={{
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {selected?.label ?? "Choose validation set"}
        </span>
        <span
          aria-hidden="true"
          style={{ color: "var(--cr-foreground-muted)", fontSize: "10px" }}
        >
          {open ? "▲" : "▼"}
        </span>
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            zIndex: 80,
            top: "calc(100% + 5px)",
            right: 0,
            width: "340px",
            maxWidth: "calc(100vw - 48px)",
            overflow: "hidden",
            border: "1px solid var(--cr-border-strong)",
            borderRadius: "7px",
            background: "var(--cr-surface)",
            boxShadow: "0 14px 32px rgba(0,0,0,0.5)",
          }}
        >
          <div
            style={{
              padding: "8px",
              borderBottom: "1px solid var(--cr-border)",
            }}
          >
            <input
              autoFocus
              aria-label="Search validation datasets"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") close();
              }}
              placeholder="Search validation sets…"
              style={{
                boxSizing: "border-box",
                width: "100%",
                height: "32px",
                border: "1px solid var(--cr-border-strong)",
                borderRadius: "5px",
                background: "var(--cr-surface)",
                color: "var(--cr-foreground)",
                padding: "0 9px",
                fontSize: "12px",
                outline: "none",
              }}
            />
          </div>
          <div
            role="listbox"
            aria-label="Validation datasets"
            style={{
              maxHeight: "240px",
              overflowY: "auto",
              padding: "4px",
            }}
          >
            {filteredEntries.length === 0 ? (
              <div
                style={{
                  padding: "12px 10px",
                  color: "var(--cr-foreground-muted)",
                  fontSize: "11px",
                }}
              >
                No validation sets match “{query}”.
              </div>
            ) : (
              filteredEntries.map(([key, dataset]) => {
                const isSelected = key === value;
                return (
                  <button
                    key={key}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(key);
                      close();
                    }}
                    style={{
                      display: "flex",
                      width: "100%",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      border: 0,
                      borderRadius: "4px",
                      background: isSelected
                        ? "var(--cr-primary)"
                        : "transparent",
                      color: isSelected ? "#fff" : "var(--cr-foreground)",
                      padding: "7px 8px",
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <span
                      style={{
                        minWidth: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        fontSize: "11px",
                      }}
                    >
                      {dataset.label}
                    </span>
                    <span
                      style={{
                        flexShrink: 0,
                        color: isSelected
                          ? "var(--cr-secondary)"
                          : "var(--cr-foreground-muted)",
                        fontSize: "9px",
                      }}
                    >
                      {dataset.pairs.length} pairs
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ValidationPageClient({
  trainingSets,
}: {
  trainingSets: TrainingSetsMap;
}) {
  const [activeSet, setActiveSet] = useState<string>("set-1");
  const [availableTrainingSets, setAvailableTrainingSets] =
    useState<TrainingSetsMap>(trainingSets);
  const [datasetSnapshots, setDatasetSnapshots] = useState<Record<string, any>>(
    {},
  );
  const [showDatasetImporter, setShowDatasetImporter] = useState(false);
  const [uploadDatasetName, setUploadDatasetName] = useState("");
  const [uploadDatasetKey, setUploadDatasetKey] = useState("");
  const [uploadContent, setUploadContent] = useState("");
  const [uploadFileName, setUploadFileName] = useState<string | null>(null);
  const [uploadingDataset, setUploadingDataset] = useState(false);
  const [uploadDatasetError, setUploadDatasetError] = useState<string | null>(
    null,
  );
  const [datasetImportMessage, setDatasetImportMessage] = useState<
    string | null
  >(null);
  const [activeTab, setActiveTab] = useState<
    "overview" | "pairs" | "coverage" | "comparison" | "suites"
  >("comparison");

  // Strategy Comparison State
  const [strategies, setStrategies] = useState<StrategyDescriptor[]>([]);
  const [modifierStrategies, setModifierStrategies] = useState<
    StrategyDescriptor[]
  >([]);
  const [selectedStrategyKeys, setSelectedStrategyKeys] = useState<string[]>(
    [],
  );
  const [baselineKey, setBaselineKey] = useState<string>("");
  const [mode, setMode] = useState<"RANKING" | "PAIR_ONLY">("RANKING");
  const [scoreThreshold, setScoreThreshold] = useState<number>(60);
  const [rankThreshold, setRankThreshold] = useState<number>(10);
  const [forceRecompute, setForceRecompute] = useState<boolean>(false);
  const [variantConfigs, setVariantConfigs] = useState<Record<string, any>>({});
  const [variantModifierKeys, setVariantModifierKeys] = useState<
    Record<string, string[]>
  >({});
  const [variantModifierConfigs, setVariantModifierConfigs] = useState<
    Record<string, Record<string, any>>
  >({});
  const [abilitySynergyBiasCards, setAbilitySynergyBiasCards] = useState<
    BiasCard[]
  >([]);
  const [savedCoreRecDecks, setSavedCoreRecDecks] = useState<CoreRecDeck[]>([]);
  const [savedCoreRecDecksLoading, setSavedCoreRecDecksLoading] =
    useState(false);
  const [savedCoreRecDecksError, setSavedCoreRecDecksError] = useState<
    string | null
  >(null);
  const [selectedSavedCoreRecDeckId, setSelectedSavedCoreRecDeckId] =
    useState("");
  const [recommendedContextLoading, setRecommendedContextLoading] =
    useState(false);
  const [recommendedContextMessage, setRecommendedContextMessage] = useState<
    string | null
  >(null);
  const [suites, setSuites] = useState<EvaluationSuiteSummary[]>([]);
  const [suiteGroups, setSuiteGroups] = useState<EvaluationSuiteGroupSummary[]>(
    [],
  );
  const [suiteName, setSuiteName] = useState("");
  const [suiteDescription, setSuiteDescription] = useState("");
  const [suiteSaving, setSuiteSaving] = useState(false);
  const [suiteMessage, setSuiteMessage] = useState<string | null>(null);
  const [suiteError, setSuiteError] = useState<string | null>(null);
  const [suiteSaveDialogOpen, setSuiteSaveDialogOpen] = useState(false);
  const [runningSuiteId, setRunningSuiteId] = useState<string | null>(null);
  const [runningSuiteBatch, setRunningSuiteBatch] = useState<string | null>(
    null,
  );
  const [suiteBatchProgress, setSuiteBatchProgress] = useState<{
    submitted: number;
    total: number;
  } | null>(null);
  const [backgroundRun, setBackgroundRun] = useState<{
    id: string;
    suiteId?: string;
    suiteName: string;
  } | null>(null);
  const [historySuite, setHistorySuite] =
    useState<EvaluationSuiteSummary | null>(null);
  const [suiteRunHistory, setSuiteRunHistory] = useState<
    EvaluationSuiteRunSummary[]
  >([]);
  const [suiteRunHistoryLoading, setSuiteRunHistoryLoading] = useState(false);
  const [suiteRunHistoryError, setSuiteRunHistoryError] = useState<
    string | null
  >(null);
  const [suiteGroupFormOpen, setSuiteGroupFormOpen] = useState(false);
  const [editingSuiteGroupId, setEditingSuiteGroupId] = useState<string | null>(
    null,
  );
  const [suiteGroupName, setSuiteGroupName] = useState("");
  const [suiteGroupDescription, setSuiteGroupDescription] = useState("");
  const [suiteGroupSuiteIds, setSuiteGroupSuiteIds] = useState<string[]>([]);
  const [suiteGroupChildIds, setSuiteGroupChildIds] = useState<string[]>([]);
  const [suiteGroupSaving, setSuiteGroupSaving] = useState(false);

  // Sync / Prepare State
  const [syncStatus, setSyncStatus] = useState<
    "idle" | "syncing" | "done" | "error"
  >("idle");
  const [syncDetails, setSyncDetails] = useState<any>(null);
  const [prepareStatus, setPrepareStatus] = useState<
    "idle" | "preparing" | "queued" | "error"
  >("idle");
  const [prepareMessage, setPrepareMessage] = useState<string>("");
  const prepareDatasetRequestsRef = useRef<Map<string, Promise<void>>>(
    new Map(),
  );

  // Run State
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [runData, setRunData] = useState<any>(null);
  const [runCases, setRunCases] = useState<any[]>([]);
  const [caseVariantKeys, setCaseVariantKeys] = useState<{
    baseline: string;
    candidate: string | null;
    all: string[];
    candidates: string[];
  } | null>(null);
  const [runLoading, setRunLoading] = useState<boolean>(false);
  const [rerunningRunId, setRerunningRunId] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [newSetSourceName, setNewSetSourceName] = useState("");
  const [newSetCandidateName, setNewSetCandidateName] = useState("");
  const [confirmedSourceName, setConfirmedSourceName] = useState("");
  const [confirmedCandidateName, setConfirmedCandidateName] = useState("");
  const [advancedCardTarget, setAdvancedCardTarget] = useState<
    "source" | "candidate" | null
  >(null);
  const [newSetClassification, setNewSetClassification] =
    useState<Classification>("strict");
  const [newSetExpectedChange, setNewSetExpectedChange] =
    useState<ExpectedChange>("improved");
  const [setEditRunning, setSetEditRunning] = useState(false);
  const [batchEditRunning, setBatchEditRunning] = useState(false);
  const [selectedCaseIds, setSelectedCaseIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [batchClassification, setBatchClassification] =
    useState<Classification>("strict");
  const [datasetHistory, setDatasetHistory] = useState<DatasetHistoryEntry[]>(
    [],
  );
  const [datasetHistoryLoading, setDatasetHistoryLoading] = useState(false);
  const [undoRunning, setUndoRunning] = useState(false);
  const [removingCaseId, setRemovingCaseId] = useState<string | null>(null);
  const [setEditMessage, setSetEditMessage] = useState<string | null>(null);
  const [setEditError, setSetEditError] = useState<string | null>(null);

  // Filters for case comparison
  const [filterVerdict, setFilterVerdict] = useState<string>("all");
  const [filterLabel, setFilterLabel] = useState<string>("all");
  const [filterReason, setFilterReason] = useState<string>("all");
  const [filterSearch, setFilterSearch] = useState<string>("");
  const [selectedCase, setSelectedCase] = useState<any | null>(null);
  const [caseDrawerOpen, setCaseDrawerOpen] = useState(false);
  const [resultsDrawerOpen, setResultsDrawerOpen] = useState(false);
  const [runDetailsExpanded, setRunDetailsExpanded] = useState(false);
  const presentedRunIdRef = useRef<string | null>(null);
  const [rankingCardFilter, setRankingCardFilter] = useState("");

  const closeCaseDrawer = useCallback(() => {
    setCaseDrawerOpen(false);
  }, []);

  const openCaseDrawer = useCallback((evaluationCase: any) => {
    setSelectedCase(evaluationCase);
    setRankingCardFilter("");
    setCaseDrawerOpen(true);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (historySuite) {
        setHistorySuite(null);
      } else if (suiteSaveDialogOpen) {
        setSuiteSaveDialogOpen(false);
      } else if (caseDrawerOpen) {
        closeCaseDrawer();
      } else {
        setResultsDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [caseDrawerOpen, closeCaseDrawer, historySuite, suiteSaveDialogOpen]);

  useEffect(() => {
    if (!activeRunId || presentedRunIdRef.current === activeRunId) return;
    presentedRunIdRef.current = activeRunId;
    setRunDetailsExpanded(false);
    setResultsDrawerOpen(true);
  }, [activeRunId]);

  const currentSetData =
    availableTrainingSets[activeSet] ??
    Object.values(availableTrainingSets)[0]!;
  const allPairs = currentSetData?.pairs ?? [];

  useEffect(() => {
    let cancelled = false;
    fetch("/api/validation/datasets", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error ?? `HTTP ${response.status}`);
        return body;
      })
      .then((body) => {
        if (cancelled) return;
        const persistedSets: TrainingSetsMap = {};
        const snapshots: Record<string, any> = {};
        for (const dataset of (body.items ?? []) as PersistedDatasetSummary[]) {
          const key = dataset.external_key ?? `dataset-${dataset.id}`;
          snapshots[key] = {
            dataset_id: dataset.id,
            external_key: dataset.external_key,
            revision: dataset.revision,
            content_hash: dataset.content_hash,
            total_cases: dataset.total_cases,
            resolved_cases: dataset.cases.filter(
              (evaluationCase: any) =>
                evaluationCase.resolution_status === "RESOLVED",
            ).length,
            unresolved_cases: dataset.cases.filter(
              (evaluationCase: any) =>
                evaluationCase.resolution_status !== "RESOLVED",
            ).length,
          };
          persistedSets[key] = {
            ...persistedDatasetToTrainingSet(dataset),
            recommendedContextCards: trainingSets[key]?.recommendedContextCards,
          };
        }
        setAvailableTrainingSets((current) => ({
          ...current,
          ...persistedSets,
        }));
        setDatasetSnapshots((current) => ({ ...current, ...snapshots }));
      })
      .catch((datasetError) =>
        console.error(
          "Failed to load persisted validation datasets:",
          datasetError,
        ),
      );
    return () => {
      cancelled = true;
    };
  }, [trainingSets]);

  const loadSuites = useCallback(async () => {
    try {
      const [suiteResponse, groupResponse] = await Promise.all([
        fetch("/api/validation/suites", { cache: "no-store" }),
        fetch("/api/validation/suite-groups?compact=true", {
          cache: "no-store",
        }),
      ]);
      const [suiteBody, groupBody] = await Promise.all([
        suiteResponse.json(),
        groupResponse.json(),
      ]);
      if (!suiteResponse.ok)
        throw new Error(suiteBody.error ?? `HTTP ${suiteResponse.status}`);
      if (!groupResponse.ok)
        throw new Error(groupBody.error ?? `HTTP ${groupResponse.status}`);
      const loadedSuites: EvaluationSuiteSummary[] = suiteBody.items ?? [];
      const suitesById = new Map(
        loadedSuites.map((suite) => [suite.id, suite]),
      );
      const hydrateGroup = (group: any): EvaluationSuiteGroupSummary => ({
        ...group,
        direct_suites: (group.direct_suite_ids ?? [])
          .map((id: string) => suitesById.get(id))
          .filter(Boolean),
        suites: (group.suite_ids ?? [])
          .map((id: string) => suitesById.get(id))
          .filter(Boolean),
        children: (group.children ?? []).map(hydrateGroup),
      });
      const rootGroups = (groupBody.items ?? []).map(hydrateGroup);
      const allGroups: EvaluationSuiteGroupSummary[] = [];
      const collectGroups = (group: EvaluationSuiteGroupSummary) => {
        allGroups.push(group);
        group.children.forEach(collectGroups);
      };
      rootGroups.forEach(collectGroups);
      setSuites(loadedSuites);
      setSuiteGroups(allGroups);
    } catch (error) {
      console.error("Failed to load evaluation suites:", error);
    }
  }, []);

  useEffect(() => {
    loadSuites();
  }, [loadSuites]);

  const loadSavedCoreRecDecks = useCallback(async () => {
    setSavedCoreRecDecksLoading(true);
    setSavedCoreRecDecksError(null);
    try {
      const response = await fetch("/api/decks", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.error ?? `HTTP ${response.status}`);
      setSavedCoreRecDecks(body.items ?? []);
      setSelectedSavedCoreRecDeckId((current) =>
        current &&
        (body.items ?? []).some((deck: CoreRecDeck) => deck.id === current)
          ? current
          : "",
      );
    } catch (error: any) {
      setSavedCoreRecDecks([]);
      setSelectedSavedCoreRecDeckId("");
      setSavedCoreRecDecksError(error.message ?? "Could not load decks.");
    } finally {
      setSavedCoreRecDecksLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSavedCoreRecDecks();
  }, [loadSavedCoreRecDecks]);

  const loadRecommendedContext = useCallback(async () => {
    const names = currentSetData?.recommendedContextCards ?? [];
    if (names.length === 0) return;
    setRecommendedContextLoading(true);
    setRecommendedContextMessage(null);
    try {
      const response = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: names.map((name) => ({ name, quantity: 1 })),
        }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.error ?? `HTTP ${response.status}`);
      setAbilitySynergyBiasCards(body.cards ?? []);
      setSelectedSavedCoreRecDeckId("");
      const unresolved = body.unresolved ?? [];
      setRecommendedContextMessage(
        unresolved.length > 0
          ? `Loaded recommended context with unresolved cards: ${unresolved.join(", ")}.`
          : `Loaded recommended synergy context: ${names.join(", ")}.`,
      );
    } catch (error: any) {
      setRecommendedContextMessage(
        error.message ?? "Could not load the recommended synergy context.",
      );
    } finally {
      setRecommendedContextLoading(false);
    }
  }, [currentSetData]);

  useEffect(() => {
    setSyncDetails(datasetSnapshots[activeSet] ?? null);
    setSyncStatus(datasetSnapshots[activeSet] ? "done" : "idle");
    setPrepareStatus("idle");
    setPrepareMessage("");
  }, [activeSet, datasetSnapshots]);

  const handleDatasetFile = async (file: File | null) => {
    if (!file) return;
    setUploadDatasetError(null);
    try {
      setUploadContent(await file.text());
      setUploadFileName(file.name);
      if (!uploadDatasetName) {
        setUploadDatasetName(file.name.replace(/\.(csv|json|txt)$/i, ""));
      }
    } catch (fileError: any) {
      setUploadDatasetError(
        fileError.message ?? "Could not read the selected file.",
      );
    }
  };

  const handleImportDataset = async () => {
    setUploadingDataset(true);
    setUploadDatasetError(null);
    setDatasetImportMessage(null);
    try {
      const name = uploadDatasetName.trim();
      if (!name) throw new Error("Enter a dataset name.");
      const pairs = parseUploadedPairs(uploadContent);
      const generatedKey = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const externalKey = uploadDatasetKey.trim() || generatedKey;
      if (!externalKey) throw new Error("Enter a dataset key.");

      const response = await fetch("/api/validation/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          external_key: externalKey,
          name,
          source_type: uploadFileName?.toLowerCase().endsWith(".csv")
            ? "CSV"
            : uploadFileName
              ? "MANUAL"
              : "INLINE",
          schema_version: "validation-dataset-v1",
          cases: pairs.map((pair, index) => ({
            external_case_key: `${externalKey}-${index + 1}`,
            source_name: pair.old_card,
            candidate_name: pair.new_card,
            expected_label: pair.classification,
            include_in_strict_training: pair.include_in_strict_training,
            expected_classification_set: expectedClassificationSet(
              pair.classification,
            ),
            relevance_grade: relevanceGrade(pair.classification),
            notes: pair.automation_reason,
            metadata: { rank: pair.rank, upgradeType: pair.upgrade_type },
          })),
        }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(
          body.error ?? body.message ?? `HTTP ${response.status}`,
        );

      const snapshot = { ...body, total_cases: pairs.length };
      setAvailableTrainingSets((current) => ({
        ...current,
        [externalKey]: { label: name, pairs },
      }));
      setDatasetSnapshots((current) => ({
        ...current,
        [externalKey]: snapshot,
      }));
      setActiveSet(externalKey);
      setSyncDetails(snapshot);
      setSyncStatus("done");
      setUploadDatasetName("");
      setUploadDatasetKey("");
      setUploadContent("");
      setUploadFileName(null);
      setShowDatasetImporter(false);
      setDatasetImportMessage(
        `${name} saved with ${pairs.length} pair${pairs.length === 1 ? "" : "s"}.`,
      );
    } catch (importError: any) {
      setUploadDatasetError(
        importError.message ?? "Failed to import validation dataset.",
      );
    } finally {
      setUploadingDataset(false);
    }
  };

  // Fetch registered strategies on mount
  useEffect(() => {
    fetch("/api/validation/strategies")
      .then((r) => r.json())
      .then((data) => {
        if (data.items) {
          setStrategies(data.items);
          setModifierStrategies(data.modifier_items ?? []);
          const keys = data.items.map((s: any) => s.key);
          const preferredBaseline = keys.includes("replacement-vector-v1")
            ? "replacement-vector-v1"
            : keys[0];
          const preferredCandidate = keys.includes(
            "replacement-core-taxonomy-v1",
          )
            ? "replacement-core-taxonomy-v1"
            : keys.find((key: string) => key !== preferredBaseline);
          const defaults = [preferredBaseline, preferredCandidate].filter(
            (key): key is string => Boolean(key),
          );
          setSelectedStrategyKeys(defaults);
          if (preferredBaseline) {
            setBaselineKey(preferredBaseline);
          }
        }
      })
      .catch((err) => console.error("Failed to load strategies:", err));
  }, []);

  // Check URL param ?run=<id>
  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const runId = urlParams.get("run");
      if (runId) {
        setActiveRunId(runId);
      }
    }
  }, []);

  // Polling active run
  useEffect(() => {
    if (!activeRunId) return;

    setRunCases([]);
    setCaseVariantKeys(null);
    let timer: NodeJS.Timeout;
    let isCancelled = false;

    const fetchRun = async () => {
      try {
        const res = await fetch(`/api/validation/run/${activeRunId}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json().catch(() => null);
        if (!data || isCancelled) return;
        setRunData(data);

        if (
          data.status === "COMPLETED" ||
          data.status === "PARTIAL" ||
          data.status === "FAILED"
        ) {
          // Fetch cases
          const casesRes = await fetch(
            `/api/validation/run/${activeRunId}/cases`,
          );
          if (casesRes.ok && !isCancelled) {
            const casesData = await casesRes.json().catch(() => null);
            setRunCases(casesData?.items ?? []);
            if (casesData?.baselineVariantKey) {
              setCaseVariantKeys({
                baseline: casesData.baselineVariantKey,
                candidate: casesData.candidateVariantKey ?? null,
                all:
                  casesData.variantKeys ??
                  [
                    casesData.baselineVariantKey,
                    casesData.candidateVariantKey,
                  ].filter(Boolean),
                candidates:
                  casesData.candidateVariantKeys ??
                  [casesData.candidateVariantKey].filter(Boolean),
              });
            }
          }
        } else {
          timer = setTimeout(fetchRun, 1500);
        }
      } catch (err: any) {
        if (!isCancelled) {
          setRunError(err.message ?? "Error polling run");
        }
      }
    };

    fetchRun();
    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [activeRunId]);

  useEffect(() => {
    const datasetId = runData?.dataset?.id;
    if (!datasetId) {
      setDatasetHistory([]);
      return;
    }
    const controller = new AbortController();
    setDatasetHistoryLoading(true);
    fetch(`/api/validation/datasets/${datasetId}/history`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error ?? `HTTP ${response.status}`);
        return body;
      })
      .then((body) => {
        if (!controller.signal.aborted) setDatasetHistory(body.items ?? []);
      })
      .catch((error: any) => {
        if (error?.name !== "AbortError") {
          setDatasetHistory([]);
          setSetEditError(
            error.message ?? "Could not load the dataset change log.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDatasetHistoryLoading(false);
      });
    return () => controller.abort();
  }, [runData?.dataset?.id]);

  // Synchronize Dataset
  const handleSyncDataset = async () => {
    setSyncStatus("syncing");
    try {
      const casesPayload = allPairs.map((p, idx) => ({
        external_case_key: `${activeSet}-${idx + 1}`,
        source_name: p.old_card,
        candidate_name: p.new_card,
        expected_label: p.classification,
        include_in_strict_training: [
          "strict",
          "strict_with_type_caveat",
          "strict_contextual",
        ].includes(p.classification),
        expected_classification_set: expectedClassificationSet(
          p.classification,
        ),
        relevance_grade: relevanceGrade(p.classification),
        notes: p.automation_reason ?? "",
        metadata: { rawClassification: p.classification },
      }));

      const res = await fetch("/api/validation/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          external_key: activeSet,
          name: currentSetData.label,
          source_type: "CSV",
          schema_version: "validation-dataset-v1",
          cases: casesPayload,
        }),
      });

      if (!res.ok) {
        const err = await res
          .json()
          .catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(err.error ?? err.message ?? `HTTP ${res.status}`);
      }

      const data = await res.json().catch(() => ({}));
      setSyncDetails(data);
      setDatasetSnapshots((current) => ({ ...current, [activeSet]: data }));
      setSyncStatus("done");
    } catch (err: any) {
      setSyncStatus("error");
      setPrepareMessage(err.message);
    }
  };

  // Missing inputs are prepared automatically for every dataset revision.
  const prepareDatasetInputs = useCallback(
    (datasetId: string): Promise<void> => {
      if (!datasetId) return Promise.resolve();
      const existingRequest = prepareDatasetRequestsRef.current.get(datasetId);
      if (existingRequest) return existingRequest;

      const request = (async () => {
        setPrepareStatus("preparing");
        try {
          const res = await fetch(`/api/validation/prepare/${datasetId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              required_analysis_version: "1.0",
              queue_missing_pairs: true,
            }),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json().catch(() => ({}));
          setPrepareStatus("queued");
          setPrepareMessage(
            data.reused
              ? `Missing-input preparation is already ${String(data.status ?? "queued").toLowerCase()} for this revision.`
              : `Missing-input preparation queued automatically as job #${data.job_id}.`,
          );
        } catch (err: any) {
          prepareDatasetRequestsRef.current.delete(datasetId);
          setPrepareStatus("error");
          setPrepareMessage(err.message);
          throw err;
        }
      })();

      prepareDatasetRequestsRef.current.set(datasetId, request);
      return request;
    },
    [],
  );

  useEffect(() => {
    const datasetId = syncDetails?.dataset_id;
    if (datasetId) void prepareDatasetInputs(datasetId).catch(() => undefined);
  }, [syncDetails?.dataset_id, prepareDatasetInputs]);

  // Submit an evaluation run. Multiple variants additionally produce comparisons.
  const handleRunComparison = async () => {
    setRunLoading(true);
    setRunError(null);

    try {
      let datasetId = syncDetails?.dataset_id;
      if (!datasetId) {
        // Sync inline first
        const casesPayload = allPairs.map((p, idx) => ({
          external_case_key: `${activeSet}-${idx + 1}`,
          source_name: p.old_card,
          candidate_name: p.new_card,
          expected_label: p.classification,
          include_in_strict_training: [
            "strict",
            "strict_with_type_caveat",
            "strict_contextual",
          ].includes(p.classification),
          expected_classification_set: expectedClassificationSet(
            p.classification,
          ),
          relevance_grade: relevanceGrade(p.classification),
          notes: p.automation_reason ?? "",
          metadata: { rawClassification: p.classification },
        }));

        const syncRes = await fetch("/api/validation/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            external_key: activeSet,
            name: currentSetData.label,
            source_type: "CSV",
            schema_version: "validation-dataset-v1",
            cases: casesPayload,
          }),
        });

        if (!syncRes.ok) {
          const err = await syncRes
            .json()
            .catch(() => ({ error: `HTTP ${syncRes.status}` }));
          throw new Error(err.error ?? err.message ?? `HTTP ${syncRes.status}`);
        }

        const syncData = await syncRes.json().catch(() => ({}));
        setSyncDetails(syncData);
        setDatasetSnapshots((current) => ({
          ...current,
          [activeSet]: syncData,
        }));
        setSyncStatus("done");
        datasetId = syncData.dataset_id;
      }

      if (!datasetId) {
        throw new Error(
          "Dataset synchronization required before running comparison.",
        );
      }

      await prepareDatasetInputs(datasetId);

      // Ensure effective baseline key is actually in selected variants
      const effectiveBaselineKey = selectedStrategyKeys.includes(baselineKey)
        ? baselineKey
        : selectedStrategyKeys[0];

      if (!effectiveBaselineKey) {
        throw new Error(
          "Please select at least one strategy variant as the baseline.",
        );
      }

      const variants = selectedStrategyKeys.map((key) => {
        const strat = strategies.find((s) => s.key === key);
        const strategyKey = strat?.strategyKey ?? strat?.key ?? key;
        const customConfig = variantConfigs[key];
        return {
          variant_key: key,
          strategy_key: strategyKey,
          config:
            customConfig !== undefined
              ? customConfig
              : (strat?.defaultConfig ?? {}),
          modifiers: (variantModifierKeys[key] ?? []).map((modifierKey) => {
            const modifier = modifierStrategies.find(
              (item) => item.key === modifierKey,
            );
            return {
              strategy_key: modifierKey,
              config:
                variantModifierConfigs[key]?.[modifierKey] ??
                modifier?.defaultConfig ??
                {},
            };
          }),
        };
      });

      const res = await fetch(`/api/validation/runs/${datasetId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseline_variant_key: effectiveBaselineKey,
          mode,
          variants,
          thresholds: {
            score: scoreThreshold,
            rank: rankThreshold,
          },
          context_card_oracle_ids: abilitySynergyBiasCards.map(
            (card) => card.oracleId,
          ),
          context_cards: abilitySynergyBiasCards.map((card) => ({
            oracle_id: card.oracleId,
            quantity: Math.max(1, card.quantity ?? 1),
          })),
          force_recompute: forceRecompute,
        }),
      });

      if (!res.ok) {
        const err = await res
          .json()
          .catch(() => ({ message: `HTTP ${res.status}` }));
        throw new Error(err.message || err.error || `HTTP ${res.status}`);
      }

      const data = await res.json();
      setActiveRunId(data.run_id);
      if (typeof window !== "undefined") {
        window.history.pushState({}, "", `?run=${data.run_id}`);
      }
    } catch (err: any) {
      setRunError(err.message ?? "Failed to submit evaluation run");
    } finally {
      setRunLoading(false);
    }
  };

  const syncEditedSetAndRun = async (
    nextCases: any[],
    successMessage: string,
  ) => {
    const setup = runData?.setup;
    if (!setup) {
      throw new Error(
        "This run does not include a reusable setup. Refresh the run and try again.",
      );
    }

    const externalKey =
      runData?.dataset?.externalKey ??
      activeSet ??
      `dataset-${runData?.dataset?.id}`;
    const datasetName =
      runData?.dataset?.name ?? currentSetData?.label ?? externalKey;
    const casesPayload = nextCases.map((evaluationCase, index) => {
      const expectedLabel = evaluationCase.expectedLabel as Classification;
      return {
        external_case_key:
          evaluationCase.externalCaseKey ??
          `${externalKey}-manual-${Date.now()}-${index + 1}`,
        source_name: evaluationCase.sourceName,
        candidate_name: evaluationCase.candidateName,
        expected_label: expectedLabel,
        include_in_strict_training:
          evaluationCase.includeInStrictTraining ??
          ["strict", "strict_with_type_caveat", "strict_contextual"].includes(
            expectedLabel,
          ),
        expected_classification_set:
          evaluationCase.expectedClassificationSet ??
          expectedClassificationSet(expectedLabel),
        relevance_grade:
          evaluationCase.relevanceGrade ?? relevanceGrade(expectedLabel),
        notes: evaluationCase.notes ?? "",
        metadata: evaluationCase.metadata ?? { rank: index + 1 },
      };
    });

    const syncResponse = await fetch("/api/validation/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        external_key: externalKey,
        name: datasetName,
        source_type: "MANUAL",
        schema_version: "validation-dataset-v1",
        cases: casesPayload,
      }),
    });
    const syncBody = await syncResponse.json();
    if (!syncResponse.ok) {
      throw new Error(
        syncBody.error ?? syncBody.message ?? `HTTP ${syncResponse.status}`,
      );
    }

    const updatedPairs: TrainingPair[] = casesPayload.map(
      (evaluationCase, index) => ({
        rank: Number((evaluationCase.metadata as any)?.rank) || index + 1,
        old_card: evaluationCase.source_name,
        new_card: evaluationCase.candidate_name,
        classification: evaluationCase.expected_label,
        upgrade_type: String(
          (evaluationCase.metadata as any)?.upgradeType ?? "manual_pair",
        ),
        old_mana_cost: "",
        new_mana_cost: "",
        automation_reason: evaluationCase.notes,
        include_in_strict_training: evaluationCase.include_in_strict_training,
        validation_note: "Added from the validation results editor.",
      }),
    );
    setAvailableTrainingSets((current) => ({
      ...current,
      [externalKey]: {
        label: datasetName,
        pairs: updatedPairs,
        recommendedContextCards: current[externalKey]?.recommendedContextCards,
      },
    }));
    setDatasetSnapshots((current) => ({
      ...current,
      [externalKey]: { ...syncBody, total_cases: casesPayload.length },
    }));
    setActiveSet(externalKey);
    setSyncDetails({ ...syncBody, total_cases: casesPayload.length });
    setSyncStatus("done");

    await prepareDatasetInputs(syncBody.dataset_id);

    const runResponse = await fetch(
      `/api/validation/runs/${syncBody.dataset_id}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...setup, force_recompute: false }),
      },
    );
    const runBody = await runResponse.json();
    if (!runResponse.ok) {
      throw new Error(
        runBody.error ?? runBody.message ?? `HTTP ${runResponse.status}`,
      );
    }

    closeCaseDrawer();
    setRunData(null);
    setRunCases([]);
    setCaseVariantKeys(null);
    setActiveRunId(runBody.run_id);
    setSetEditMessage(
      `${successMessage} Scoring started with the current run setup.`,
    );
    window.history.pushState({}, "", `?run=${runBody.run_id}`);
  };

  const handleAddSetPair = async () => {
    const sourceName = newSetSourceName.trim();
    const candidateName = newSetCandidateName.trim();
    setSetEditError(null);
    setSetEditMessage(null);
    if (!sourceName || !candidateName) {
      setSetEditError("Choose both a source card and a candidate card.");
      return;
    }
    if (
      runCases.some(
        (evaluationCase) =>
          evaluationCase.sourceName.toLowerCase() ===
            sourceName.toLowerCase() &&
          evaluationCase.candidateName.toLowerCase() ===
            candidateName.toLowerCase(),
      )
    ) {
      setSetEditError("That card pair is already in this set.");
      return;
    }

    setSetEditRunning(true);
    try {
      const addedCase = {
        externalCaseKey: `${runData?.dataset?.externalKey ?? activeSet}-manual-${Date.now()}`,
        sourceName,
        candidateName,
        expectedLabel: newSetClassification,
        expectedClassificationSet:
          expectedClassificationSet(newSetClassification),
        relevanceGrade: relevanceGrade(newSetClassification),
        includeInStrictTraining: [
          "strict",
          "strict_with_type_caveat",
          "strict_contextual",
        ].includes(newSetClassification),
        notes: "Added from the validation results editor.",
        metadata: {
          rank: runCases.length + 1,
          upgradeType: "manual_pair",
          expectedChange: newSetExpectedChange,
          expectedChangeReason: "Set manually in the validation editor.",
        },
      };
      await syncEditedSetAndRun(
        [...runCases, addedCase],
        `Added ${sourceName} → ${candidateName}.`,
      );
      setNewSetSourceName("");
      setNewSetCandidateName("");
      setConfirmedSourceName("");
      setConfirmedCandidateName("");
    } catch (error: any) {
      setSetEditError(
        error.message ?? "Could not add and score the card pair.",
      );
    } finally {
      setSetEditRunning(false);
    }
  };

  const handleRemoveSetPair = async (evaluationCase: any) => {
    if (runCases.length <= 1) {
      setSetEditError("A validation set must keep at least one card pair.");
      return;
    }
    setRemovingCaseId(evaluationCase.caseId);
    setSetEditError(null);
    setSetEditMessage(null);
    try {
      await syncEditedSetAndRun(
        runCases.filter((item) => item.caseId !== evaluationCase.caseId),
        `Removed ${evaluationCase.sourceName} → ${evaluationCase.candidateName}.`,
      );
    } catch (error: any) {
      setSetEditError(error.message ?? "Could not remove the card pair.");
    } finally {
      setRemovingCaseId(null);
    }
  };

  const handleBatchClassification = async () => {
    if (selectedCaseIds.size === 0) return;
    const selectedCount = runCases.filter((item) =>
      selectedCaseIds.has(item.caseId),
    ).length;
    if (selectedCount === 0) return;

    setBatchEditRunning(true);
    setSetEditError(null);
    setSetEditMessage(null);
    try {
      const strictTraining = [
        "strict",
        "strict_with_type_caveat",
        "strict_contextual",
      ].includes(batchClassification);
      await syncEditedSetAndRun(
        runCases.map((item) =>
          selectedCaseIds.has(item.caseId)
            ? {
                ...item,
                expectedLabel: batchClassification,
                expectedClassificationSet:
                  expectedClassificationSet(batchClassification),
                relevanceGrade: relevanceGrade(batchClassification),
                includeInStrictTraining: strictTraining,
              }
            : item,
        ),
        `Updated ${selectedCount} selected case${selectedCount === 1 ? "" : "s"} to ${CLASS_META[batchClassification].label}.`,
      );
      setSelectedCaseIds(new Set());
    } catch (error: any) {
      setSetEditError(error.message ?? "Could not update the selected cases.");
    } finally {
      setBatchEditRunning(false);
    }
  };

  const handleBatchRemove = async () => {
    if (selectedCaseIds.size === 0) return;
    const selectedCases = runCases.filter((item) =>
      selectedCaseIds.has(item.caseId),
    );
    if (selectedCases.length === 0) return;
    if (runCases.length - selectedCases.length < 1) {
      setSetEditError("A validation set must keep at least one card pair.");
      return;
    }
    if (
      !window.confirm(
        `Remove ${selectedCases.length} selected case${selectedCases.length === 1 ? "" : "s"} from this set and rerun it?`,
      )
    ) {
      return;
    }

    setBatchEditRunning(true);
    setSetEditError(null);
    setSetEditMessage(null);
    try {
      await syncEditedSetAndRun(
        runCases.filter((item) => !selectedCaseIds.has(item.caseId)),
        `Removed ${selectedCases.length} selected case${selectedCases.length === 1 ? "" : "s"}.`,
      );
      setSelectedCaseIds(new Set());
    } catch (error: any) {
      setSetEditError(error.message ?? "Could not remove the selected cases.");
    } finally {
      setBatchEditRunning(false);
    }
  };

  const handleUndoDatasetRevision = async () => {
    const currentRevision = Number(runData?.dataset?.revision) || 0;
    const previousRevision = datasetHistory
      .filter((entry) => entry.revision < currentRevision)
      .sort((a, b) => b.revision - a.revision)[0];
    const setup = runData?.setup;
    if (!previousRevision || !setup) return;

    setUndoRunning(true);
    setSetEditError(null);
    setSetEditMessage(null);
    try {
      await prepareDatasetInputs(previousRevision.dataset_id);
      const runResponse = await fetch(
        `/api/validation/runs/${previousRevision.dataset_id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...setup, force_recompute: false }),
        },
      );
      const runBody = await runResponse.json();
      if (!runResponse.ok) {
        throw new Error(
          runBody.error ?? runBody.message ?? `HTTP ${runResponse.status}`,
        );
      }

      const externalKey = previousRevision.external_key ?? activeSet;
      const restoredSet = persistedDatasetToTrainingSet(previousRevision);
      setAvailableTrainingSets((current) => ({
        ...current,
        [externalKey]: {
          ...restoredSet,
          recommendedContextCards:
            current[externalKey]?.recommendedContextCards,
        },
      }));
      const snapshot = {
        dataset_id: previousRevision.dataset_id,
        external_key: previousRevision.external_key,
        revision: previousRevision.revision,
        content_hash: previousRevision.content_hash,
        total_cases: previousRevision.total_cases,
        resolved_cases: previousRevision.cases.filter(
          (evaluationCase: any) =>
            evaluationCase.resolution_status === "RESOLVED",
        ).length,
        unresolved_cases: previousRevision.cases.filter(
          (evaluationCase: any) =>
            evaluationCase.resolution_status !== "RESOLVED",
        ).length,
      };
      setDatasetSnapshots((current) => ({
        ...current,
        [externalKey]: snapshot,
      }));
      setActiveSet(externalKey);
      setSyncDetails(snapshot);
      setSyncStatus("done");
      setSelectedCaseIds(new Set());
      closeCaseDrawer();
      setRunData(null);
      setRunCases([]);
      setCaseVariantKeys(null);
      setActiveRunId(runBody.run_id);
      setSetEditMessage(
        `Undid Rev #${currentRevision}; running Rev #${previousRevision.revision}.`,
      );
      window.history.pushState({}, "", `?run=${runBody.run_id}`);
    } catch (error: any) {
      setSetEditError(
        error.message ?? "Could not undo the latest dataset change.",
      );
    } finally {
      setUndoRunning(false);
    }
  };

  const duplicateStrategyVariant = (strategy: StrategyDescriptor) => {
    if (selectedStrategyKeys.length >= 10) {
      setRunError("Evaluation runs support at most 10 variants.");
      return;
    }
    const baseStrategyKey = strategy.strategyKey ?? strategy.key;
    const baseDescriptor =
      strategies.find(
        (item) =>
          (item.strategyKey ?? item.key) === baseStrategyKey &&
          !item.strategyKey,
      ) ?? strategy;
    const instanceNumber =
      strategies.filter(
        (item) => (item.strategyKey ?? item.key) === baseStrategyKey,
      ).length + 1;
    const variantKey = `${baseStrategyKey}--variant-${instanceNumber}`;
    const duplicate: StrategyDescriptor = {
      ...baseDescriptor,
      key: variantKey,
      strategyKey: baseStrategyKey,
      label: `${baseDescriptor.label} (Variant ${instanceNumber})`,
    };

    setStrategies((current) => [...current, duplicate]);
    setSelectedStrategyKeys((current) => [...current, variantKey]);
    setVariantConfigs((current) => ({
      ...current,
      [variantKey]: current[strategy.key] ?? strategy.defaultConfig ?? {},
    }));
    setVariantModifierKeys((current) => ({
      ...current,
      [variantKey]: [...(current[strategy.key] ?? [])],
    }));
    setVariantModifierConfigs((current) => ({
      ...current,
      [variantKey]: { ...(current[strategy.key] ?? {}) },
    }));
  };

  const addStrategyFromToolbar = (strategy: StrategyDescriptor) => {
    if (selectedStrategyKeys.length >= 10) {
      setRunError("Evaluation runs support at most 10 variants.");
      return;
    }
    if (selectedStrategyKeys.includes(strategy.key)) {
      duplicateStrategyVariant(strategy);
      return;
    }
    const nextKeys = [...selectedStrategyKeys, strategy.key];
    setSelectedStrategyKeys(nextKeys);
    if (!baselineKey || !nextKeys.includes(baselineKey)) {
      setBaselineKey(strategy.key);
    }
  };

  const removeStrategyVariant = (strategy: StrategyDescriptor) => {
    const nextKeys = selectedStrategyKeys.filter((key) => key !== strategy.key);
    setSelectedStrategyKeys(nextKeys);
    if (baselineKey === strategy.key) {
      setBaselineKey(nextKeys[0] ?? "");
    }
    if (strategy.strategyKey) {
      setStrategies((current) =>
        current.filter((item) => item.key !== strategy.key),
      );
    }
  };

  const handleSaveSuite = async () => {
    if (!activeRunId || !suiteName.trim()) return;
    setSuiteSaving(true);
    setSuiteError(null);
    setSuiteMessage(null);
    try {
      const response = await fetch(
        `/api/validation/run/${activeRunId}/suites`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: suiteName.trim(),
            description: suiteDescription.trim() || undefined,
          }),
        },
      );
      const body = await response.json();
      if (!response.ok)
        throw new Error(
          body.error ?? body.message ?? `HTTP ${response.status}`,
        );
      setSuiteName("");
      setSuiteDescription("");
      setSuiteMessage(`Saved suite "${body.name}".`);
      setSuiteSaveDialogOpen(false);
      await loadSuites();
    } catch (error: any) {
      setSuiteError(error.message ?? "Failed to save test suite.");
    } finally {
      setSuiteSaving(false);
    }
  };

  const startSuiteRun = async (suite: EvaluationSuiteSummary) => {
    const response = await fetch(`/api/validation/runs/${suite.dataset_id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...suite.setup,
        suite_id: suite.id,
        force_recompute: true,
      }),
    });
    const body = await response.json();
    if (!response.ok)
      throw new Error(body.error ?? body.message ?? `HTTP ${response.status}`);
    return body;
  };

  const handleViewRun = (runId: string) => {
    setHistorySuite(null);
    setRunDetailsExpanded(false);
    setResultsDrawerOpen(true);
    setActiveRunId(runId);
    if (backgroundRun?.id === runId) setBackgroundRun(null);
    window.history.pushState({}, "", `?run=${runId}`);
  };

  const handleViewSuiteHistory = async (suite: EvaluationSuiteSummary) => {
    setHistorySuite(suite);
    setSuiteRunHistory([]);
    setSuiteRunHistoryError(null);
    setSuiteRunHistoryLoading(true);
    try {
      const response = await fetch(`/api/validation/suites/${suite.id}/runs`, {
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(
          body.error ?? body.message ?? `HTTP ${response.status}`,
        );
      }
      setSuiteRunHistory(body.items ?? []);
    } catch (error: any) {
      setSuiteRunHistoryError(
        error.message ?? "Failed to load test suite run history.",
      );
    } finally {
      setSuiteRunHistoryLoading(false);
    }
  };

  const handleRunSuite = async (suite: EvaluationSuiteSummary) => {
    setRunningSuiteId(suite.id);
    setSuiteError(null);
    setSuiteMessage(null);
    setRunError(null);
    try {
      const body = await startSuiteRun(suite);
      if (
        suite.dataset.external_key &&
        availableTrainingSets[suite.dataset.external_key]
      ) {
        setActiveSet(suite.dataset.external_key);
      }
      setBackgroundRun({
        id: body.run_id,
        suiteId: suite.id,
        suiteName: suite.name,
      });
      setSuiteMessage(
        `Running "${suite.name}" again. Existing results remain available while it runs.`,
      );
      if (!activeRunId || !runData) handleViewRun(body.run_id);
      await loadSuites();
    } catch (error: any) {
      setSuiteError(error.message ?? "Failed to run test suite.");
    } finally {
      setRunningSuiteId(null);
    }
  };

  const handleRunSuiteBatch = async (
    label: string,
    requestedSuites: EvaluationSuiteSummary[],
  ) => {
    const uniqueSuites = [
      ...new Map(requestedSuites.map((suite) => [suite.id, suite])).values(),
    ];
    if (uniqueSuites.length === 0) return;
    setRunningSuiteBatch(label);
    setSuiteBatchProgress({ submitted: 0, total: uniqueSuites.length });
    setSuiteError(null);
    setSuiteMessage(
      `Queueing 0 of ${uniqueSuites.length} tests in ${label}, with at most ${SUITE_BATCH_SUBMISSION_CONCURRENCY} submissions at once.`,
    );
    setRunError(null);
    try {
      let accepted = 0;
      const failures: Array<{ suite: EvaluationSuiteSummary; error: unknown }> =
        [];
      for (
        let offset = 0;
        offset < uniqueSuites.length;
        offset += SUITE_BATCH_SUBMISSION_CONCURRENCY
      ) {
        const batch = uniqueSuites.slice(
          offset,
          offset + SUITE_BATCH_SUBMISSION_CONCURRENCY,
        );
        const results = await Promise.allSettled(
          batch.map((suite) => startSuiteRun(suite)),
        );
        results.forEach((result, index) => {
          if (result.status === "fulfilled") accepted++;
          else failures.push({ suite: batch[index]!, error: result.reason });
        });
        const submitted = Math.min(offset + batch.length, uniqueSuites.length);
        setSuiteBatchProgress({ submitted, total: uniqueSuites.length });
        setSuiteMessage(
          `Queueing ${submitted} of ${uniqueSuites.length} tests in ${label}. ${accepted} accepted${failures.length ? ` · ${failures.length} failed` : ""}.`,
        );
      }
      setSuiteMessage(
        `Queued ${accepted} of ${uniqueSuites.length} test${uniqueSuites.length === 1 ? "" : "s"} in ${label}, including every nested child group. Existing results remain available while they run.`,
      );
      if (failures.length > 0) {
        const firstError = failures[0]?.error;
        setSuiteError(
          `${failures.length} test submission${failures.length === 1 ? "" : "s"} failed${firstError instanceof Error ? `: ${firstError.message}` : "."}`,
        );
      }
      await loadSuites();
    } catch (error: any) {
      setSuiteError(error.message ?? `Failed to run ${label}.`);
    } finally {
      setRunningSuiteBatch(null);
      setSuiteBatchProgress(null);
    }
  };

  const resetSuiteGroupForm = () => {
    setSuiteGroupName("");
    setSuiteGroupDescription("");
    setSuiteGroupSuiteIds([]);
    setSuiteGroupChildIds([]);
    setEditingSuiteGroupId(null);
    setSuiteGroupFormOpen(false);
  };

  const handleEditSuiteGroup = (group: EvaluationSuiteGroupSummary) => {
    setEditingSuiteGroupId(group.id);
    setSuiteGroupName(group.name);
    setSuiteGroupDescription(group.description ?? "");
    setSuiteGroupSuiteIds(group.direct_suites.map((suite) => suite.id));
    setSuiteGroupChildIds(group.children.map((child) => child.id));
    setSuiteGroupFormOpen(true);
  };

  const handleSaveSuiteGroup = async (event: React.FormEvent) => {
    event.preventDefault();
    if (
      !suiteGroupName.trim() ||
      suiteGroupSuiteIds.length + suiteGroupChildIds.length === 0
    )
      return;
    setSuiteGroupSaving(true);
    setSuiteError(null);
    try {
      const firstSuite = suites.find((suite) =>
        suiteGroupSuiteIds.includes(suite.id),
      );
      const firstGroup = suiteGroups.find((group) =>
        suiteGroupChildIds.includes(group.id),
      );
      const response = await fetch(
        editingSuiteGroupId
          ? `/api/validation/suite-groups/${editingSuiteGroupId}`
          : "/api/validation/suite-groups",
        {
          method: editingSuiteGroupId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dataset_id: firstSuite?.dataset_id ?? firstGroup?.dataset_id,
            name: suiteGroupName.trim(),
            description: suiteGroupDescription.trim() || undefined,
            suite_ids: suiteGroupSuiteIds,
            child_group_ids: suiteGroupChildIds,
          }),
        },
      );
      const body = await response.json();
      if (!response.ok)
        throw new Error(
          body.error ?? body.message ?? `HTTP ${response.status}`,
        );
      const action = editingSuiteGroupId ? "Updated" : "Created";
      resetSuiteGroupForm();
      setSuiteMessage(`${action} group "${body.name}".`);
      await loadSuites();
    } catch (error: any) {
      setSuiteError(error.message ?? "Failed to save suite group.");
    } finally {
      setSuiteGroupSaving(false);
    }
  };

  const handleRerunActiveRun = async () => {
    const runId = activeRunId;
    const currentSuite = runData?.suite?.id
      ? suites.find((suite) => suite.id === runData.suite.id)
      : undefined;
    const currentSuiteName = currentSuite?.name ?? runData?.suite?.name;
    const datasetId = currentSuite?.dataset_id ?? runData?.dataset?.id;
    const setup = currentSuite?.setup ?? runData?.setup;
    if (!runId || !datasetId || !setup) return;

    setRerunningRunId(runId);
    setRunError(null);
    setSuiteError(null);
    setSuiteMessage(null);
    try {
      const response = await fetch(`/api/validation/runs/${datasetId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...setup,
          suite_id: currentSuite?.id ?? runData.suite?.id,
          force_recompute: true,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(
          body.error ?? body.message ?? `HTTP ${response.status}`,
        );
      }

      setBackgroundRun({
        id: body.run_id,
        suiteId: currentSuite?.id ?? runData.suite?.id,
        suiteName: currentSuiteName ?? "Validation",
      });
      setSuiteMessage(
        currentSuiteName
          ? `Running "${currentSuiteName}" again. The current results will stay visible while it runs.`
          : "Running this validation again. The current results will stay visible while it runs.",
      );
      await loadSuites();
    } catch (error: any) {
      setRunError(error.message ?? "Failed to rerun validation.");
    } finally {
      setRerunningRunId(null);
    }
  };

  const isStandaloneRun = runData?.variants?.length === 1;
  const resultVariantKeys =
    caseVariantKeys?.all ??
    (runData?.variants ?? []).map((variant: any) => variant.variantKey);
  const baselineCaseVariantKey =
    caseVariantKeys?.baseline ??
    runData?.baselineVariantKey ??
    resultVariantKeys[0] ??
    "";
  const primaryCandidateCaseVariantKey = caseVariantKeys?.candidate ?? null;
  const comparisonCandidateKeys =
    caseVariantKeys?.candidates ??
    resultVariantKeys.filter(
      (variantKey: string) => variantKey !== baselineCaseVariantKey,
    );

  const caseReasonOptions = useMemo(
    () =>
      Array.from(
        new Set(
          runCases.flatMap((item) =>
            getAllCaseDeltas(item).flatMap((delta) =>
              Array.isArray(delta?.reasons) ? delta.reasons : [],
            ),
          ),
        ),
      ).sort(),
    [runCases],
  );

  const filteredCases = useMemo(() => {
    return runCases.filter((item) => {
      if (filterLabel !== "all" && item.expectedLabel !== filterLabel)
        return false;
      const itemDeltas = getAllCaseDeltas(item);
      if (
        !isStandaloneRun &&
        filterVerdict !== "all" &&
        !itemDeltas.some((delta) => delta?.verdict === filterVerdict)
      )
        return false;
      if (
        !isStandaloneRun &&
        filterReason !== "all" &&
        !itemDeltas.some((delta) => delta?.reasons?.includes(filterReason))
      ) {
        return false;
      }
      const query = filterSearch.trim().toLowerCase();
      if (query) {
        const searchableValues = [
          item.sourceName,
          item.candidateName,
          item.expectedLabel,
          ...itemDeltas.flatMap((delta) => [
            delta?.verdict,
            ...(delta?.reasons ?? []),
          ]),
          ...Object.values(
            item.resultsByVariant ?? {
              baseline: item.baselineResult,
              candidate: item.candidateResult,
            },
          ).flatMap((result: any) => [
            result?.classification,
            result?.errorCode,
            result?.errorMessage,
            ...(
              result?.output?.diagnostics?.automaticDeckReplacement
                ?.suggestions ?? []
            ).flatMap((suggestion: any) => [
              suggestion.sourceName,
              suggestion.candidateName,
              suggestion.reason,
            ]),
          ]),
        ];
        return searchableValues.some((value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(query),
        );
      }
      return true;
    });
  }, [
    runCases,
    filterLabel,
    filterVerdict,
    filterReason,
    filterSearch,
    isStandaloneRun,
  ]);

  useEffect(() => {
    const availableIds = new Set(runCases.map((item) => item.caseId));
    setSelectedCaseIds((current) => {
      const next = new Set(
        [...current].filter((caseId) => availableIds.has(caseId)),
      );
      if (
        next.size === current.size &&
        [...next].every((caseId) => current.has(caseId))
      ) {
        return current;
      }
      return next;
    });
  }, [runCases]);

  const filteredCaseIds = useMemo(
    () => filteredCases.map((item) => item.caseId),
    [filteredCases],
  );
  const selectedVisibleCount = filteredCaseIds.filter((caseId) =>
    selectedCaseIds.has(caseId),
  ).length;
  const allFilteredCasesSelected =
    filteredCaseIds.length > 0 &&
    selectedVisibleCount === filteredCaseIds.length;
  const selectedRunCaseCount = runCases.filter((item) =>
    selectedCaseIds.has(item.caseId),
  ).length;
  const currentDatasetRevision = Number(runData?.dataset?.revision) || 0;
  const previousDatasetRevision = datasetHistory
    .filter((entry) => entry.revision < currentDatasetRevision)
    .sort((a, b) => b.revision - a.revision)[0];
  const setMutationRunning =
    setEditRunning ||
    batchEditRunning ||
    undoRunning ||
    removingCaseId !== null;
  const usesDeckContext = selectedStrategyKeys.some((variantKey) => {
    const strategy = strategies.find((item) => item.key === variantKey);
    const strategyKey = strategy?.strategyKey ?? strategy?.key ?? variantKey;
    return (
      strategyKey === "replacement-ability-synergy-v1" ||
      strategyKey === "replacement-ability-synergy-v2" ||
      (variantModifierKeys[variantKey] ?? []).some((modifierKey) =>
        [
          "modifier-synergy-v1",
          "modifier-synergy-v2",
          "modifier-mana-curve-fit-v1",
          "modifier-effect-coverage-v1",
          "modifier-color-balance-v1",
          "modifier-archetype-fit-v1",
          "modifier-typal-density-v1",
        ].includes(modifierKey),
      )
    );
  });

  const toggleCaseSelection = (caseId: string) => {
    setSelectedCaseIds((current) => {
      const next = new Set(current);
      if (next.has(caseId)) next.delete(caseId);
      else next.add(caseId);
      return next;
    });
  };

  const toggleFilteredCaseSelection = () => {
    setSelectedCaseIds((current) => {
      const next = new Set(current);
      if (allFilteredCasesSelected) {
        for (const caseId of filteredCaseIds) next.delete(caseId);
      } else {
        for (const caseId of filteredCaseIds) next.add(caseId);
      }
      return next;
    });
  };

  const hasActiveCaseFilters =
    (!isStandaloneRun && filterVerdict !== "all") ||
    filterLabel !== "all" ||
    (!isStandaloneRun && filterReason !== "all") ||
    filterSearch.trim().length > 0;

  const clearCaseFilters = () => {
    setFilterVerdict("all");
    setFilterLabel("all");
    setFilterReason("all");
    setFilterSearch("");
  };

  const rootSuiteGroups = suiteGroups.filter(
    (group) => group.parent_group_ids.length === 0,
  );
  const groupedSuiteIds = new Set(
    rootSuiteGroups.flatMap((group) => group.suites.map((suite) => suite.id)),
  );
  const ungroupedSuites = suites.filter(
    (suite) => !groupedSuiteIds.has(suite.id),
  );
  const editingGroupDescendantIds = new Set<string>();
  const collectGroupDescendants = (group: EvaluationSuiteGroupSummary) => {
    for (const child of group.children) {
      editingGroupDescendantIds.add(child.id);
      collectGroupDescendants(child);
    }
  };
  const editingSuiteGroup = suiteGroups.find(
    (group) => group.id === editingSuiteGroupId,
  );
  if (editingSuiteGroup) collectGroupDescendants(editingSuiteGroup);

  return (
    <div
      style={{
        maxWidth: "1280px",
        margin: "0 auto",
        padding: "24px",
        color: "var(--cr-foreground)",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: "24px",
        }}
      >
        <div>
          <h1
            style={{
              fontSize: "24px",
              fontWeight: "bold",
              margin: "0 0 6px 0",
            }}
          >
            Scoring Strategies & Validation
          </h1>
          <p
            style={{
              color: "var(--cr-foreground-muted)",
              fontSize: "14px",
              margin: 0,
            }}
          >
            Versioned scoring strategy comparison & validation A/B test suite
          </p>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            flexWrap: "wrap",
            justifyContent: "flex-end",
          }}
        >
          <ValidationDatasetTypeahead
            value={activeSet}
            datasets={availableTrainingSets}
            onChange={(nextSet) => {
              setActiveSet(nextSet);
              setRecommendedContextMessage(null);
            }}
          />
          {(currentSetData?.recommendedContextCards?.length ?? 0) > 0 && (
            <button
              type="button"
              onClick={loadRecommendedContext}
              disabled={recommendedContextLoading}
              style={{
                background: recommendedContextLoading
                  ? "var(--cr-border-strong)"
                  : "var(--cr-primary)",
                color: "#fff",
                border: "1px solid #a78bfa",
                borderRadius: "6px",
                padding: "8px 12px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: recommendedContextLoading ? "wait" : "pointer",
              }}
            >
              {recommendedContextLoading
                ? "Loading context…"
                : `Load ${currentSetData.recommendedContextCards!.join(" + ")}`}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowDatasetImporter((open) => !open);
              setUploadDatasetError(null);
              setDatasetImportMessage(null);
            }}
            style={{
              background: showDatasetImporter
                ? "var(--cr-border-strong)"
                : "var(--cr-secondary)",
              color: "#fff",
              border: "1px solid #0ea5e9",
              borderRadius: "6px",
              padding: "8px 12px",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {showDatasetImporter ? "Close importer" : "+ Add validation set"}
          </button>
        </div>
      </div>

      {datasetImportMessage && (
        <div
          style={{
            marginBottom: "14px",
            border: "1px solid #22c55e66",
            borderRadius: "6px",
            background: "var(--cr-primary-subtle)",
            color: "var(--cr-success)",
            padding: "9px 12px",
            fontSize: "12px",
          }}
        >
          {datasetImportMessage}
        </div>
      )}

      {recommendedContextMessage && (
        <div
          style={{
            marginBottom: "14px",
            border: "1px solid #8b5cf666",
            borderRadius: "6px",
            background: "var(--cr-primary-subtle)",
            color: "var(--cr-foreground-secondary)",
            padding: "9px 12px",
            fontSize: "12px",
          }}
        >
          {recommendedContextMessage}
        </div>
      )}

      {showDatasetImporter && (
        <section
          style={{
            marginBottom: "20px",
            border: "1px solid #0ea5e9",
            borderRadius: "8px",
            background: "var(--cr-surface)",
            padding: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "14px",
              marginBottom: "14px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <h2 style={{ margin: "0 0 4px", fontSize: "16px" }}>
                Add a validation set
              </h2>
              <p
                style={{
                  margin: 0,
                  color: "var(--cr-foreground-muted)",
                  fontSize: "12px",
                }}
              >
                Upload a CSV or JSON file, or paste the same content below.
                Saving persists the set and makes it available after refresh.
              </p>
            </div>
            <div style={{ display: "flex", gap: "7px" }}>
              <button
                type="button"
                onClick={() =>
                  navigator.clipboard.writeText(DATASET_CSV_TEMPLATE)
                }
                style={{
                  border: "1px solid var(--cr-border-strong)",
                  borderRadius: "5px",
                  background: "var(--cr-surface-elevated)",
                  color: "var(--cr-foreground-secondary)",
                  padding: "6px 9px",
                  fontSize: "11px",
                  cursor: "pointer",
                }}
              >
                Copy format
              </button>
              <a
                href={`data:text/csv;charset=utf-8,${encodeURIComponent(DATASET_CSV_TEMPLATE)}`}
                download="validation-dataset-template.csv"
                style={{
                  border: "1px solid var(--cr-border-strong)",
                  borderRadius: "5px",
                  background: "var(--cr-surface-elevated)",
                  color: "var(--cr-foreground-secondary)",
                  padding: "6px 9px",
                  fontSize: "11px",
                  textDecoration: "none",
                }}
              >
                Download template
              </a>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(220px, 1fr) minmax(180px, 0.7fr)",
              gap: "10px",
              marginBottom: "10px",
            }}
          >
            <label
              style={{ color: "var(--cr-foreground-muted)", fontSize: "11px" }}
            >
              Dataset name
              <input
                value={uploadDatasetName}
                onChange={(event) => setUploadDatasetName(event.target.value)}
                placeholder="Set 2 — Color-shift replacements"
                style={{
                  display: "block",
                  width: "100%",
                  boxSizing: "border-box",
                  marginTop: "5px",
                  border: "1px solid var(--cr-border)",
                  borderRadius: "5px",
                  background: "var(--cr-surface)",
                  color: "var(--cr-foreground)",
                  padding: "8px 9px",
                  fontSize: "12px",
                }}
              />
            </label>
            <label
              style={{ color: "var(--cr-foreground-muted)", fontSize: "11px" }}
            >
              Dataset key{" "}
              <span style={{ color: "var(--cr-foreground-muted)" }}>
                (optional; reuse to create a revision)
              </span>
              <input
                value={uploadDatasetKey}
                onChange={(event) => setUploadDatasetKey(event.target.value)}
                placeholder="set-2-color-shifts"
                style={{
                  display: "block",
                  width: "100%",
                  boxSizing: "border-box",
                  marginTop: "5px",
                  border: "1px solid var(--cr-border)",
                  borderRadius: "5px",
                  background: "var(--cr-surface)",
                  color: "var(--cr-foreground)",
                  padding: "8px 9px",
                  fontSize: "12px",
                }}
              />
            </label>
          </div>

          <label
            style={{
              display: "block",
              marginBottom: "10px",
              color: "var(--cr-foreground-muted)",
              fontSize: "11px",
            }}
          >
            Upload CSV, JSON, or text file
            <input
              type="file"
              accept=".csv,.json,.txt,text/csv,application/json,text/plain"
              onChange={(event) =>
                handleDatasetFile(event.target.files?.[0] ?? null)
              }
              style={{
                display: "block",
                marginTop: "5px",
                color: "var(--cr-foreground-secondary)",
                fontSize: "12px",
              }}
            />
          </label>

          <label
            style={{
              display: "block",
              color: "var(--cr-foreground-muted)",
              fontSize: "11px",
            }}
          >
            Paste CSV or JSON
            <textarea
              value={uploadContent}
              onChange={(event) => {
                setUploadContent(event.target.value);
                setUploadFileName(null);
              }}
              placeholder={DATASET_CSV_TEMPLATE}
              rows={8}
              style={{
                display: "block",
                width: "100%",
                boxSizing: "border-box",
                marginTop: "5px",
                border: "1px solid var(--cr-border)",
                borderRadius: "5px",
                background: "var(--cr-surface)",
                color: "var(--cr-foreground)",
                padding: "9px",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: "11px",
                resize: "vertical",
              }}
            />
          </label>

          <div
            style={{
              marginTop: "10px",
              border: "1px solid var(--cr-border)",
              borderRadius: "6px",
              background: "var(--cr-surface)",
              padding: "10px",
            }}
          >
            <div
              style={{
                color: "var(--cr-foreground-secondary)",
                fontSize: "11px",
                fontWeight: 700,
                marginBottom: "5px",
              }}
            >
              Required format
            </div>
            <pre
              style={{
                margin: 0,
                color: "var(--cr-foreground-muted)",
                fontSize: "10px",
                lineHeight: 1.5,
                whiteSpace: "pre-wrap",
              }}
            >
              {DATASET_CSV_TEMPLATE}
            </pre>
            <div
              style={{
                marginTop: "7px",
                color: "var(--cr-foreground-muted)",
                fontSize: "10px",
                lineHeight: 1.45,
              }}
            >
              Required columns: source_card, candidate_card, classification.
              Optional: reason. Existing old_card/new_card files and JSON arrays
              using the same field names are also accepted. Valid
              classifications: {ALL_CLASSIFICATIONS.join(", ")}.
            </div>
          </div>

          {uploadDatasetError && (
            <div
              role="alert"
              style={{
                marginTop: "10px",
                color: "var(--cr-danger)",
                fontSize: "12px",
              }}
            >
              {uploadDatasetError}
            </div>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              alignItems: "center",
              gap: "8px",
              marginTop: "12px",
            }}
          >
            {uploadFileName && (
              <span
                style={{
                  marginRight: "auto",
                  color: "var(--cr-foreground-muted)",
                  fontSize: "10px",
                }}
              >
                Loaded {uploadFileName}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowDatasetImporter(false)}
              style={{
                border: "1px solid var(--cr-border-strong)",
                borderRadius: "5px",
                background: "var(--cr-surface-elevated)",
                color: "var(--cr-foreground-secondary)",
                padding: "7px 11px",
                fontSize: "11px",
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImportDataset}
              disabled={uploadingDataset}
              style={{
                border: 0,
                borderRadius: "5px",
                background: uploadingDataset
                  ? "var(--cr-border-strong)"
                  : "var(--cr-secondary)",
                color: "#fff",
                padding: "8px 13px",
                fontSize: "11px",
                fontWeight: 700,
                cursor: uploadingDataset ? "wait" : "pointer",
              }}
            >
              {uploadingDataset ? "Saving…" : "Validate & save set"}
            </button>
          </div>
        </section>
      )}

      {/* Dataset & Sync Action Bar */}
      <div
        style={{
          background: "var(--cr-surface)",
          border: "1px solid var(--cr-border)",
          borderRadius: "8px",
          padding: "16px",
          marginBottom: "20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <div style={{ fontWeight: "600", fontSize: "14px" }}>
            Dataset:{" "}
            <span style={{ color: "var(--cr-secondary)" }}>
              {currentSetData.label}
            </span>
          </div>
          <div
            style={{
              fontSize: "12px",
              color: "var(--cr-foreground-muted)",
              marginTop: "4px",
            }}
          >
            {syncDetails ? (
              <>
                Synced Rev #{syncDetails.revision} • Hash:{" "}
                {syncDetails.content_hash?.slice(0, 16)}… • Resolved:{" "}
                {syncDetails.resolved_cases}/{syncDetails.total_cases}
              </>
            ) : (
              "Local dataset snapshot not yet synced to API"
            )}
          </div>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <button
            onClick={handleSyncDataset}
            disabled={syncStatus === "syncing"}
            style={{
              background: "var(--cr-surface-elevated)",
              color: "var(--cr-foreground)",
              border: "none",
              borderRadius: "6px",
              padding: "8px 14px",
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            {syncStatus === "syncing"
              ? "Syncing…"
              : syncStatus === "done"
                ? "✓ Synced"
                : "Sync Dataset"}
          </button>
          {syncDetails?.dataset_id && (
            <span
              style={{
                color:
                  prepareStatus === "error"
                    ? "var(--cr-danger)"
                    : prepareStatus === "queued"
                      ? "var(--cr-success)"
                      : "var(--cr-foreground-muted)",
                fontSize: "11px",
              }}
            >
              {prepareStatus === "preparing"
                ? "Preparing missing inputs automatically…"
                : prepareStatus === "queued"
                  ? "✓ Missing-input preparation queued"
                  : prepareStatus === "error"
                    ? "Automatic input preparation failed"
                    : "Missing inputs prepare automatically"}
            </span>
          )}
        </div>
      </div>

      {prepareMessage && (
        <div
          style={{
            background: "var(--cr-surface-elevated)",
            border: "1px solid #0284c7",
            borderRadius: "6px",
            padding: "10px 14px",
            fontSize: "13px",
            color: "var(--cr-secondary)",
            marginBottom: "20px",
          }}
        >
          {prepareMessage}
        </div>
      )}

      {/* Tab navigation */}
      <div
        style={{
          display: "flex",
          gap: "4px",
          borderBottom: "1px solid var(--cr-border)",
          marginBottom: "20px",
        }}
      >
        {[
          { id: "comparison", label: "Strategy Comparison" },
          { id: "suites", label: "Test Suites" },
          { id: "pairs", label: "Dataset Cases" },
          { id: "overview", label: "Overview" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            style={{
              background: "none",
              border: "none",
              borderBottom:
                activeTab === tab.id
                  ? "2px solid #38bdf8"
                  : "2px solid transparent",
              color:
                activeTab === tab.id
                  ? "var(--cr-secondary)"
                  : "var(--cr-foreground-muted)",
              padding: "10px 18px",
              fontWeight: activeTab === tab.id ? "bold" : "normal",
              cursor: "pointer",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "comparison" && (
        <div>
          {/* Test Suites entry-point */}
          <div
            style={{
              background: "var(--cr-surface)",
              border: "1px solid var(--cr-border)",
              borderRadius: "8px",
              padding: "14px 16px",
              marginBottom: "20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
            }}
          >
            <div>
              <span
                style={{
                  fontSize: "14px",
                  color: "var(--cr-foreground)",
                  fontWeight: 600,
                }}
              >
                Test Suites
              </span>
              <span
                style={{
                  marginLeft: "8px",
                  background: "var(--cr-surface-elevated)",
                  border: "1px solid var(--cr-border)",
                  borderRadius: "999px",
                  color: "var(--cr-foreground-muted)",
                  fontSize: "10px",
                  padding: "1px 7px",
                }}
              >
                {suites.length} saved
              </span>
              <p
                style={{
                  margin: "3px 0 0",
                  color: "var(--cr-foreground-muted)",
                  fontSize: "11px",
                }}
              >
                Saved comparison setups — run them again or view their latest
                results.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("suites")}
              style={{
                border: "1px solid var(--cr-border)",
                borderRadius: "6px",
                background: "var(--cr-surface-elevated)",
                color: "var(--cr-foreground-secondary)",
                padding: "7px 14px",
                fontSize: "12px",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              View Test Suites →
            </button>
          </div>

          {/* Strategy Controls Form */}
          <div
            style={{
              background: "var(--cr-surface-elevated)",
              border: "1px solid var(--cr-border)",
              borderRadius: "8px",
              padding: "20px",
              marginBottom: "24px",
            }}
          >
            <h3
              style={{
                fontSize: "16px",
                margin: "0 0 5px 0",
                color: "var(--cr-foreground)",
              }}
            >
              Configure Comparison Variants
            </h3>
            <div
              style={{
                color: "var(--cr-foreground-muted)",
                fontSize: "11px",
                marginBottom: "10px",
              }}
            >
              Add strategies from the toolbar. Selected variants appear in the
              comparison group below and can be configured independently.
            </div>

            <div
              aria-label="Available comparison strategies"
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "7px",
                padding: "10px",
                marginBottom: "14px",
                border: "1px solid var(--cr-border)",
                borderRadius: "7px",
                background: "var(--cr-surface)",
              }}
            >
              {strategies
                .filter((strategy) => !strategy.strategyKey)
                .map((strategy) => {
                  const alreadySelected = selectedStrategyKeys.includes(
                    strategy.key,
                  );
                  return (
                    <button
                      key={`toolbar-${strategy.key}`}
                      type="button"
                      title={`${strategy.description}${alreadySelected ? " Add another independently configured instance." : ""}`}
                      onClick={() => addStrategyFromToolbar(strategy)}
                      disabled={selectedStrategyKeys.length >= 10}
                      style={{
                        border: `1px solid ${alreadySelected ? "var(--cr-primary)" : "var(--cr-border-strong)"}`,
                        borderRadius: "5px",
                        background: alreadySelected
                          ? "var(--cr-primary-subtle)"
                          : "var(--cr-surface-elevated)",
                        color: "var(--cr-foreground)",
                        padding: "6px 9px",
                        fontSize: "11px",
                        fontWeight: 700,
                        cursor:
                          selectedStrategyKeys.length >= 10
                            ? "not-allowed"
                            : "pointer",
                        opacity: selectedStrategyKeys.length >= 10 ? 0.55 : 1,
                      }}
                    >
                      + {strategy.label}
                      {alreadySelected ? " (another)" : ""}
                    </button>
                  );
                })}
            </div>

            <div
              style={{
                border: "1px solid var(--cr-border-strong)",
                borderRadius: "8px",
                background: "var(--cr-background)",
                padding: "14px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  gap: "10px",
                  marginBottom: "12px",
                }}
              >
                <div
                  style={{
                    color: "var(--cr-foreground)",
                    fontSize: "13px",
                    fontWeight: 800,
                  }}
                >
                  Selected comparison
                </div>
                <div
                  style={{
                    color: "var(--cr-foreground-muted)",
                    fontSize: "10px",
                  }}
                >
                  {selectedStrategyKeys.length} of 10 variants
                </div>
              </div>

              {selectedStrategyKeys.length === 0 && (
                <div
                  style={{
                    padding: "18px",
                    marginBottom: "12px",
                    border: "1px dashed var(--cr-border-strong)",
                    borderRadius: "6px",
                    color: "var(--cr-foreground-muted)",
                    fontSize: "12px",
                    textAlign: "center",
                  }}
                >
                  Add a strategy from the toolbar to begin.
                </div>
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                  gap: "16px",
                  marginBottom: "16px",
                }}
              >
                {strategies
                  .filter((strategy) =>
                    selectedStrategyKeys.includes(strategy.key),
                  )
                  .map((strat) => {
                    const strategyKey = strat.strategyKey ?? strat.key;
                    const isSelected = selectedStrategyKeys.includes(strat.key);
                    const isBaseline = baselineKey === strat.key;
                    const selectedModifierKeys =
                      variantModifierKeys[strat.key] ?? [];
                    const updateModifierConfig = (
                      modifierKey: string,
                      nextConfig: Record<string, unknown>,
                    ) => {
                      setVariantModifierConfigs((current) => ({
                        ...current,
                        [strat.key]: {
                          ...current[strat.key],
                          [modifierKey]: nextConfig,
                        },
                      }));
                    };

                    return (
                      <div
                        key={strat.key}
                        style={{
                          background: "var(--cr-surface)",
                          border: `1px solid ${isSelected ? (isBaseline ? "var(--cr-secondary)" : "var(--cr-primary)") : "var(--cr-border)"}`,
                          borderRadius: "6px",
                          padding: "14px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: "8px",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              fontWeight: "600",
                            }}
                          >
                            {strat.label}
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => removeStrategyVariant(strat)}
                              title={`Remove ${strat.label} from this comparison`}
                              style={{
                                border: "1px solid var(--cr-danger)",
                                borderRadius: "4px",
                                background: "var(--cr-primary-subtle)",
                                color: "var(--cr-danger)",
                                padding: "2px 6px",
                                fontSize: "10px",
                                cursor: "pointer",
                              }}
                            >
                              Remove
                            </button>
                            <span
                              style={{
                                fontSize: "10px",
                                background: "var(--cr-surface-elevated)",
                                padding: "2px 6px",
                                borderRadius: "4px",
                              }}
                            >
                              {strat.version}
                            </span>
                          </div>
                        </div>

                        <p
                          style={{
                            fontSize: "12px",
                            color: "var(--cr-foreground-muted)",
                            margin: "0 0 12px 0",
                            minHeight: "32px",
                          }}
                        >
                          {strat.description}
                        </p>

                        {isSelected && (
                          <div
                            style={{
                              borderTop: "1px solid var(--cr-border)",
                              paddingTop: "8px",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                marginBottom: "8px",
                              }}
                            >
                              <input
                                type="radio"
                                id={`base-${strat.key}`}
                                name="baselineSelection"
                                checked={isBaseline}
                                onChange={() => setBaselineKey(strat.key)}
                              />
                              <label
                                htmlFor={`base-${strat.key}`}
                                style={{
                                  fontSize: "12px",
                                  color: isBaseline
                                    ? "var(--cr-secondary)"
                                    : "var(--cr-foreground-secondary)",
                                  cursor: "pointer",
                                }}
                              >
                                Set as Baseline
                              </label>
                            </div>

                            {(strategyKey === "replacement-vector-v1" ||
                              strategyKey === "replacement-vector-v2") && (
                              <div
                                style={{
                                  background: "var(--cr-surface)",
                                  padding: "8px",
                                  borderRadius: "4px",
                                  fontSize: "11px",
                                  color: "var(--cr-foreground-muted)",
                                }}
                              >
                                {strategyKey === "replacement-vector-v2" && (
                                  <div
                                    style={{
                                      marginBottom: "6px",
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                    }}
                                  >
                                    <span
                                      style={{
                                        fontWeight: "600",
                                        color: "var(--cr-secondary)",
                                      }}
                                    >
                                      Spread Sensitivity:
                                    </span>
                                    <input
                                      type="number"
                                      step="0.5"
                                      min="0.5"
                                      max="10"
                                      defaultValue={
                                        variantConfigs[strat.key]
                                          ?.sensitivity ??
                                        strat.defaultConfig?.sensitivity ??
                                        3.0
                                      }
                                      onChange={(e) => {
                                        const val =
                                          parseFloat(e.target.value) || 1.0;
                                        setVariantConfigs((prev) => ({
                                          ...prev,
                                          [strat.key]: {
                                            ...strat.defaultConfig,
                                            ...prev[strat.key],
                                            sensitivity: val,
                                          },
                                        }));
                                      }}
                                      style={{
                                        width: "45px",
                                        background:
                                          "var(--cr-input-background)",
                                        color: "var(--cr-foreground)",
                                        border:
                                          "1px solid var(--cr-border-strong)",
                                        borderRadius: "3px",
                                        padding: "2px 4px",
                                      }}
                                    />
                                  </div>
                                )}

                                <div
                                  style={{
                                    fontWeight: "600",
                                    marginBottom: "4px",
                                    color: "var(--cr-foreground-secondary)",
                                  }}
                                >
                                  Vector Weights:
                                </div>
                                <div
                                  style={{
                                    display: "grid",
                                    gridTemplateColumns: "1fr 1fr",
                                    gap: "6px",
                                  }}
                                >
                                  <label
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                    }}
                                  >
                                    Power:
                                    <input
                                      type="number"
                                      step="0.1"
                                      min="0"
                                      max="10"
                                      defaultValue={
                                        variantConfigs[strat.key]?.weights
                                          ?.power ??
                                        strat.defaultConfig?.weights?.power ??
                                        1.0
                                      }
                                      onChange={(e) => {
                                        const val =
                                          parseFloat(e.target.value) || 0;
                                        setVariantConfigs((prev) => ({
                                          ...prev,
                                          [strat.key]: {
                                            ...strat.defaultConfig,
                                            ...prev[strat.key],
                                            weights: {
                                              ...strat.defaultConfig?.weights,
                                              ...prev[strat.key]?.weights,
                                              power: val,
                                            },
                                          },
                                        }));
                                      }}
                                      style={{
                                        width: "45px",
                                        background:
                                          "var(--cr-input-background)",
                                        color: "var(--cr-foreground)",
                                        border:
                                          "1px solid var(--cr-border-strong)",
                                        borderRadius: "3px",
                                        padding: "2px 4px",
                                      }}
                                    />
                                  </label>
                                  <label
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                    }}
                                  >
                                    SameColor:
                                    <input
                                      type="number"
                                      step="0.1"
                                      min="0"
                                      max="10"
                                      defaultValue={
                                        variantConfigs[strat.key]?.weights
                                          ?.sameColor ??
                                        strat.defaultConfig?.weights
                                          ?.sameColor ??
                                        1.0
                                      }
                                      onChange={(e) => {
                                        const val =
                                          parseFloat(e.target.value) || 0;
                                        setVariantConfigs((prev) => ({
                                          ...prev,
                                          [strat.key]: {
                                            ...strat.defaultConfig,
                                            ...prev[strat.key],
                                            weights: {
                                              ...strat.defaultConfig?.weights,
                                              ...prev[strat.key]?.weights,
                                              sameColor: val,
                                            },
                                          },
                                        }));
                                      }}
                                      style={{
                                        width: "45px",
                                        background:
                                          "var(--cr-input-background)",
                                        color: "var(--cr-foreground)",
                                        border:
                                          "1px solid var(--cr-border-strong)",
                                        borderRadius: "3px",
                                        padding: "2px 4px",
                                      }}
                                    />
                                  </label>
                                  <label
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                    }}
                                  >
                                    CrossColor:
                                    <input
                                      type="number"
                                      step="0.1"
                                      min="0"
                                      max="10"
                                      defaultValue={
                                        variantConfigs[strat.key]?.weights
                                          ?.crossColor ??
                                        strat.defaultConfig?.weights
                                          ?.crossColor ??
                                        0.5
                                      }
                                      onChange={(e) => {
                                        const val =
                                          parseFloat(e.target.value) || 0;
                                        setVariantConfigs((prev) => ({
                                          ...prev,
                                          [strat.key]: {
                                            ...strat.defaultConfig,
                                            ...prev[strat.key],
                                            weights: {
                                              ...strat.defaultConfig?.weights,
                                              ...prev[strat.key]?.weights,
                                              crossColor: val,
                                            },
                                          },
                                        }));
                                      }}
                                      style={{
                                        width: "45px",
                                        background:
                                          "var(--cr-input-background)",
                                        color: "var(--cr-foreground)",
                                        border:
                                          "1px solid var(--cr-border-strong)",
                                        borderRadius: "3px",
                                        padding: "2px 4px",
                                      }}
                                    />
                                  </label>
                                </div>
                              </div>
                            )}

                            {strategyKey === "replacement-color-shift-v1" && (
                              <div
                                style={{
                                  background: "var(--cr-surface)",
                                  padding: "9px",
                                  borderRadius: "4px",
                                  fontSize: "11px",
                                  color: "var(--cr-foreground-muted)",
                                }}
                              >
                                <div
                                  style={{
                                    marginBottom: "7px",
                                    color: "var(--cr-foreground-secondary)",
                                    fontWeight: 700,
                                  }}
                                >
                                  Destination colors
                                </div>
                                <div
                                  style={{
                                    display: "flex",
                                    flexWrap: "wrap",
                                    gap: "6px",
                                    marginBottom: "9px",
                                  }}
                                >
                                  {COLOR_SHIFT_OPTIONS.map((option) => {
                                    const selectedColors =
                                      variantConfigs[strat.key]?.targetColors ??
                                      strat.defaultConfig?.targetColors ??
                                      [];
                                    const checked = selectedColors.includes(
                                      option.value,
                                    );
                                    return (
                                      <label
                                        key={option.value}
                                        title={option.label}
                                        style={{
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "4px",
                                          border: `1px solid ${checked ? option.color : "var(--cr-border)"}`,
                                          borderRadius: "5px",
                                          background: checked
                                            ? `${option.color}18`
                                            : "var(--cr-surface)",
                                          color: checked
                                            ? option.color
                                            : "var(--cr-foreground-muted)",
                                          padding: "4px 7px",
                                          cursor: "pointer",
                                          fontWeight: 700,
                                        }}
                                      >
                                        <input
                                          type="checkbox"
                                          aria-label={`Target ${option.label}`}
                                          checked={checked}
                                          onChange={(event) => {
                                            const nextColors = event.target
                                              .checked
                                              ? [
                                                  ...selectedColors,
                                                  option.value,
                                                ]
                                              : selectedColors.filter(
                                                  (color: string) =>
                                                    color !== option.value,
                                                );
                                            setVariantConfigs((prev) => ({
                                              ...prev,
                                              [strat.key]: {
                                                ...strat.defaultConfig,
                                                ...prev[strat.key],
                                                targetColors: nextColors,
                                              },
                                            }));
                                          }}
                                        />
                                        {option.label}
                                      </label>
                                    );
                                  })}
                                </div>

                                <label
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    gap: "8px",
                                    marginBottom: "7px",
                                  }}
                                >
                                  Match policy
                                  <select
                                    aria-label="Target color match policy"
                                    value={
                                      variantConfigs[strat.key]?.matchPolicy ??
                                      strat.defaultConfig?.matchPolicy ??
                                      "WITHIN_SELECTED"
                                    }
                                    onChange={(event) =>
                                      setVariantConfigs((prev) => ({
                                        ...prev,
                                        [strat.key]: {
                                          ...strat.defaultConfig,
                                          ...prev[strat.key],
                                          matchPolicy: event.target.value,
                                        },
                                      }))
                                    }
                                    style={{
                                      background: "var(--cr-input-background)",
                                      color: "var(--cr-foreground)",
                                      border:
                                        "1px solid var(--cr-border-strong)",
                                      borderRadius: "3px",
                                      padding: "4px 6px",
                                      fontSize: "10px",
                                    }}
                                  >
                                    <option value="WITHIN_SELECTED">
                                      Only selected colors
                                    </option>
                                    <option value="ANY_SELECTED">
                                      Any selected color
                                    </option>
                                    <option value="EXACT">
                                      Exact color identity
                                    </option>
                                  </select>
                                </label>

                                <label
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    marginBottom: "9px",
                                    color: "var(--cr-foreground-secondary)",
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={
                                      variantConfigs[strat.key]?.requireMatch ??
                                      strat.defaultConfig?.requireMatch ??
                                      true
                                    }
                                    onChange={(event) =>
                                      setVariantConfigs((prev) => ({
                                        ...prev,
                                        [strat.key]: {
                                          ...strat.defaultConfig,
                                          ...prev[strat.key],
                                          requireMatch: event.target.checked,
                                        },
                                      }))
                                    }
                                  />
                                  Exclude candidates outside the destination
                                </label>

                                <div
                                  style={{
                                    display: "grid",
                                    gridTemplateColumns: "1fr 1fr",
                                    gap: "7px",
                                  }}
                                >
                                  <label
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                      gap: "5px",
                                    }}
                                  >
                                    Match bonus
                                    <input
                                      type="number"
                                      min="0"
                                      max="50"
                                      step="1"
                                      value={
                                        variantConfigs[strat.key]?.matchBonus ??
                                        strat.defaultConfig?.matchBonus ??
                                        24
                                      }
                                      onChange={(event) =>
                                        setVariantConfigs((prev) => ({
                                          ...prev,
                                          [strat.key]: {
                                            ...strat.defaultConfig,
                                            ...prev[strat.key],
                                            matchBonus: Number(
                                              event.target.value,
                                            ),
                                          },
                                        }))
                                      }
                                      style={{
                                        width: "42px",
                                        background:
                                          "var(--cr-input-background)",
                                        color: "var(--cr-foreground)",
                                        border:
                                          "1px solid var(--cr-border-strong)",
                                        borderRadius: "3px",
                                        padding: "2px 4px",
                                      }}
                                    />
                                  </label>
                                  <label
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                      gap: "5px",
                                    }}
                                  >
                                    Mismatch penalty
                                    <input
                                      type="number"
                                      min="0"
                                      max="50"
                                      step="1"
                                      value={
                                        variantConfigs[strat.key]
                                          ?.mismatchPenalty ??
                                        strat.defaultConfig?.mismatchPenalty ??
                                        24
                                      }
                                      onChange={(event) =>
                                        setVariantConfigs((prev) => ({
                                          ...prev,
                                          [strat.key]: {
                                            ...strat.defaultConfig,
                                            ...prev[strat.key],
                                            mismatchPenalty: Number(
                                              event.target.value,
                                            ),
                                          },
                                        }))
                                      }
                                      style={{
                                        width: "42px",
                                        background:
                                          "var(--cr-input-background)",
                                        color: "var(--cr-foreground)",
                                        border:
                                          "1px solid var(--cr-border-strong)",
                                        borderRadius: "3px",
                                        padding: "2px 4px",
                                      }}
                                    />
                                  </label>
                                </div>
                              </div>
                            )}

                            <div
                              style={{
                                marginTop: "10px",
                                background: "var(--cr-surface)",
                                border: "1px solid var(--cr-border)",
                                borderRadius: "5px",
                                padding: "9px",
                              }}
                            >
                              <div
                                style={{
                                  color: "var(--cr-foreground)",
                                  fontSize: "11px",
                                  fontWeight: 750,
                                  marginBottom: "3px",
                                }}
                              >
                                Modifier strategies
                              </div>
                              <div
                                style={{
                                  color: "var(--cr-foreground-muted)",
                                  fontSize: "9px",
                                  lineHeight: 1.4,
                                  marginBottom: "8px",
                                }}
                              >
                                Select any number. Modifiers run after this
                                replacement strategy and may change eligibility
                                or adjust its score.
                              </div>

                              {modifierStrategies.map((modifier) => {
                                const modifierSelected =
                                  selectedModifierKeys.includes(modifier.key);
                                const modifierConfig =
                                  variantModifierConfigs[strat.key]?.[
                                    modifier.key
                                  ] ??
                                  modifier.defaultConfig ??
                                  {};
                                return (
                                  <div
                                    key={modifier.key}
                                    style={{
                                      borderTop: "1px solid #1e293b",
                                      padding: "7px 0",
                                    }}
                                  >
                                    <label
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "6px",
                                        color: modifierSelected
                                          ? "var(--cr-primary)"
                                          : "var(--cr-foreground-secondary)",
                                        cursor: "pointer",
                                        fontSize: "11px",
                                        fontWeight: 650,
                                      }}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={modifierSelected}
                                        onChange={(event) =>
                                          setVariantModifierKeys((current) => {
                                            const existing =
                                              current[strat.key] ?? [];
                                            return {
                                              ...current,
                                              [strat.key]: event.target.checked
                                                ? [...existing, modifier.key]
                                                : existing.filter(
                                                    (key) =>
                                                      key !== modifier.key,
                                                  ),
                                            };
                                          })
                                        }
                                      />
                                      {modifier.label}
                                    </label>
                                    <div
                                      style={{
                                        margin: "3px 0 0 22px",
                                        color: "var(--cr-foreground-muted)",
                                        fontSize: "9px",
                                        lineHeight: 1.35,
                                      }}
                                    >
                                      {modifier.description}
                                    </div>

                                    {modifierSelected &&
                                      modifier.key ===
                                        "modifier-color-shift-v1" && (
                                        <div style={{ margin: "8px 0 0 22px" }}>
                                          <div
                                            style={{
                                              display: "flex",
                                              flexWrap: "wrap",
                                              gap: "5px",
                                              marginBottom: "7px",
                                            }}
                                          >
                                            {COLOR_SHIFT_OPTIONS.map(
                                              (option) => {
                                                const colors =
                                                  modifierConfig.targetColors ??
                                                  [];
                                                const checked = colors.includes(
                                                  option.value,
                                                );
                                                return (
                                                  <label
                                                    key={option.value}
                                                    style={{
                                                      display: "inline-flex",
                                                      alignItems: "center",
                                                      gap: "3px",
                                                      border: `1px solid ${checked ? option.color : "var(--cr-border)"}`,
                                                      borderRadius: "4px",
                                                      padding: "3px 6px",
                                                      color: checked
                                                        ? option.color
                                                        : "var(--cr-foreground-muted)",
                                                      cursor: "pointer",
                                                      fontSize: "9px",
                                                    }}
                                                  >
                                                    <input
                                                      type="checkbox"
                                                      checked={checked}
                                                      onChange={(event) =>
                                                        updateModifierConfig(
                                                          modifier.key,
                                                          {
                                                            ...modifier.defaultConfig,
                                                            ...modifierConfig,
                                                            targetColors: event
                                                              .target.checked
                                                              ? [
                                                                  ...colors,
                                                                  option.value,
                                                                ]
                                                              : colors.filter(
                                                                  (
                                                                    color: string,
                                                                  ) =>
                                                                    color !==
                                                                    option.value,
                                                                ),
                                                          },
                                                        )
                                                      }
                                                    />
                                                    {option.label}
                                                  </label>
                                                );
                                              },
                                            )}
                                          </div>
                                          <div
                                            style={{
                                              display: "grid",
                                              gridTemplateColumns: "1fr 1fr",
                                              gap: "6px",
                                            }}
                                          >
                                            <label
                                              style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "5px",
                                                color:
                                                  "var(--cr-foreground-secondary)",
                                                fontSize: "9px",
                                              }}
                                            >
                                              <input
                                                type="checkbox"
                                                checked={
                                                  modifierConfig.requireMatch ??
                                                  true
                                                }
                                                onChange={(event) =>
                                                  updateModifierConfig(
                                                    modifier.key,
                                                    {
                                                      ...modifier.defaultConfig,
                                                      ...modifierConfig,
                                                      requireMatch:
                                                        event.target.checked,
                                                    },
                                                  )
                                                }
                                              />
                                              Hard color eligibility
                                            </label>
                                            <select
                                              aria-label={`${strat.label} color modifier match policy`}
                                              value={
                                                modifierConfig.matchPolicy ??
                                                "WITHIN_SELECTED"
                                              }
                                              onChange={(event) =>
                                                updateModifierConfig(
                                                  modifier.key,
                                                  {
                                                    ...modifier.defaultConfig,
                                                    ...modifierConfig,
                                                    matchPolicy:
                                                      event.target.value,
                                                  },
                                                )
                                              }
                                              style={{
                                                background:
                                                  "var(--cr-input-background)",
                                                color: "var(--cr-foreground)",
                                                border:
                                                  "1px solid var(--cr-border-strong)",
                                                borderRadius: "3px",
                                                padding: "3px",
                                                fontSize: "9px",
                                              }}
                                            >
                                              <option value="WITHIN_SELECTED">
                                                Only selected colors
                                              </option>
                                              <option value="ANY_SELECTED">
                                                Any selected color
                                              </option>
                                              <option value="EXACT">
                                                Exact color identity
                                              </option>
                                            </select>
                                          </div>
                                        </div>
                                      )}

                                    {modifierSelected &&
                                      (modifier.key === "modifier-synergy-v1" ||
                                        modifier.key ===
                                          "modifier-synergy-v2") && (
                                        <div style={{ marginLeft: "22px" }}>
                                          <label
                                            style={{
                                              display: "flex",
                                              justifyContent: "space-between",
                                              alignItems: "center",
                                              marginTop: "7px",
                                              color:
                                                "var(--cr-foreground-secondary)",
                                              fontSize: "9px",
                                            }}
                                          >
                                            Deck support bonus
                                            <input
                                              type="number"
                                              min="0"
                                              max="25"
                                              step="0.5"
                                              value={
                                                modifierConfig.contextCardBonus ??
                                                2
                                              }
                                              onChange={(event) =>
                                                updateModifierConfig(
                                                  modifier.key,
                                                  {
                                                    ...modifier.defaultConfig,
                                                    ...modifierConfig,
                                                    contextCardBonus: Number(
                                                      event.target.value,
                                                    ),
                                                  },
                                                )
                                              }
                                              style={{
                                                width: "44px",
                                                background:
                                                  "var(--cr-input-background)",
                                                color: "var(--cr-foreground)",
                                                border:
                                                  "1px solid var(--cr-border-strong)",
                                                borderRadius: "3px",
                                                padding: "2px 4px",
                                              }}
                                            />
                                          </label>
                                          <label
                                            style={{
                                              display: "flex",
                                              justifyContent: "space-between",
                                              alignItems: "center",
                                              marginTop: "7px",
                                              color:
                                                "var(--cr-foreground-secondary)",
                                              fontSize: "9px",
                                            }}
                                          >
                                            Lost deck support penalty
                                            <input
                                              type="number"
                                              min="0"
                                              max="25"
                                              step="0.5"
                                              value={
                                                modifierConfig.contextCardPenalty ??
                                                2
                                              }
                                              onChange={(event) =>
                                                updateModifierConfig(
                                                  modifier.key,
                                                  {
                                                    ...modifier.defaultConfig,
                                                    ...modifierConfig,
                                                    contextCardPenalty: Number(
                                                      event.target.value,
                                                    ),
                                                  },
                                                )
                                              }
                                              style={{
                                                width: "44px",
                                                background:
                                                  "var(--cr-input-background)",
                                                color: "var(--cr-foreground)",
                                                border:
                                                  "1px solid var(--cr-border-strong)",
                                                borderRadius: "3px",
                                                padding: "2px 4px",
                                              }}
                                            />
                                          </label>
                                          <label
                                            style={{
                                              display: "flex",
                                              justifyContent: "space-between",
                                              alignItems: "center",
                                              marginTop: "7px",
                                              color:
                                                "var(--cr-foreground-secondary)",
                                              fontSize: "9px",
                                            }}
                                          >
                                            Rules-text ability bonus
                                            <input
                                              type="number"
                                              min="0"
                                              max="40"
                                              step="1"
                                              value={
                                                modifierConfig.abilityTextBonus ??
                                                16
                                              }
                                              onChange={(event) =>
                                                updateModifierConfig(
                                                  modifier.key,
                                                  {
                                                    ...modifier.defaultConfig,
                                                    ...modifierConfig,
                                                    abilityTextBonus: Number(
                                                      event.target.value,
                                                    ),
                                                  },
                                                )
                                              }
                                              style={{
                                                width: "44px",
                                                background:
                                                  "var(--cr-input-background)",
                                                color: "var(--cr-foreground)",
                                                border:
                                                  "1px solid var(--cr-border-strong)",
                                                borderRadius: "3px",
                                                padding: "2px 4px",
                                              }}
                                            />
                                          </label>
                                          <label
                                            style={{
                                              display: "flex",
                                              justifyContent: "space-between",
                                              alignItems: "center",
                                              marginTop: "7px",
                                              color:
                                                "var(--cr-foreground-secondary)",
                                              fontSize: "9px",
                                            }}
                                          >
                                            Lost rules-text support penalty
                                            <input
                                              type="number"
                                              min="0"
                                              max="40"
                                              step="1"
                                              value={
                                                modifierConfig.abilityTextPenalty ??
                                                16
                                              }
                                              onChange={(event) =>
                                                updateModifierConfig(
                                                  modifier.key,
                                                  {
                                                    ...modifier.defaultConfig,
                                                    ...modifierConfig,
                                                    abilityTextPenalty: Number(
                                                      event.target.value,
                                                    ),
                                                  },
                                                )
                                              }
                                              style={{
                                                width: "44px",
                                                background:
                                                  "var(--cr-input-background)",
                                                color: "var(--cr-foreground)",
                                                border:
                                                  "1px solid var(--cr-border-strong)",
                                                borderRadius: "3px",
                                                padding: "2px 4px",
                                              }}
                                            />
                                          </label>
                                          <label
                                            style={{
                                              display: "flex",
                                              justifyContent: "space-between",
                                              alignItems: "center",
                                              marginTop: "7px",
                                              color:
                                                "var(--cr-foreground-secondary)",
                                              fontSize: "9px",
                                            }}
                                          >
                                            Minimum base score for bonus
                                            <input
                                              type="number"
                                              min="0"
                                              max="100"
                                              value={
                                                modifierConfig.minimumBaseScoreForPositiveSynergy ??
                                                49
                                              }
                                              onChange={(event) =>
                                                updateModifierConfig(
                                                  modifier.key,
                                                  {
                                                    ...modifier.defaultConfig,
                                                    ...modifierConfig,
                                                    minimumBaseScoreForPositiveSynergy:
                                                      Number(
                                                        event.target.value,
                                                      ),
                                                  },
                                                )
                                              }
                                              style={{
                                                width: "44px",
                                                background:
                                                  "var(--cr-input-background)",
                                                color: "var(--cr-foreground)",
                                                border:
                                                  "1px solid var(--cr-border-strong)",
                                                borderRadius: "3px",
                                                padding: "2px 4px",
                                              }}
                                            />
                                          </label>
                                          <label
                                            style={{
                                              display: "flex",
                                              justifyContent: "space-between",
                                              alignItems: "center",
                                              marginTop: "7px",
                                              color:
                                                "var(--cr-foreground-secondary)",
                                              fontSize: "9px",
                                            }}
                                          >
                                            Maximum score adjustment
                                            <input
                                              type="number"
                                              min="0"
                                              max="50"
                                              value={
                                                modifierConfig.maximumAdjustment ??
                                                20
                                              }
                                              onChange={(event) =>
                                                updateModifierConfig(
                                                  modifier.key,
                                                  {
                                                    ...modifier.defaultConfig,
                                                    ...modifierConfig,
                                                    maximumAdjustment: Number(
                                                      event.target.value,
                                                    ),
                                                  },
                                                )
                                              }
                                              style={{
                                                width: "44px",
                                                background:
                                                  "var(--cr-input-background)",
                                                color: "var(--cr-foreground)",
                                                border:
                                                  "1px solid var(--cr-border-strong)",
                                                borderRadius: "3px",
                                                padding: "2px 4px",
                                              }}
                                            />
                                          </label>
                                        </div>
                                      )}

                                    {modifierSelected &&
                                      modifier.key ===
                                        "modifier-hard-eligibility-v1" && (
                                        <div
                                          style={{
                                            margin: "7px 0 0 22px",
                                            color: "var(--cr-foreground-muted)",
                                            fontSize: "9px",
                                          }}
                                        >
                                          <div style={{ marginBottom: "6px" }}>
                                            {
                                              (modifierConfig.rules ?? [])
                                                .length
                                            }{" "}
                                            versioned rules;{" "}
                                            {
                                              (
                                                modifierConfig.rules ?? []
                                              ).filter(
                                                (rule: any) =>
                                                  rule.enabled_by_default,
                                              ).length
                                            }{" "}
                                            enabled by default.
                                          </div>
                                          <details
                                            style={{ marginBottom: "7px" }}
                                          >
                                            <summary
                                              style={{
                                                cursor: "pointer",
                                                color: "var(--cr-primary)",
                                              }}
                                            >
                                              View hard eligibility rule dataset
                                            </summary>
                                            <div
                                              style={{
                                                maxHeight: "180px",
                                                overflowY: "auto",
                                                marginTop: "5px",
                                                border:
                                                  "1px solid var(--cr-border)",
                                                borderRadius: "4px",
                                              }}
                                            >
                                              {(modifierConfig.rules ?? []).map(
                                                (rule: any) => (
                                                  <div
                                                    key={`${rule.rule_name}-${rule.rejection_code}`}
                                                    style={{
                                                      padding: "5px 6px",
                                                      borderBottom:
                                                        "1px solid #1e293b",
                                                    }}
                                                  >
                                                    <div
                                                      style={{
                                                        color:
                                                          "var(--cr-foreground)",
                                                        fontWeight: 650,
                                                      }}
                                                    >
                                                      {rule.rule_name} ·{" "}
                                                      {rule.rejection_code}
                                                    </div>
                                                    <div
                                                      style={{
                                                        marginTop: "2px",
                                                        color:
                                                          "var(--cr-foreground-muted)",
                                                      }}
                                                    >
                                                      {rule.scope} /{" "}
                                                      {rule.operator} /{" "}
                                                      {rule.enabled_by_default
                                                        ? "default on"
                                                        : "default off"}{" "}
                                                      — {rule.description}
                                                    </div>
                                                  </div>
                                                ),
                                              )}
                                            </div>
                                          </details>
                                          <label
                                            style={{
                                              display: "flex",
                                              justifyContent: "space-between",
                                              alignItems: "center",
                                              gap: "8px",
                                            }}
                                          >
                                            Format rules
                                            <select
                                              value={
                                                modifierConfig.format ?? ""
                                              }
                                              onChange={(event) => {
                                                const next = {
                                                  ...modifier.defaultConfig,
                                                  ...modifierConfig,
                                                };
                                                if (event.target.value)
                                                  next.format =
                                                    event.target.value;
                                                else delete next.format;
                                                updateModifierConfig(
                                                  modifier.key,
                                                  next,
                                                );
                                              }}
                                              style={{
                                                background:
                                                  "var(--cr-input-background)",
                                                color: "var(--cr-foreground)",
                                                border:
                                                  "1px solid var(--cr-border-strong)",
                                                borderRadius: "3px",
                                                padding: "3px",
                                                fontSize: "9px",
                                              }}
                                            >
                                              <option value="">
                                                No format selected
                                              </option>
                                              <option value="standard">
                                                Standard
                                              </option>
                                              <option value="pioneer">
                                                Pioneer
                                              </option>
                                              <option value="modern">
                                                Modern
                                              </option>
                                              <option value="legacy">
                                                Legacy
                                              </option>
                                              <option value="vintage">
                                                Vintage
                                              </option>
                                              <option value="pauper">
                                                Pauper
                                              </option>
                                              <option value="commander">
                                                Commander
                                              </option>
                                            </select>
                                          </label>
                                        </div>
                                      )}

                                    {modifierSelected &&
                                      ADVANCED_CONTEXT_MODIFIER_KEYS.has(
                                        modifier.key,
                                      ) && (
                                        <ModifierJsonConfigEditor
                                          value={modifierConfig}
                                          onChange={(nextConfig) =>
                                            updateModifierConfig(
                                              modifier.key,
                                              nextConfig,
                                            )
                                          }
                                        />
                                      )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>

              {usesDeckContext && (
                <DeckContextCardPicker
                  cards={abilitySynergyBiasCards}
                  onChange={setAbilitySynergyBiasCards}
                  savedDecks={savedCoreRecDecks}
                  savedDecksLoading={savedCoreRecDecksLoading}
                  savedDecksError={savedCoreRecDecksError}
                  selectedSavedDeckId={selectedSavedCoreRecDeckId}
                  onSelectedSavedDeckIdChange={setSelectedSavedCoreRecDeckId}
                  onRefreshSavedDecks={loadSavedCoreRecDecks}
                />
              )}

              {/* Run Policy Controls */}
              <div
                style={{
                  display: "flex",
                  gap: "20px",
                  flexWrap: "wrap",
                  alignItems: "center",
                  borderTop: "1px solid var(--cr-border)",
                  paddingTop: "16px",
                }}
              >
                <div
                  style={{ display: "flex", alignItems: "center", gap: "8px" }}
                >
                  <span
                    style={{
                      fontSize: "13px",
                      color: "var(--cr-foreground-muted)",
                    }}
                  >
                    Mode:
                  </span>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as any)}
                    style={{
                      background: "var(--cr-surface)",
                      color: "var(--cr-foreground)",
                      border: "1px solid var(--cr-border)",
                      borderRadius: "4px",
                      padding: "6px 10px",
                      fontSize: "13px",
                    }}
                  >
                    <option value="RANKING">
                      RANKING (Full Candidate Universe)
                    </option>
                    <option value="PAIR_ONLY">
                      PAIR_ONLY (Fast Labeled Pairs)
                    </option>
                  </select>
                </div>

                <div
                  style={{ display: "flex", alignItems: "center", gap: "8px" }}
                >
                  <span
                    style={{
                      fontSize: "13px",
                      color: "var(--cr-foreground-muted)",
                    }}
                  >
                    Score Pass ≥
                  </span>
                  <input
                    type="number"
                    value={scoreThreshold}
                    onChange={(e) => setScoreThreshold(Number(e.target.value))}
                    style={{
                      width: "60px",
                      background: "var(--cr-surface)",
                      color: "var(--cr-foreground)",
                      border: "1px solid var(--cr-border)",
                      borderRadius: "4px",
                      padding: "6px",
                      fontSize: "13px",
                    }}
                  />
                </div>

                <div
                  style={{ display: "flex", alignItems: "center", gap: "8px" }}
                >
                  <span
                    style={{
                      fontSize: "13px",
                      color: "var(--cr-foreground-muted)",
                    }}
                  >
                    Rank Pass ≤
                  </span>
                  <input
                    type="number"
                    value={rankThreshold}
                    onChange={(e) => setRankThreshold(Number(e.target.value))}
                    style={{
                      width: "60px",
                      background: "var(--cr-surface)",
                      color: "var(--cr-foreground)",
                      border: "1px solid var(--cr-border)",
                      borderRadius: "4px",
                      padding: "6px",
                      fontSize: "13px",
                    }}
                  />
                </div>

                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "13px",
                    color: "var(--cr-foreground-muted)",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={forceRecompute}
                    onChange={(e) => setForceRecompute(e.target.checked)}
                  />
                  Force rerun
                </label>

                <button
                  onClick={handleRunComparison}
                  disabled={
                    runLoading ||
                    selectedStrategyKeys.length < 1 ||
                    !baselineKey
                  }
                  style={{
                    marginLeft: "auto",
                    background:
                      selectedStrategyKeys.length >= 1
                        ? "var(--cr-primary)"
                        : "var(--cr-border-strong)",
                    color: "#fff",
                    border: "none",
                    borderRadius: "6px",
                    padding: "10px 20px",
                    fontSize: "14px",
                    fontWeight: "bold",
                    cursor:
                      selectedStrategyKeys.length >= 1
                        ? "pointer"
                        : "not-allowed",
                  }}
                >
                  {runLoading
                    ? "Submitting…"
                    : selectedStrategyKeys.length === 1
                      ? "Run Evaluation"
                      : "Run Comparison"}
                </button>
              </div>
            </div>
          </div>

          {runError && (
            <div
              style={{
                background: "var(--cr-primary-subtle)",
                border: "1px solid #ef4444",
                borderRadius: "6px",
                padding: "12px",
                color: "var(--cr-danger)",
                marginBottom: "20px",
                fontSize: "13px",
              }}
            >
              {runError}
            </div>
          )}
        </div>
      )}

      {/* Active Run Status & Summary */}
      {runData && (
        <>
          {!resultsDrawerOpen && (
            <button
              type="button"
              onClick={() => setResultsDrawerOpen(true)}
              style={{
                position: "fixed",
                right: "18px",
                bottom: "18px",
                zIndex: 30,
                display: "flex",
                alignItems: "center",
                gap: "8px",
                border: "1px solid var(--cr-secondary)",
                borderRadius: "999px",
                background: "var(--cr-secondary)",
                color: "var(--cr-primary-foreground)",
                padding: "10px 15px",
                fontSize: "12px",
                fontWeight: 700,
                boxShadow: "0 10px 30px rgba(0, 0, 0, 0.35)",
                cursor: "pointer",
              }}
            >
              Results &amp; regressions
              <span aria-hidden="true">‹</span>
            </button>
          )}

          {resultsDrawerOpen && (
            <div
              aria-hidden="true"
              onClick={() => setResultsDrawerOpen(false)}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 20,
                background: "rgba(0, 0, 0, 0.48)",
                backdropFilter: "blur(2px)",
              }}
            />
          )}

          <aside
            role="dialog"
            aria-modal="true"
            aria-hidden={!resultsDrawerOpen}
            aria-label="Case results and regressions"
            style={{
              position: "fixed",
              top: 0,
              right: 0,
              zIndex: 30,
              display: "flex",
              flexDirection: "column",
              width: "min(1180px, 96vw)",
              height: "100%",
              overflow: "hidden",
              background: "var(--cr-surface)",
              borderLeft: "1px solid #334155",
              boxShadow: "-18px 0 48px rgba(0, 0, 0, 0.5)",
              visibility: resultsDrawerOpen ? "visible" : "hidden",
              pointerEvents: resultsDrawerOpen ? "auto" : "none",
              transform: resultsDrawerOpen
                ? "translateX(0)"
                : "translateX(100%)",
              transition: resultsDrawerOpen
                ? "transform 260ms cubic-bezier(0.4, 0, 0.2, 1)"
                : "transform 260ms cubic-bezier(0.4, 0, 0.2, 1), visibility 0s linear 260ms",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                padding: "14px 18px",
                borderBottom: "1px solid var(--cr-border)",
                background: "var(--cr-surface)",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    color: "var(--cr-foreground-muted)",
                    fontSize: "10px",
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                  }}
                >
                  {runData.suite ? "Test suite" : "Validation run"}
                </div>
                <h2
                  style={{
                    margin: "2px 0 0",
                    color: "var(--cr-foreground)",
                    fontSize: "18px",
                  }}
                >
                  {runData.suite?.name ??
                    (isStandaloneRun
                      ? "Case Results"
                      : "Case Results & Regressions")}
                </h2>
                {runData.suite?.description && (
                  <p
                    style={{
                      margin: "4px 0 0",
                      maxWidth: "760px",
                      color: "var(--cr-foreground-muted)",
                      fontSize: "11px",
                      lineHeight: 1.4,
                    }}
                  >
                    {runData.suite.description}
                  </p>
                )}
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                {["COMPLETED", "PARTIAL", "FAILED"].includes(
                  runData.status,
                ) && (
                  <>
                    <button
                      type="button"
                      onClick={handleRerunActiveRun}
                      disabled={rerunningRunId === activeRunId}
                      style={{
                        border: "1px solid #7c3aed",
                        borderRadius: "6px",
                        background: "var(--cr-primary)",
                        color: "#fff",
                        padding: "8px 12px",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor:
                          rerunningRunId === activeRunId ? "wait" : "pointer",
                        opacity: rerunningRunId === activeRunId ? 0.7 : 1,
                      }}
                    >
                      {rerunningRunId === activeRunId
                        ? "Starting…"
                        : "Run again"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSuiteError(null);
                        setSuiteMessage(null);
                        setSuiteSaveDialogOpen(true);
                      }}
                      style={{
                        border: "1px solid #0284c7",
                        borderRadius: "6px",
                        background: "var(--cr-secondary)",
                        color: "#fff",
                        padding: "8px 12px",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Save
                    </button>
                  </>
                )}
                <button
                  type="button"
                  aria-label="Close case results"
                  onClick={() => setResultsDrawerOpen(false)}
                  style={{
                    display: "grid",
                    placeItems: "center",
                    width: "32px",
                    height: "32px",
                    border: "1px solid var(--cr-border-strong)",
                    borderRadius: "6px",
                    background: "transparent",
                    color: "var(--cr-foreground-secondary)",
                    cursor: "pointer",
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {backgroundRun && backgroundRun.id !== activeRunId && (
              <div
                role="status"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  padding: "9px 18px",
                  borderBottom: "1px solid var(--cr-border)",
                  background: "var(--cr-primary-subtle)",
                  color: "var(--cr-foreground-secondary)",
                  fontSize: "11px",
                }}
              >
                <span>
                  Running a new <strong>{backgroundRun.suiteName}</strong> test.
                  These existing results remain visible.
                </span>
                <button
                  type="button"
                  onClick={() => handleViewRun(backgroundRun.id)}
                  style={{
                    border: "1px solid var(--cr-primary)",
                    borderRadius: "5px",
                    background: "var(--cr-surface)",
                    color: "var(--cr-primary)",
                    padding: "5px 9px",
                    fontSize: "10px",
                    fontWeight: 700,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  View running test
                </button>
              </div>
            )}

            <div
              style={{
                flex: 1,
                overflowY: "auto",
                padding: "16px",
              }}
            >
              <div
                style={{
                  background: "var(--cr-surface)",
                  border: "1px solid var(--cr-border)",
                  borderRadius: "8px",
                  padding: "18px",
                  marginBottom: "16px",
                }}
              >
                <button
                  type="button"
                  aria-expanded={runDetailsExpanded}
                  aria-controls="validation-run-details"
                  onClick={() => setRunDetailsExpanded((expanded) => !expanded)}
                  style={{
                    width: "100%",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    border: 0,
                    background: "transparent",
                    color: "inherit",
                    padding: 0,
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  <div>
                    <span style={{ fontSize: "16px", fontWeight: "bold" }}>
                      Run #
                      {(
                        runData.id ??
                        runData.run_id ??
                        activeRunId ??
                        ""
                      ).slice(0, 10)}
                    </span>
                    <span
                      style={{
                        marginLeft: "10px",
                        fontSize: "12px",
                        padding: "3px 8px",
                        borderRadius: "4px",
                        background:
                          runData.status === "COMPLETED"
                            ? "var(--cr-success)"
                            : "var(--cr-warning)",
                        color: "#fff",
                      }}
                    >
                      {runData.status ?? "PENDING"} ({runData.progress ?? 0}
                      %)
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      color: "var(--cr-foreground-muted)",
                      fontSize: "12px",
                    }}
                  >
                    <span>
                      {isStandaloneRun ? "Variant" : "Baseline"}:{" "}
                      <strong style={{ color: "var(--cr-secondary)" }}>
                        <CompactVariantName
                          name={runData.baselineVariantKey ?? baselineKey}
                        />
                      </strong>
                    </span>
                    <span
                      style={{
                        color: "var(--cr-foreground-secondary)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {runDetailsExpanded ? "Hide details" : "Show details"}{" "}
                      <span aria-hidden="true">
                        {runDetailsExpanded ? "▴" : "▾"}
                      </span>
                    </span>
                  </div>
                </button>

                {/* Variant Quality Metrics Comparison Table */}
                {runDetailsExpanded && runData.variants && (
                  <div
                    id="validation-run-details"
                    style={{ overflowX: "auto", marginTop: "16px" }}
                  >
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: "13px",
                        textAlign: "left",
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            borderBottom: "1px solid var(--cr-border)",
                            color: "var(--cr-foreground-muted)",
                          }}
                        >
                          <th style={{ padding: "8px" }}>Metric</th>
                          {runData.variants.map((v: any) => (
                            <th key={v.variantKey} style={{ padding: "8px" }}>
                              <CompactVariantName name={v.variantKey} />{" "}
                              {!isStandaloneRun &&
                              v.variantKey === runData.baselineVariantKey
                                ? "(Baseline)"
                                : ""}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr
                          style={{ borderBottom: "1px solid var(--cr-border)" }}
                        >
                          <td style={{ padding: "8px", fontWeight: "bold" }}>
                            <MetricLabel
                              label="Quality Index (0-100)"
                              help="Weighted overall quality score: 30% Strict Hit@10, 20% MRR, 20% Classification Macro-F1, 15% Strict Precision, and 15% negative specificity. Higher is better."
                            />
                          </td>
                          {runData.variants.map((v: any) => (
                            <td
                              key={v.variantKey}
                              style={{
                                padding: "8px",
                                color: "var(--cr-secondary)",
                                fontWeight: "bold",
                              }}
                            >
                              {v.metrics?.qualityIndex !== null &&
                              v.metrics?.qualityIndex !== undefined
                                ? v.metrics.qualityIndex.toFixed(1)
                                : "N/A"}
                            </td>
                          ))}
                        </tr>
                        <tr
                          style={{ borderBottom: "1px solid var(--cr-border)" }}
                        >
                          <td style={{ padding: "8px" }}>
                            <MetricLabel
                              label="Strict Hit@10"
                              help="Percentage of positive test cases whose expected candidate appears in the first 10 ranked results. Higher is better."
                            />
                          </td>
                          {runData.variants.map((v: any) => (
                            <td key={v.variantKey} style={{ padding: "8px" }}>
                              {v.metrics?.ranking?.hitAt10 !== undefined
                                ? `${(v.metrics.ranking.hitAt10 * 100).toFixed(1)}%`
                                : "N/A"}
                            </td>
                          ))}
                        </tr>
                        <tr
                          style={{ borderBottom: "1px solid var(--cr-border)" }}
                        >
                          <td style={{ padding: "8px" }}>
                            <MetricLabel
                              label="MRR"
                              help="Mean Reciprocal Rank: averages 1 divided by the expected candidate's rank, so results near rank 1 receive more credit. Higher is better."
                            />
                          </td>
                          {runData.variants.map((v: any) => (
                            <td key={v.variantKey} style={{ padding: "8px" }}>
                              {v.metrics?.ranking?.mrr !== undefined
                                ? v.metrics.ranking.mrr.toFixed(3)
                                : "N/A"}
                            </td>
                          ))}
                        </tr>
                        <tr
                          style={{ borderBottom: "1px solid var(--cr-border)" }}
                        >
                          <td style={{ padding: "8px" }}>
                            <MetricLabel
                              label="Classification Macro-F1"
                              help="Balances precision and recall across all classification categories, giving each category equal weight. Higher is better."
                            />
                          </td>
                          {runData.variants.map((v: any) => (
                            <td key={v.variantKey} style={{ padding: "8px" }}>
                              {v.metrics?.classification?.macroF1 !== undefined
                                ? v.metrics.classification.macroF1.toFixed(3)
                                : "N/A"}
                            </td>
                          ))}
                        </tr>
                        <tr
                          style={{ borderBottom: "1px solid var(--cr-border)" }}
                        >
                          <td style={{ padding: "8px" }}>
                            <MetricLabel
                              label="Strict Precision"
                              help="Of the candidates predicted as strict or near-strict upgrades, the percentage whose expected label is actually strict. Higher is better."
                            />
                          </td>
                          {runData.variants.map((v: any) => (
                            <td key={v.variantKey} style={{ padding: "8px" }}>
                              {v.metrics?.classification?.strictPrecision !==
                              undefined
                                ? `${(v.metrics.classification.strictPrecision * 100).toFixed(1)}%`
                                : "N/A"}
                            </td>
                          ))}
                        </tr>
                        <tr
                          style={{ borderBottom: "1px solid var(--cr-border)" }}
                        >
                          <td style={{ padding: "8px" }}>
                            <MetricLabel
                              label="Negative False-Positive Rate"
                              help="Percentage of not-strict reference cases incorrectly classified as strict, near-strict, or role upgrades. Lower is better."
                            />
                          </td>
                          {runData.variants.map((v: any) => (
                            <td
                              key={v.variantKey}
                              style={{
                                padding: "8px",
                                color:
                                  v.metrics?.classification
                                    ?.notStrictFalsePositiveRate > 0.05
                                    ? "var(--cr-danger)"
                                    : "var(--cr-success)",
                              }}
                            >
                              {v.metrics?.classification
                                ?.notStrictFalsePositiveRate !== undefined
                                ? `${(v.metrics.classification.notStrictFalsePositiveRate * 100).toFixed(1)}%`
                                : "N/A"}
                            </td>
                          ))}
                        </tr>
                        <tr
                          style={{ borderBottom: "1px solid var(--cr-border)" }}
                        >
                          <td style={{ padding: "8px" }}>
                            <MetricLabel
                              label="Cache Hit Rate / Duration"
                              help="Percentage of case results reused from cache, followed by the variant's total execution time in milliseconds. This measures run efficiency, not result quality."
                            />
                          </td>
                          {runData.variants.map((v: any) => (
                            <td
                              key={v.variantKey}
                              style={{
                                padding: "8px",
                                color: "var(--cr-foreground-muted)",
                              }}
                            >
                              {v.metrics?.operational?.cacheHitRate !==
                              undefined
                                ? `${(v.metrics.operational.cacheHitRate * 100).toFixed(0)}% hit (${v.durationMs}ms)`
                                : "N/A"}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Case-by-case results, with deltas when multiple variants ran. */}
              <div
                style={{
                  background: "var(--cr-surface-elevated)",
                  border: "1px solid var(--cr-border)",
                  borderRadius: "8px",
                  padding: "16px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "14px",
                    flexWrap: "wrap",
                    gap: "10px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      gap: "8px",
                    }}
                  >
                    <h3 style={{ fontSize: "16px", margin: 0 }}>
                      {isStandaloneRun
                        ? "Case Results"
                        : "Case Results & Regressions"}
                    </h3>
                    <span
                      style={{
                        color: "var(--cr-foreground-muted)",
                        fontSize: "11px",
                      }}
                    >
                      {filteredCases.length} of {runCases.length} cases
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    {!isStandaloneRun && (
                      <select
                        aria-label="Filter case results by verdict"
                        value={filterVerdict}
                        onChange={(e) => setFilterVerdict(e.target.value)}
                        style={{
                          background: "var(--cr-surface)",
                          color: "var(--cr-foreground)",
                          border: "1px solid var(--cr-border)",
                          borderRadius: "4px",
                          padding: "6px",
                          fontSize: "12px",
                        }}
                      >
                        <option value="all">All Verdicts</option>
                        <option value="improved">Improved Only</option>
                        <option value="regressed">Regressed Only</option>
                        <option value="unchanged">Unchanged</option>
                        <option value="input_missing">Missing Inputs</option>
                        <option value="error">Errors</option>
                      </select>
                    )}

                    <select
                      aria-label="Filter case results by human label"
                      value={filterLabel}
                      onChange={(e) => setFilterLabel(e.target.value)}
                      style={{
                        background: "var(--cr-surface)",
                        color: "var(--cr-foreground)",
                        border: "1px solid var(--cr-border)",
                        borderRadius: "4px",
                        padding: "6px",
                        fontSize: "12px",
                      }}
                    >
                      <option value="all">All Human Labels</option>
                      {ALL_CLASSIFICATIONS.map((c) => (
                        <option
                          key={c}
                          value={c}
                          title={CLASS_META[c].description}
                        >
                          {CLASS_META[c].label}
                        </option>
                      ))}
                    </select>

                    {!isStandaloneRun && (
                      <select
                        aria-label="Filter case results by reason"
                        value={filterReason}
                        onChange={(e) => setFilterReason(e.target.value)}
                        style={{
                          background: "var(--cr-surface)",
                          color: "var(--cr-foreground)",
                          border: "1px solid var(--cr-border)",
                          borderRadius: "4px",
                          padding: "6px",
                          fontSize: "12px",
                          maxWidth: "190px",
                        }}
                      >
                        <option value="all">All Reasons</option>
                        {caseReasonOptions.map((reason) => (
                          <option key={reason} value={reason}>
                            {reason.replaceAll("_", " ")}
                          </option>
                        ))}
                      </select>
                    )}

                    <input
                      aria-label="Filter case results"
                      placeholder="Filter results…"
                      value={filterSearch}
                      onChange={(e) => setFilterSearch(e.target.value)}
                      style={{
                        background: "var(--cr-surface)",
                        color: "var(--cr-foreground)",
                        border: "1px solid var(--cr-border)",
                        borderRadius: "4px",
                        padding: "6px 10px",
                        fontSize: "12px",
                        width: "180px",
                      }}
                    />

                    {hasActiveCaseFilters && (
                      <button
                        type="button"
                        onClick={clearCaseFilters}
                        style={{
                          border: "1px solid var(--cr-border-strong)",
                          borderRadius: "4px",
                          background: "var(--cr-surface)",
                          color: "var(--cr-foreground-secondary)",
                          padding: "6px 9px",
                          fontSize: "11px",
                          cursor: "pointer",
                        }}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    flexWrap: "wrap",
                    marginBottom: "10px",
                    padding: "8px 10px",
                    border: "1px solid var(--cr-border)",
                    borderRadius: "6px",
                    background: "var(--cr-surface)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "7px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span
                      style={{
                        color:
                          selectedRunCaseCount > 0
                            ? "var(--cr-foreground)"
                            : "var(--cr-foreground-muted)",
                        fontSize: "11px",
                        fontWeight: 700,
                      }}
                    >
                      {selectedRunCaseCount} selected
                      {selectedRunCaseCount !== selectedVisibleCount &&
                      selectedRunCaseCount > 0
                        ? ` (${selectedVisibleCount} visible)`
                        : ""}
                    </span>
                    <button
                      type="button"
                      onClick={toggleFilteredCaseSelection}
                      disabled={
                        filteredCases.length === 0 || setMutationRunning
                      }
                      style={{
                        border: "1px solid var(--cr-border-strong)",
                        borderRadius: "4px",
                        background: "var(--cr-surface-elevated)",
                        color: "var(--cr-foreground-secondary)",
                        padding: "5px 8px",
                        fontSize: "10px",
                        cursor:
                          filteredCases.length === 0 || setMutationRunning
                            ? "not-allowed"
                            : "pointer",
                        opacity:
                          filteredCases.length === 0 || setMutationRunning
                            ? 0.55
                            : 1,
                      }}
                    >
                      {allFilteredCasesSelected
                        ? "Deselect filtered"
                        : "Select filtered"}
                    </button>
                    {selectedRunCaseCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCaseIds(new Set())}
                        disabled={setMutationRunning}
                        style={{
                          border: 0,
                          background: "transparent",
                          color: "var(--cr-foreground-muted)",
                          padding: "5px",
                          fontSize: "10px",
                          cursor: setMutationRunning
                            ? "not-allowed"
                            : "pointer",
                        }}
                      >
                        Clear selection
                      </button>
                    )}
                    <span
                      aria-hidden="true"
                      style={{
                        width: "1px",
                        height: "18px",
                        background: "var(--cr-surface-elevated)",
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleUndoDatasetRevision}
                      disabled={
                        !previousDatasetRevision ||
                        setMutationRunning ||
                        datasetHistoryLoading
                      }
                      title={
                        previousDatasetRevision
                          ? `Restore Rev #${previousDatasetRevision.revision} and rerun`
                          : "No earlier dataset revision is available"
                      }
                      style={{
                        border: "1px solid #a16207",
                        borderRadius: "4px",
                        background: "var(--cr-primary-subtle)",
                        color: "var(--cr-warning)",
                        padding: "5px 8px",
                        fontSize: "10px",
                        fontWeight: 700,
                        cursor:
                          !previousDatasetRevision ||
                          setMutationRunning ||
                          datasetHistoryLoading
                            ? "not-allowed"
                            : "pointer",
                        opacity:
                          !previousDatasetRevision ||
                          setMutationRunning ||
                          datasetHistoryLoading
                            ? 0.55
                            : 1,
                      }}
                    >
                      {undoRunning
                        ? "Undoing…"
                        : previousDatasetRevision
                          ? `Undo to Rev #${previousDatasetRevision.revision}`
                          : "Nothing to undo"}
                    </button>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      flexWrap: "wrap",
                    }}
                  >
                    <select
                      aria-label="Human label for selected cases"
                      value={batchClassification}
                      disabled={
                        selectedRunCaseCount === 0 || setMutationRunning
                      }
                      onChange={(event) =>
                        setBatchClassification(
                          event.target.value as Classification,
                        )
                      }
                      style={{
                        border: "1px solid var(--cr-border-strong)",
                        borderRadius: "4px",
                        background: "var(--cr-surface)",
                        color: "var(--cr-foreground)",
                        padding: "5px 7px",
                        fontSize: "10px",
                      }}
                    >
                      {ALL_CLASSIFICATIONS.map((classification) => (
                        <option
                          key={`batch-${classification}`}
                          value={classification}
                        >
                          {CLASS_META[classification].label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleBatchClassification}
                      disabled={
                        selectedRunCaseCount === 0 || setMutationRunning
                      }
                      title="Change the human label for every selected case, then rerun once"
                      style={{
                        border: "1px solid #0369a1",
                        borderRadius: "4px",
                        background: "var(--cr-secondary)",
                        color: "var(--cr-primary-foreground)",
                        padding: "5px 8px",
                        fontSize: "10px",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                        cursor:
                          selectedRunCaseCount === 0 || setMutationRunning
                            ? "not-allowed"
                            : "pointer",
                        opacity:
                          selectedRunCaseCount === 0 || setMutationRunning
                            ? 0.55
                            : 1,
                      }}
                    >
                      {batchEditRunning ? "Updating…" : "Apply label & rerun"}
                    </button>
                    <button
                      type="button"
                      onClick={handleBatchRemove}
                      disabled={
                        selectedRunCaseCount === 0 ||
                        selectedRunCaseCount >= runCases.length ||
                        setMutationRunning
                      }
                      title={
                        selectedRunCaseCount >= runCases.length
                          ? "A validation set must keep at least one case"
                          : "Remove every selected case, then rerun once"
                      }
                      style={{
                        border: "1px solid var(--cr-danger)",
                        borderRadius: "4px",
                        background: "var(--cr-primary-subtle)",
                        color: "var(--cr-danger)",
                        padding: "5px 8px",
                        fontSize: "10px",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                        cursor:
                          selectedRunCaseCount === 0 ||
                          selectedRunCaseCount >= runCases.length ||
                          setMutationRunning
                            ? "not-allowed"
                            : "pointer",
                        opacity:
                          selectedRunCaseCount === 0 ||
                          selectedRunCaseCount >= runCases.length ||
                          setMutationRunning
                            ? 0.55
                            : 1,
                      }}
                    >
                      {batchEditRunning
                        ? "Updating…"
                        : "Remove selected & rerun"}
                    </button>
                  </div>
                </div>

                <details
                  style={{
                    marginBottom: "10px",
                    border: "1px solid var(--cr-border)",
                    borderRadius: "6px",
                    background: "var(--cr-surface)",
                  }}
                >
                  <summary
                    style={{
                      padding: "7px 10px",
                      color: "var(--cr-foreground-muted)",
                      fontSize: "10px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Change log ·{" "}
                    {datasetHistoryLoading
                      ? "Loading…"
                      : `${datasetHistory.length} revision${datasetHistory.length === 1 ? "" : "s"}`}
                  </summary>
                  <div
                    style={{
                      maxHeight: "230px",
                      overflowY: "auto",
                      borderTop: "1px solid var(--cr-border)",
                    }}
                  >
                    {datasetHistory.length === 0 && !datasetHistoryLoading ? (
                      <div
                        style={{
                          padding: "10px",
                          color: "var(--cr-foreground-muted)",
                          fontSize: "10px",
                        }}
                      >
                        No saved revisions are available.
                      </div>
                    ) : (
                      datasetHistory.map((entry) => {
                        const isCurrentRevision =
                          entry.dataset_id === runData?.dataset?.id;
                        return (
                          <div
                            key={entry.dataset_id}
                            style={{
                              padding: "8px 10px",
                              borderBottom: "1px solid var(--cr-border)",
                              background: isCurrentRevision
                                ? "var(--cr-surface-elevated)"
                                : "transparent",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                gap: "10px",
                                color: isCurrentRevision
                                  ? "var(--cr-secondary)"
                                  : "var(--cr-foreground-secondary)",
                                fontSize: "10px",
                                fontWeight: 700,
                              }}
                            >
                              <span>
                                Rev #{entry.revision}
                                {isCurrentRevision ? " · current" : ""}
                              </span>
                              <span
                                style={{
                                  color: "var(--cr-foreground-muted)",
                                  fontWeight: 500,
                                }}
                              >
                                {new Date(entry.created_at).toLocaleString()}
                              </span>
                            </div>
                            <div
                              style={{
                                marginTop: "3px",
                                color: "var(--cr-foreground-muted)",
                                fontSize: "9px",
                              }}
                            >
                              {entry.total_cases} cases · +{entry.added_count} /
                              −{entry.removed_count} / {entry.changed_count}{" "}
                              changed
                            </div>
                            {entry.changes.slice(0, 8).map((change, index) => (
                              <div
                                key={`${entry.dataset_id}-change-${index}`}
                                style={{
                                  marginTop: "3px",
                                  color: "var(--cr-foreground-muted)",
                                  fontSize: "9px",
                                  lineHeight: 1.35,
                                }}
                              >
                                {change}
                              </div>
                            ))}
                            {entry.changes.length > 8 && (
                              <div
                                style={{
                                  marginTop: "3px",
                                  color: "var(--cr-foreground-muted)",
                                  fontSize: "9px",
                                }}
                              >
                                +{entry.changes.length - 8} more changes
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </details>

                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      tableLayout: "fixed",
                      borderCollapse: "collapse",
                      fontSize: "11px",
                      textAlign: "left",
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          borderBottom: "1px solid var(--cr-border)",
                          color: "var(--cr-foreground-muted)",
                        }}
                      >
                        <th style={{ padding: "6px", width: "32px" }}>
                          <input
                            type="checkbox"
                            aria-label="Select all filtered cases"
                            checked={allFilteredCasesSelected}
                            disabled={
                              filteredCases.length === 0 || setMutationRunning
                            }
                            onChange={toggleFilteredCaseSelection}
                            style={{
                              accentColor: "var(--cr-secondary)",
                              cursor:
                                filteredCases.length === 0 || setMutationRunning
                                  ? "not-allowed"
                                  : "pointer",
                            }}
                          />
                        </th>
                        <th style={{ padding: "6px", width: "25%" }}>
                          Card Pair
                        </th>
                        <th style={{ padding: "6px", width: "90px" }}>Label</th>
                        <th style={{ padding: "6px", width: "88px" }}>
                          Expected
                        </th>
                        <th style={{ padding: "6px" }}>
                          <CompactVariantName name={baselineCaseVariantKey} />{" "}
                          {isStandaloneRun ? "Result" : "· Baseline"}
                        </th>
                        {!isStandaloneRun &&
                          comparisonCandidateKeys.map((variantKey: string) => (
                            <th
                              key={`comparison-${variantKey}`}
                              style={{
                                padding: "6px",
                                borderLeft: "1px solid #475569",
                              }}
                            >
                              <CompactVariantName name={variantKey} />
                            </th>
                          ))}
                        <th
                          style={{
                            padding: "6px",
                            width: "70px",
                            textAlign: "right",
                          }}
                          aria-label="Actions"
                        />
                      </tr>
                    </thead>
                    {filteredCases.length === 0 && (
                      <tbody>
                        <tr>
                          <td
                            colSpan={5 + resultVariantKeys.length}
                            style={{
                              padding: "24px 12px",
                              textAlign: "center",
                              color: "var(--cr-foreground-muted)",
                            }}
                          >
                            No cases match the current filters.
                          </td>
                        </tr>
                      </tbody>
                    )}
                    {filteredCases.map((cas) => {
                      const isSelected =
                        caseDrawerOpen && selectedCase?.caseId === cas.caseId;
                      const isBatchSelected = selectedCaseIds.has(cas.caseId);
                      const baselineResult = getVariantResult(
                        cas,
                        baselineCaseVariantKey,
                        baselineCaseVariantKey,
                        primaryCandidateCaseVariantKey,
                      );

                      return (
                        <tbody key={cas.caseId}>
                          <tr
                            onClick={() => openCaseDrawer(cas)}
                            style={{
                              borderBottom: "1px solid #0f172a",
                              cursor: "pointer",
                              background: isSelected
                                ? "var(--cr-border)"
                                : isBatchSelected
                                  ? "var(--cr-surface-elevated)"
                                  : "transparent",
                            }}
                          >
                            <td style={{ padding: "6px" }}>
                              <input
                                type="checkbox"
                                aria-label={`Select ${cas.sourceName} to ${cas.candidateName}`}
                                checked={isBatchSelected}
                                disabled={setMutationRunning}
                                onClick={(event) => event.stopPropagation()}
                                onChange={() => toggleCaseSelection(cas.caseId)}
                                style={{
                                  accentColor: "var(--cr-secondary)",
                                  cursor: setMutationRunning
                                    ? "not-allowed"
                                    : "pointer",
                                }}
                              />
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                fontWeight: "600",
                                overflowWrap: "anywhere",
                              }}
                            >
                              <div style={{ color: "var(--cr-foreground)" }}>
                                {cas.caseType === "deck_replacement" ? (
                                  cas.sourceName
                                ) : (
                                  <CardHoverPreview name={cas.sourceName}>
                                    <span
                                      style={{
                                        textDecoration: "underline",
                                        textDecorationStyle: "dotted",
                                        textUnderlineOffset: "3px",
                                      }}
                                    >
                                      {cas.sourceName}
                                    </span>
                                  </CardHoverPreview>
                                )}
                              </div>
                              <div
                                style={{
                                  marginTop: "2px",
                                  color: "var(--cr-foreground-muted)",
                                }}
                              >
                                {cas.caseType === "deck_replacement" ? (
                                  <>Requested: {cas.candidateName}</>
                                ) : (
                                  <>
                                    →{" "}
                                    <CardHoverPreview name={cas.candidateName}>
                                      <span
                                        style={{
                                          color: "var(--cr-secondary)",
                                          textDecoration: "underline",
                                          textDecorationStyle: "dotted",
                                          textUnderlineOffset: "3px",
                                        }}
                                      >
                                        {cas.candidateName}
                                      </span>
                                    </CardHoverPreview>
                                  </>
                                )}
                              </div>
                              {cas.lastRunAt && (
                                <div
                                  title={new Date(cas.lastRunAt).toISOString()}
                                  style={{
                                    marginTop: "4px",
                                    color: "var(--cr-foreground-muted)",
                                    fontSize: "9px",
                                    fontWeight: 500,
                                  }}
                                >
                                  Last ran{" "}
                                  {new Date(cas.lastRunAt).toLocaleString()}
                                </div>
                              )}
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                overflowWrap: "anywhere",
                              }}
                            >
                              <ClassificationLabel
                                classification={cas.expectedLabel}
                                compact
                              />
                            </td>
                            <td style={{ padding: "6px" }}>
                              <ExpectedChangeLabel
                                change={cas.expectedChange}
                              />
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                whiteSpace: "nowrap",
                              }}
                            >
                              <RankHoverPreview
                                result={baselineResult}
                                accentColor={VARIANT_ACCENT_COLORS[0]}
                                compact
                              />
                            </td>
                            {!isStandaloneRun &&
                              comparisonCandidateKeys.map(
                                (
                                  variantKey: string,
                                  candidateIndex: number,
                                ) => {
                                  const variantResult = getVariantResult(
                                    cas,
                                    variantKey,
                                    baselineCaseVariantKey,
                                    primaryCandidateCaseVariantKey,
                                  );
                                  const variantDelta = getVariantDelta(
                                    cas,
                                    variantKey,
                                    primaryCandidateCaseVariantKey,
                                  );
                                  const verdict =
                                    variantDelta?.verdict ?? "unchanged";
                                  const verdictLabel = displayedVerdict(
                                    verdict,
                                    baselineResult?.rank,
                                  );
                                  const assessment = getVariantAssessment(
                                    cas,
                                    variantKey,
                                    primaryCandidateCaseVariantKey,
                                  );
                                  const missingInputDetails =
                                    getMissingInputDetails(
                                      cas,
                                      [baselineCaseVariantKey, variantKey],
                                      baselineCaseVariantKey,
                                      primaryCandidateCaseVariantKey,
                                      false,
                                    );
                                  const reasonText =
                                    missingInputDetails.length > 0
                                      ? missingInputDetails
                                          .map(
                                            (detail) =>
                                              `${detail.scope}: ${detail.message}`,
                                          )
                                          .join(" | ")
                                      : (variantDelta?.reasons
                                          ?.map((reason: string) =>
                                            reason.replaceAll("_", " "),
                                          )
                                          .join(", ") ?? "");
                                  const reasonCount =
                                    variantDelta?.reasons?.length ?? 0;
                                  return (
                                    <td
                                      key={`comparison-${variantKey}`}
                                      style={{
                                        padding: "6px",
                                        borderLeft: "1px solid #334155",
                                        overflow: "hidden",
                                      }}
                                    >
                                      <div
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: "6px",
                                          flexWrap: "wrap",
                                        }}
                                      >
                                        <RankHoverPreview
                                          result={variantResult}
                                          accentColor={
                                            VARIANT_ACCENT_COLORS[
                                              (candidateIndex + 1) %
                                                VARIANT_ACCENT_COLORS.length
                                            ]
                                          }
                                          compact
                                        />
                                        <BudgetPriceImpact
                                          result={variantResult}
                                          compact
                                        />
                                        <span
                                          title={
                                            verdictLabel === "maintained"
                                              ? "The card remained at the best possible rank: #1."
                                              : undefined
                                          }
                                          style={{
                                            fontSize: "9px",
                                            fontWeight: "bold",
                                            color: verdictColor(verdictLabel),
                                            whiteSpace: "nowrap",
                                          }}
                                        >
                                          {verdictLabel
                                            .replaceAll("_", " ")
                                            .toUpperCase()}
                                        </span>
                                        {assessment?.matchesExpectation !=
                                          null && (
                                          <span
                                            title={assessment.statement}
                                            style={{
                                              fontSize: "9px",
                                              fontWeight: 800,
                                              color:
                                                assessment.matchesExpectation
                                                  ? "var(--cr-success)"
                                                  : "var(--cr-danger)",
                                              whiteSpace: "nowrap",
                                            }}
                                          >
                                            {assessment.matchesExpectation
                                              ? "✓ EXPECTED"
                                              : "✕ UNEXPECTED"}
                                          </span>
                                        )}
                                      </div>
                                      {assessment?.statement &&
                                        ["improved", "regressed"].includes(
                                          assessment.observedChange,
                                        ) && (
                                          <div
                                            title={assessment.statement}
                                            style={{
                                              marginTop: "3px",
                                              color:
                                                "var(--cr-foreground-muted)",
                                              fontSize: "9px",
                                              overflow: "hidden",
                                              textOverflow: "ellipsis",
                                              whiteSpace: "nowrap",
                                              cursor: "help",
                                            }}
                                          >
                                            {assessment.statement}
                                          </div>
                                        )}
                                      {reasonText && (
                                        <div
                                          title={reasonText}
                                          style={{
                                            marginTop: "3px",
                                            color:
                                              missingInputDetails.length > 0
                                                ? "var(--cr-warning)"
                                                : "var(--cr-foreground-muted)",
                                            fontSize: "9px",
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                            whiteSpace: "nowrap",
                                            cursor: "help",
                                          }}
                                        >
                                          {missingInputDetails.length > 0
                                            ? "Missing input"
                                            : `${reasonCount} reason${reasonCount === 1 ? "" : "s"}`}
                                        </div>
                                      )}
                                    </td>
                                  );
                                },
                              )}
                            <td style={{ padding: "6px", textAlign: "right" }}>
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "flex-end",
                                  gap: "4px",
                                }}
                              >
                                <button
                                  type="button"
                                  aria-label={`Remove ${cas.sourceName} to ${cas.candidateName} from this set`}
                                  disabled={setMutationRunning}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleRemoveSetPair(cas);
                                  }}
                                  title="Remove this pair and rerun the set"
                                  style={{
                                    border: "1px solid var(--cr-danger)",
                                    borderRadius: "5px",
                                    background: "var(--cr-surface)",
                                    color: "var(--cr-danger)",
                                    width: "26px",
                                    height: "26px",
                                    padding: 0,
                                    display: "grid",
                                    placeItems: "center",
                                    cursor: setMutationRunning
                                      ? "wait"
                                      : "pointer",
                                    opacity: setMutationRunning ? 0.55 : 1,
                                  }}
                                >
                                  {removingCaseId === cas.caseId ? (
                                    "…"
                                  ) : (
                                    <X size={12} />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  aria-label={`View ${cas.sourceName} to ${cas.candidateName} details`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    openCaseDrawer(cas);
                                  }}
                                  title={
                                    isSelected
                                      ? "Case details are open"
                                      : "View case details"
                                  }
                                  style={{
                                    border: "1px solid var(--cr-border-strong)",
                                    borderRadius: "5px",
                                    background: isSelected
                                      ? "var(--cr-secondary)"
                                      : "var(--cr-surface)",
                                    color: isSelected
                                      ? "#fff"
                                      : "var(--cr-foreground-secondary)",
                                    width: "26px",
                                    height: "26px",
                                    padding: 0,
                                    fontSize: "15px",
                                    lineHeight: 1,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  ›
                                </button>
                              </div>
                            </td>
                          </tr>
                        </tbody>
                      );
                    })}
                  </table>
                </div>

                <div
                  style={{
                    marginTop: "12px",
                    paddingTop: "12px",
                    borderTop: "1px solid var(--cr-border)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      justifyContent: "space-between",
                      gap: "10px",
                      flexWrap: "wrap",
                      marginBottom: "8px",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          color: "var(--cr-foreground)",
                          fontSize: "12px",
                          fontWeight: 700,
                        }}
                      >
                        Add a card pair to this set
                      </div>
                      <div
                        style={{
                          marginTop: "2px",
                          color: "var(--cr-foreground-muted)",
                          fontSize: "10px",
                        }}
                      >
                        Adding or removing creates a set revision and reruns
                        this setup. Existing scores are reused when available.
                      </div>
                    </div>
                    <span
                      style={{
                        color: "var(--cr-foreground-muted)",
                        fontSize: "10px",
                      }}
                    >
                      {runCases.length} pairs
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "7px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div
                      style={{
                        flex: "1 1 250px",
                        minWidth: 0,
                        display: "flex",
                        gap: "5px",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <CardNameSearchInput
                          label="Source card"
                          value={newSetSourceName}
                          onChange={(value) => {
                            setConfirmedSourceName("");
                            setNewSetSourceName(value);
                          }}
                          confirmedValue={confirmedSourceName}
                          disabled={setMutationRunning}
                        />
                      </div>
                      <button
                        type="button"
                        aria-label="Advanced search for source card"
                        title="Search the full card catalog with filters"
                        disabled={setMutationRunning}
                        onClick={() => setAdvancedCardTarget("source")}
                        style={{
                          border: "1px solid var(--cr-border-strong)",
                          borderRadius: "5px",
                          background: "var(--cr-surface-elevated)",
                          color: "var(--cr-foreground-secondary)",
                          padding: "6px 8px",
                          fontSize: "10px",
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                          cursor: setMutationRunning
                            ? "not-allowed"
                            : "pointer",
                        }}
                      >
                        Advanced
                      </button>
                    </div>
                    <div
                      style={{
                        flex: "1 1 250px",
                        minWidth: 0,
                        display: "flex",
                        gap: "5px",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <CardNameSearchInput
                          label="Candidate card"
                          value={newSetCandidateName}
                          onChange={(value) => {
                            setConfirmedCandidateName("");
                            setNewSetCandidateName(value);
                          }}
                          confirmedValue={confirmedCandidateName}
                          disabled={setMutationRunning}
                        />
                      </div>
                      <button
                        type="button"
                        aria-label="Advanced search for candidate card"
                        title="Search the full card catalog with filters"
                        disabled={setMutationRunning}
                        onClick={() => setAdvancedCardTarget("candidate")}
                        style={{
                          border: "1px solid var(--cr-border-strong)",
                          borderRadius: "5px",
                          background: "var(--cr-surface-elevated)",
                          color: "var(--cr-foreground-secondary)",
                          padding: "6px 8px",
                          fontSize: "10px",
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                          cursor: setMutationRunning
                            ? "not-allowed"
                            : "pointer",
                        }}
                      >
                        Advanced
                      </button>
                    </div>
                    <select
                      aria-label="Expected classification for the new card pair"
                      value={newSetClassification}
                      disabled={setMutationRunning}
                      onChange={(event) =>
                        setNewSetClassification(
                          event.target.value as Classification,
                        )
                      }
                      style={{
                        flex: "0 1 170px",
                        minWidth: "145px",
                        border: "1px solid var(--cr-border-strong)",
                        borderRadius: "5px",
                        background: "var(--cr-surface)",
                        color: "var(--cr-foreground)",
                        padding: "7px 8px",
                        fontSize: "11px",
                      }}
                    >
                      {ALL_CLASSIFICATIONS.map((classification) => (
                        <option
                          key={classification}
                          value={classification}
                          title={CLASS_META[classification].description}
                        >
                          {CLASS_META[classification].label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Expected movement for the new card pair"
                      value={newSetExpectedChange}
                      disabled={setMutationRunning}
                      onChange={(event) =>
                        setNewSetExpectedChange(
                          event.target.value as ExpectedChange,
                        )
                      }
                      style={{
                        flex: "0 1 145px",
                        minWidth: "130px",
                        border: "1px solid var(--cr-border-strong)",
                        borderRadius: "5px",
                        background: "var(--cr-surface)",
                        color: "var(--cr-foreground)",
                        padding: "7px 8px",
                        fontSize: "11px",
                      }}
                    >
                      <option value="improved">Expect improved</option>
                      <option value="maintained">Expect maintained</option>
                      <option value="unchanged">Expect unchanged</option>
                      <option value="regressed">Expect regressed</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleAddSetPair}
                      disabled={
                        setMutationRunning ||
                        !newSetSourceName.trim() ||
                        !newSetCandidateName.trim()
                      }
                      style={{
                        border: 0,
                        borderRadius: "5px",
                        background:
                          newSetSourceName.trim() && newSetCandidateName.trim()
                            ? "var(--cr-secondary)"
                            : "var(--cr-border-strong)",
                        color: "#fff",
                        padding: "7px 11px",
                        fontSize: "11px",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                        cursor: setMutationRunning
                          ? "wait"
                          : newSetSourceName.trim() &&
                              newSetCandidateName.trim()
                            ? "pointer"
                            : "not-allowed",
                      }}
                    >
                      {setEditRunning ? "Adding & scoring…" : "Add & score"}
                    </button>
                  </div>

                  {setEditMessage && (
                    <div
                      style={{
                        marginTop: "8px",
                        color: "var(--cr-success)",
                        fontSize: "10px",
                      }}
                    >
                      {setEditMessage}
                    </div>
                  )}
                  {setEditError && (
                    <div
                      style={{
                        marginTop: "8px",
                        color: "var(--cr-danger)",
                        fontSize: "10px",
                      }}
                    >
                      {setEditError}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </aside>

          {suiteSaveDialogOpen && (
            <div
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setSuiteSaveDialogOpen(false);
                }
              }}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 70,
                display: "grid",
                placeItems: "center",
                padding: "20px",
                background: "rgba(2, 6, 23, 0.74)",
                backdropFilter: "blur(3px)",
              }}
            >
              <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="save-suite-title"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleSaveSuite();
                }}
                style={{
                  width: "min(500px, 100%)",
                  border: "1px solid var(--cr-border-strong)",
                  borderRadius: "10px",
                  background: "var(--cr-surface)",
                  boxShadow: "0 24px 70px rgba(0, 0, 0, 0.55)",
                  padding: "20px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "16px",
                    marginBottom: "16px",
                  }}
                >
                  <div>
                    <h3
                      id="save-suite-title"
                      style={{
                        margin: 0,
                        fontSize: "17px",
                        color: "var(--cr-foreground)",
                      }}
                    >
                      Save as test suite
                    </h3>
                    <p
                      style={{
                        margin: "5px 0 0",
                        color: "var(--cr-foreground-muted)",
                        fontSize: "12px",
                        lineHeight: 1.45,
                      }}
                    >
                      Save this dataset, its variants, modifiers, thresholds,
                      and mode for one-click reruns.
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close save test suite dialog"
                    onClick={() => setSuiteSaveDialogOpen(false)}
                    style={{
                      display: "grid",
                      placeItems: "center",
                      width: "30px",
                      height: "30px",
                      flex: "0 0 auto",
                      border: "1px solid var(--cr-border-strong)",
                      borderRadius: "6px",
                      background: "transparent",
                      color: "var(--cr-foreground-secondary)",
                      cursor: "pointer",
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>

                <label
                  style={{
                    display: "block",
                    marginBottom: "6px",
                    color: "var(--cr-foreground-secondary)",
                    fontSize: "12px",
                    fontWeight: 700,
                  }}
                >
                  Test suite name
                </label>
                <input
                  autoFocus
                  aria-label="Test suite name"
                  value={suiteName}
                  onChange={(event) => setSuiteName(event.target.value)}
                  placeholder="Suite name"
                  maxLength={120}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    border: "1px solid var(--cr-border-strong)",
                    borderRadius: "6px",
                    background: "var(--cr-surface)",
                    color: "var(--cr-foreground)",
                    padding: "9px 10px",
                    fontSize: "13px",
                  }}
                />

                <label
                  style={{
                    display: "block",
                    margin: "14px 0 6px",
                    color: "var(--cr-foreground-secondary)",
                    fontSize: "12px",
                    fontWeight: 700,
                  }}
                >
                  Description{" "}
                  <span style={{ color: "var(--cr-foreground-muted)" }}>
                    (optional)
                  </span>
                </label>
                <textarea
                  aria-label="Test suite description"
                  value={suiteDescription}
                  onChange={(event) => setSuiteDescription(event.target.value)}
                  placeholder="What this suite protects or measures"
                  maxLength={500}
                  rows={3}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    resize: "vertical",
                    border: "1px solid var(--cr-border-strong)",
                    borderRadius: "6px",
                    background: "var(--cr-surface)",
                    color: "var(--cr-foreground)",
                    padding: "9px 10px",
                    fontSize: "13px",
                  }}
                />

                {suiteError && (
                  <div
                    role="alert"
                    style={{
                      marginTop: "10px",
                      color: "var(--cr-danger)",
                      fontSize: "12px",
                    }}
                  >
                    {suiteError}
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: "8px",
                    marginTop: "18px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSuiteSaveDialogOpen(false)}
                    style={{
                      border: "1px solid var(--cr-border-strong)",
                      borderRadius: "6px",
                      background: "transparent",
                      color: "var(--cr-foreground-secondary)",
                      padding: "8px 12px",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={suiteSaving || !suiteName.trim()}
                    style={{
                      border: 0,
                      borderRadius: "6px",
                      background: suiteName.trim()
                        ? "var(--cr-secondary)"
                        : "var(--cr-border-strong)",
                      color: "#fff",
                      padding: "8px 13px",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: suiteSaving
                        ? "wait"
                        : suiteName.trim()
                          ? "pointer"
                          : "not-allowed",
                    }}
                  >
                    {suiteSaving ? "Saving…" : "Save test suite"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      )}

      {/* Strategy Test Suites tab */}
      {activeTab === "suites" && (
        <div>
          <div
            style={{
              background: "var(--cr-surface)",
              border: "1px solid var(--cr-border)",
              borderRadius: "8px",
              padding: "16px",
              marginBottom: "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                gap: "12px",
                marginBottom: "12px",
              }}
            >
              <div>
                <h3
                  style={{
                    fontSize: "16px",
                    margin: 0,
                    color: "var(--cr-foreground)",
                  }}
                >
                  Strategy Test Suites
                </h3>
                <p
                  style={{
                    margin: "4px 0 0",
                    color: "var(--cr-foreground-muted)",
                    fontSize: "11px",
                  }}
                >
                  Saved comparison setups stay tied to the validation set they
                  were created with.
                </p>
              </div>
              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <span
                  style={{
                    color: "var(--cr-foreground-muted)",
                    fontSize: "11px",
                  }}
                >
                  {suites.length} saved
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleRunSuiteBatch("all saved suites", suites)
                  }
                  disabled={
                    Boolean(runningSuiteId || runningSuiteBatch) ||
                    suites.length === 0
                  }
                  style={{
                    border: 0,
                    borderRadius: "5px",
                    background: "var(--cr-primary)",
                    color: "#fff",
                    padding: "7px 10px",
                    fontSize: "10px",
                    fontWeight: 800,
                    cursor:
                      runningSuiteId || runningSuiteBatch ? "wait" : "pointer",
                  }}
                >
                  {runningSuiteBatch === "all saved suites"
                    ? suiteBatchProgress
                      ? `Queueing ${suiteBatchProgress.submitted}/${suiteBatchProgress.total}…`
                      : "Starting all…"
                    : "Rerun all"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (suiteGroupFormOpen) resetSuiteGroupForm();
                    else {
                      setEditingSuiteGroupId(null);
                      setSuiteGroupFormOpen(true);
                    }
                  }}
                  style={{
                    border: "1px solid var(--cr-primary)",
                    borderRadius: "5px",
                    background: "var(--cr-primary-subtle)",
                    color: "var(--cr-foreground)",
                    padding: "6px 9px",
                    fontSize: "10px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {suiteGroupFormOpen ? "Cancel" : "New group"}
                </button>
              </div>
            </div>

            {suiteGroupFormOpen && (
              <form
                onSubmit={handleSaveSuiteGroup}
                style={{
                  marginBottom: "12px",
                  border: "1px solid var(--cr-primary)",
                  borderRadius: "7px",
                  background: "var(--cr-surface-elevated)",
                  padding: "12px",
                }}
              >
                <div
                  style={{
                    color: "var(--cr-foreground-secondary)",
                    fontSize: "12px",
                    fontWeight: 800,
                    marginBottom: "9px",
                  }}
                >
                  {editingSuiteGroupId
                    ? "Edit suite group"
                    : "Create suite group"}
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "minmax(180px, 1fr) minmax(220px, 2fr)",
                    gap: "8px",
                  }}
                >
                  <input
                    value={suiteGroupName}
                    onChange={(event) => setSuiteGroupName(event.target.value)}
                    placeholder="Group name"
                    aria-label="Group name"
                    style={{
                      border: "1px solid var(--cr-border-strong)",
                      borderRadius: "5px",
                      background: "var(--cr-surface)",
                      color: "var(--cr-foreground)",
                      padding: "7px 9px",
                      fontSize: "11px",
                    }}
                  />
                  <input
                    value={suiteGroupDescription}
                    onChange={(event) =>
                      setSuiteGroupDescription(event.target.value)
                    }
                    placeholder="Description (optional)"
                    aria-label="Group description"
                    style={{
                      border: "1px solid var(--cr-border-strong)",
                      borderRadius: "5px",
                      background: "var(--cr-surface)",
                      color: "var(--cr-foreground)",
                      padding: "7px 9px",
                      fontSize: "11px",
                    }}
                  />
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                    gap: "12px",
                    marginTop: "10px",
                  }}
                >
                  <div>
                    <div
                      style={{
                        color: "var(--cr-foreground-secondary)",
                        fontSize: "10px",
                        fontWeight: 800,
                        marginBottom: "5px",
                      }}
                    >
                      SUITES
                    </div>
                    {suites.map((suite) => (
                      <label
                        key={suite.id}
                        style={{
                          display: "block",
                          color: "var(--cr-foreground)",
                          fontSize: "10px",
                          marginTop: "4px",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={suiteGroupSuiteIds.includes(suite.id)}
                          onChange={() =>
                            setSuiteGroupSuiteIds((ids) =>
                              ids.includes(suite.id)
                                ? ids.filter((id) => id !== suite.id)
                                : [...ids, suite.id],
                            )
                          }
                          style={{
                            marginRight: "6px",
                            accentColor: "var(--cr-primary)",
                          }}
                        />
                        {suite.name}
                      </label>
                    ))}
                  </div>
                  <div>
                    <div
                      style={{
                        color: "var(--cr-foreground-secondary)",
                        fontSize: "10px",
                        fontWeight: 800,
                        marginBottom: "5px",
                      }}
                    >
                      NEST EXISTING GROUPS
                    </div>
                    {suiteGroups.length === 0 ? (
                      <div
                        style={{
                          color: "var(--cr-foreground-muted)",
                          fontSize: "10px",
                        }}
                      >
                        Create the first group from suites; it can then be
                        nested inside another group.
                      </div>
                    ) : (
                      suiteGroups
                        .filter(
                          (group) =>
                            group.id !== editingSuiteGroupId &&
                            !editingGroupDescendantIds.has(group.id),
                        )
                        .map((group) => (
                          <label
                            key={group.id}
                            style={{
                              display: "block",
                              color: "var(--cr-foreground)",
                              fontSize: "10px",
                              marginTop: "4px",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={suiteGroupChildIds.includes(group.id)}
                              onChange={() =>
                                setSuiteGroupChildIds((ids) =>
                                  ids.includes(group.id)
                                    ? ids.filter((id) => id !== group.id)
                                    : [...ids, group.id],
                                )
                              }
                              style={{
                                marginRight: "6px",
                                accentColor: "var(--cr-primary)",
                              }}
                            />
                            {group.name} ({group.suites.length} suites)
                          </label>
                        ))
                    )}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={
                    suiteGroupSaving ||
                    !suiteGroupName.trim() ||
                    suiteGroupSuiteIds.length + suiteGroupChildIds.length === 0
                  }
                  style={{
                    marginTop: "11px",
                    border: 0,
                    borderRadius: "5px",
                    background: "var(--cr-primary)",
                    color: "#fff",
                    padding: "7px 11px",
                    fontSize: "10px",
                    fontWeight: 800,
                    cursor: suiteGroupSaving ? "wait" : "pointer",
                  }}
                >
                  {suiteGroupSaving
                    ? "Saving…"
                    : editingSuiteGroupId
                      ? "Save group"
                      : "Create group"}
                </button>
              </form>
            )}

            {suiteMessage && (
              <div
                style={{
                  marginBottom: "10px",
                  color: "var(--cr-success)",
                  fontSize: "12px",
                }}
              >
                {suiteMessage}
              </div>
            )}
            {suiteError && (
              <div
                style={{
                  marginBottom: "10px",
                  color: "var(--cr-danger)",
                  fontSize: "12px",
                }}
              >
                {suiteError}
              </div>
            )}

            {historySuite && (
              <>
                <div
                  aria-hidden="true"
                  onClick={() => setHistorySuite(null)}
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 50,
                    background: "rgba(0, 0, 0, 0.48)",
                    backdropFilter: "blur(2px)",
                  }}
                />
                <section
                  role="dialog"
                  aria-modal="true"
                  aria-label={`${historySuite.name} run history`}
                  style={{
                    position: "fixed",
                    top: 0,
                    right: 0,
                    zIndex: 60,
                    width: "min(620px, 94vw)",
                    height: "100%",
                    overflowY: "auto",
                    boxSizing: "border-box",
                    borderLeft: "1px solid var(--cr-primary)",
                    background: "var(--cr-surface)",
                    boxShadow: "-18px 0 48px rgba(0, 0, 0, 0.5)",
                    padding: "18px",
                    animation:
                      "validation-history-slide-in 260ms cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "12px",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          color: "var(--cr-foreground)",
                          fontSize: "12px",
                          fontWeight: 800,
                        }}
                      >
                        Run history · {historySuite.name}
                      </div>
                      <div
                        style={{
                          color: "var(--cr-foreground-muted)",
                          fontSize: "10px",
                          marginTop: "3px",
                        }}
                      >
                        Every saved run, newest first. Starting a rerun does not
                        remove previous results.
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Close run history"
                      onClick={() => setHistorySuite(null)}
                      style={{
                        border: "1px solid var(--cr-border-strong)",
                        borderRadius: "5px",
                        background: "var(--cr-surface)",
                        color: "var(--cr-foreground-secondary)",
                        padding: "5px 8px",
                        cursor: "pointer",
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                  {suiteRunHistoryLoading ? (
                    <div
                      style={{
                        color: "var(--cr-foreground-muted)",
                        fontSize: "11px",
                        marginTop: "10px",
                      }}
                    >
                      Loading run history…
                    </div>
                  ) : suiteRunHistoryError ? (
                    <div
                      style={{
                        color: "var(--cr-danger)",
                        fontSize: "11px",
                        marginTop: "10px",
                      }}
                    >
                      {suiteRunHistoryError}
                    </div>
                  ) : suiteRunHistory.length === 0 ? (
                    <div
                      style={{
                        color: "var(--cr-foreground-muted)",
                        fontSize: "11px",
                        marginTop: "10px",
                      }}
                    >
                      No runs yet.
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "grid",
                        gap: "6px",
                        marginTop: "10px",
                      }}
                    >
                      {suiteRunHistory.map((run) => (
                        <div
                          key={run.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "12px",
                            border: "1px solid var(--cr-border)",
                            borderRadius: "5px",
                            background: "var(--cr-surface)",
                            padding: "8px 10px",
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                color:
                                  run.status === "COMPLETED"
                                    ? "var(--cr-success)"
                                    : run.status === "FAILED"
                                      ? "var(--cr-danger)"
                                      : "var(--cr-warning)",
                                fontSize: "10px",
                                fontWeight: 800,
                              }}
                            >
                              {run.status}
                              {!["COMPLETED", "PARTIAL", "FAILED"].includes(
                                run.status,
                              )
                                ? ` · ${run.progress}%`
                                : ""}
                            </div>
                            <div
                              style={{
                                color: "var(--cr-foreground-secondary)",
                                fontSize: "10px",
                                marginTop: "2px",
                              }}
                            >
                              Created {formatRunTimestamp(run.created_at)}
                              {run.completed_at
                                ? ` · Completed ${formatRunTimestamp(run.completed_at)}`
                                : run.started_at
                                  ? ` · Started ${formatRunTimestamp(run.started_at)}`
                                  : ""}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleViewRun(run.id)}
                            style={{
                              border: "1px solid var(--cr-primary)",
                              borderRadius: "5px",
                              background: "var(--cr-primary-subtle)",
                              color: "var(--cr-foreground)",
                              padding: "5px 9px",
                              fontSize: "10px",
                              fontWeight: 700,
                              cursor: "pointer",
                              whiteSpace: "nowrap",
                            }}
                          >
                            View run
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {rootSuiteGroups.map((group) => (
              <SuiteGroupCard
                key={group.id}
                group={group}
                running={Boolean(runningSuiteId || runningSuiteBatch)}
                runningProgress={suiteBatchProgress}
                onRun={(selectedGroup) =>
                  handleRunSuiteBatch(
                    `group "${selectedGroup.name}"`,
                    collectNestedGroupSuites(selectedGroup),
                  )
                }
                onEdit={handleEditSuiteGroup}
                onRunSuite={handleRunSuite}
                onViewSuite={(suite) => {
                  const run = getLastCompletedRun(suite);
                  if (!run) return;
                  handleViewRun(run.id);
                }}
                onViewHistory={handleViewSuiteHistory}
              />
            ))}

            {suites.length === 0 && rootSuiteGroups.length === 0 ? (
              <div
                style={{
                  border: "1px dashed #334155",
                  borderRadius: "6px",
                  padding: "14px",
                  color: "var(--cr-foreground-muted)",
                  fontSize: "12px",
                }}
              >
                Run an evaluation or comparison, then save its setup to create
                your first suite.
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                  gap: "10px",
                }}
              >
                {ungroupedSuites.map((suite) => (
                  <div
                    key={suite.id}
                    style={{
                      background: "var(--cr-surface-elevated)",
                      border: `1px solid ${suite.dataset.external_key === activeSet ? "var(--cr-secondary)" : "var(--cr-border)"}`,
                      borderRadius: "6px",
                      padding: "12px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: "10px",
                        alignItems: "flex-start",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            color: "var(--cr-foreground)",
                            fontWeight: 700,
                            fontSize: "13px",
                          }}
                        >
                          {suite.name}
                        </div>
                        <div
                          style={{
                            color: "var(--cr-secondary)",
                            fontSize: "10px",
                            marginTop: "3px",
                          }}
                        >
                          {suite.dataset.name} · revision{" "}
                          {suite.dataset.revision}
                        </div>
                      </div>
                      <span
                        style={{
                          color: "var(--cr-foreground-muted)",
                          fontSize: "10px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {suite.runs_count} run
                        {suite.runs_count === 1 ? "" : "s"}
                      </span>
                    </div>
                    {suite.description && (
                      <p
                        style={{
                          margin: "8px 0",
                          color: "var(--cr-foreground-muted)",
                          fontSize: "11px",
                          lineHeight: 1.4,
                        }}
                      >
                        {suite.description}
                      </p>
                    )}
                    {suite.latest_run?.comparison_counts && (
                      <SuiteComparisonCounts
                        counts={suite.latest_run.comparison_counts}
                      />
                    )}
                    {suite.latest_run?.expectation_counts && (
                      <SuiteExpectationCounts
                        counts={suite.latest_run.expectation_counts}
                      />
                    )}
                    <div
                      style={{
                        display: "flex",
                        gap: "5px",
                        flexWrap: "wrap",
                        marginTop: "8px",
                      }}
                    >
                      {suite.setup.variants.map((variant) => (
                        <span
                          key={variant.variant_key}
                          title={variant.variant_key}
                          style={{
                            background: "var(--cr-surface)",
                            borderRadius: "4px",
                            color: "var(--cr-foreground-secondary)",
                            padding: "3px 6px",
                            fontSize: "9px",
                          }}
                        >
                          {variant.strategy_key}
                          {variant.modifiers?.length
                            ? ` +${variant.modifiers.length}`
                            : ""}
                        </span>
                      ))}
                      {(suite.setup.context_cards?.length ?? 0) > 0 && (
                        <span
                          style={{
                            background: "var(--cr-primary-subtle)",
                            borderRadius: "4px",
                            color: "var(--cr-secondary)",
                            padding: "3px 6px",
                            fontSize: "9px",
                          }}
                        >
                          {suite.setup.context_name
                            ? `${suite.setup.context_name} · `
                            : ""}
                          {suite.setup.context_cards!.reduce(
                            (total, card) => total + card.quantity,
                            0,
                          )}{" "}
                          deck cards
                        </span>
                      )}
                      {(suite.setup.test_changes?.length ?? 0) > 0 && (
                        <span
                          title={suite.setup
                            .test_changes!.map(
                              (change) =>
                                `${change.source_name} → ${change.candidate_name}`,
                            )
                            .join("\n")}
                          style={{
                            background: "var(--cr-primary-subtle)",
                            borderRadius: "4px",
                            color: "var(--cr-primary)",
                            padding: "3px 6px",
                            fontSize: "9px",
                            cursor: "help",
                          }}
                        >
                          {suite.setup.test_changes!.length} focused changes
                        </span>
                      )}
                      {suite.setup.automatic_replacements && (
                        <span
                          title={suite.setup.requested_change}
                          style={{
                            background: "var(--cr-primary-subtle)",
                            borderRadius: "4px",
                            color: "var(--cr-success)",
                            padding: "3px 6px",
                            fontSize: "9px",
                            cursor: "help",
                          }}
                        >
                          Auto-select{" "}
                          {suite.setup.automatic_replacements.max_changes}{" "}
                          changes
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: "7px",
                        flexWrap: "wrap",
                        marginTop: "10px",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleRunSuite(suite)}
                        disabled={Boolean(runningSuiteId || runningSuiteBatch)}
                        style={{
                          border: 0,
                          borderRadius: "5px",
                          background: "var(--cr-primary)",
                          color: "#fff",
                          padding: "6px 10px",
                          fontSize: "11px",
                          fontWeight: 700,
                          cursor:
                            runningSuiteId || runningSuiteBatch
                              ? "wait"
                              : "pointer",
                        }}
                      >
                        {runningSuiteId === suite.id
                          ? "Starting…"
                          : "Run again"}
                      </button>
                      {getLastCompletedRun(suite) && (
                        <button
                          type="button"
                          onClick={() =>
                            handleViewRun(getLastCompletedRun(suite)!.id)
                          }
                          style={{
                            border: "1px solid var(--cr-border-strong)",
                            borderRadius: "5px",
                            background: "var(--cr-surface)",
                            color: "var(--cr-foreground-secondary)",
                            padding: "6px 10px",
                            fontSize: "11px",
                            cursor: "pointer",
                          }}
                        >
                          View latest
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleViewSuiteHistory(suite)}
                        style={{
                          border: "1px solid var(--cr-border-strong)",
                          borderRadius: "5px",
                          background: "var(--cr-surface)",
                          color: "var(--cr-foreground-secondary)",
                          padding: "6px 10px",
                          fontSize: "11px",
                          cursor: "pointer",
                        }}
                      >
                        History ({suite.runs_count})
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dataset Cases tab */}
      {activeTab === "pairs" && (
        <div
          style={{
            background: "var(--cr-surface-elevated)",
            border: "1px solid var(--cr-border)",
            borderRadius: "8px",
            padding: "16px",
          }}
        >
          <h3 style={{ fontSize: "16px", margin: "0 0 14px 0" }}>
            Dataset Pairs ({allPairs.length} cases)
          </h3>
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "13px",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: "1px solid var(--cr-border)",
                    color: "var(--cr-foreground-muted)",
                    textAlign: "left",
                  }}
                >
                  <th style={{ padding: "8px" }}>#</th>
                  <th style={{ padding: "8px" }}>Old Card</th>
                  <th style={{ padding: "8px" }}>New Card</th>
                  <th style={{ padding: "8px" }}>Classification</th>
                  <th style={{ padding: "8px" }}>Reason</th>
                </tr>
              </thead>
              <tbody>
                {allPairs.map((p, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid #0f172a" }}>
                    <td
                      style={{
                        padding: "8px",
                        color: "var(--cr-foreground-muted)",
                      }}
                    >
                      {i + 1}
                    </td>
                    <td style={{ padding: "8px", fontWeight: "600" }}>
                      <CardHoverPreview name={p.old_card}>
                        <span
                          style={{
                            color: "var(--cr-foreground)",
                            textDecoration: "underline",
                            textDecorationStyle: "dotted",
                            textUnderlineOffset: "3px",
                          }}
                        >
                          {p.old_card}
                        </span>
                      </CardHoverPreview>
                    </td>
                    <td style={{ padding: "8px", fontWeight: "600" }}>
                      <CardHoverPreview name={p.new_card}>
                        <span
                          style={{
                            color: "var(--cr-secondary)",
                            textDecoration: "underline",
                            textDecorationStyle: "dotted",
                            textUnderlineOffset: "3px",
                          }}
                        >
                          {p.new_card}
                        </span>
                      </CardHoverPreview>
                    </td>
                    <td style={{ padding: "8px" }}>
                      <ClassificationLabel classification={p.classification} />
                    </td>
                    <td
                      style={{
                        padding: "8px",
                        color: "var(--cr-foreground-muted)",
                      }}
                    >
                      {p.automation_reason ?? "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Overview tab */}
      {activeTab === "overview" && (
        <div
          style={{
            background: "var(--cr-surface-elevated)",
            border: "1px solid var(--cr-border)",
            borderRadius: "8px",
            padding: "20px",
          }}
        >
          <h3 style={{ fontSize: "16px", margin: "0 0 12px 0" }}>
            Dataset Overview
          </h3>
          <p
            style={{
              color: "var(--cr-foreground-muted)",
              fontSize: "14px",
              lineHeight: "1.6",
            }}
          >
            Total {allPairs.length} pairs loaded from {currentSetData.label}.
            Use the Strategy Comparison tab to evaluate multi-variant scoring
            accuracy, rankings, cache hit rates, and regression safety.
          </p>
        </div>
      )}

      {advancedCardTarget && (
        <AdvancedCardSearchDialog
          key={advancedCardTarget}
          fieldLabel={
            advancedCardTarget === "source" ? "Source card" : "Candidate card"
          }
          initialValue={
            advancedCardTarget === "source"
              ? newSetSourceName
              : newSetCandidateName
          }
          onClose={() => setAdvancedCardTarget(null)}
          onSelect={(card) => {
            if (advancedCardTarget === "source") {
              setNewSetSourceName(card.name);
              setConfirmedSourceName(card.name);
            } else {
              setNewSetCandidateName(card.name);
              setConfirmedCandidateName(card.name);
            }
            setAdvancedCardTarget(null);
          }}
        />
      )}

      {caseDrawerOpen && (
        <div
          aria-hidden="true"
          onClick={closeCaseDrawer}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 40,
            background: "rgba(0, 0, 0, 0.4)",
            backdropFilter: "blur(2px)",
          }}
        />
      )}

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={
          selectedCase
            ? `${selectedCase.sourceName} to ${selectedCase.candidateName} evaluation details`
            : "Evaluation details"
        }
        style={{
          position: "fixed",
          right: 0,
          top: 0,
          zIndex: 50,
          display: "flex",
          flexDirection: "column",
          width: "100%",
          maxWidth: "760px",
          height: "100%",
          overflow: "hidden",
          background: "var(--cr-surface)",
          borderLeft: "1px solid #334155",
          boxShadow: "-16px 0 40px rgba(0, 0, 0, 0.45)",
          transform: caseDrawerOpen ? "translateX(0)" : "translateX(100%)",
          transition: "transform 260ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        {selectedCase && (
          <>
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: "16px",
                padding: "16px 20px",
                borderBottom: "1px solid var(--cr-border)",
                background: "var(--cr-surface)",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    color: "var(--cr-foreground-muted)",
                    fontSize: "11px",
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    marginBottom: "5px",
                  }}
                >
                  Case result
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                    fontWeight: 700,
                  }}
                >
                  {selectedCase.caseType === "deck_replacement" ? (
                    <>
                      <span style={{ color: "var(--cr-foreground)" }}>
                        {selectedCase.sourceName}
                      </span>
                      <span style={{ color: "var(--cr-foreground-muted)" }}>
                        ·
                      </span>
                      <span style={{ color: "var(--cr-secondary)" }}>
                        {selectedCase.candidateName}
                      </span>
                    </>
                  ) : (
                    <>
                      <CardHoverPreview name={selectedCase.sourceName}>
                        <span
                          style={{
                            color: "var(--cr-foreground)",
                            textDecoration: "underline",
                            textDecorationStyle: "dotted",
                            textUnderlineOffset: "3px",
                          }}
                        >
                          {selectedCase.sourceName}
                        </span>
                      </CardHoverPreview>
                      <span style={{ color: "var(--cr-foreground-muted)" }}>
                        →
                      </span>
                      <CardHoverPreview name={selectedCase.candidateName}>
                        <span
                          style={{
                            color: "var(--cr-secondary)",
                            textDecoration: "underline",
                            textDecorationStyle: "dotted",
                            textUnderlineOffset: "3px",
                          }}
                        >
                          {selectedCase.candidateName}
                        </span>
                      </CardHoverPreview>
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={closeCaseDrawer}
                aria-label="Close case details"
                style={{
                  border: 0,
                  borderRadius: "6px",
                  background: "transparent",
                  color: "var(--cr-foreground-muted)",
                  padding: "6px",
                  cursor: "pointer",
                }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: "18px 20px" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "8px",
                  marginBottom: "14px",
                  fontSize: "11px",
                }}
              >
                <ClassificationLabel
                  classification={selectedCase.expectedLabel}
                  prefix="Human label: "
                />
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "3px 7px",
                    borderRadius: "5px",
                    background: "var(--cr-surface-elevated)",
                    color: "var(--cr-foreground-secondary)",
                  }}
                >
                  Expected:
                  <ExpectedChangeLabel change={selectedCase.expectedChange} />
                </span>
                {selectedCase.lastRunAt && (
                  <span
                    title={new Date(selectedCase.lastRunAt).toISOString()}
                    style={{
                      padding: "3px 7px",
                      borderRadius: "5px",
                      background: "var(--cr-surface-elevated)",
                      color: "var(--cr-foreground-secondary)",
                    }}
                  >
                    Last ran {new Date(selectedCase.lastRunAt).toLocaleString()}
                  </span>
                )}
                {!isStandaloneRun &&
                  comparisonCandidateKeys.map((variantKey: string) => {
                    const variantDelta = getVariantDelta(
                      selectedCase,
                      variantKey,
                      primaryCandidateCaseVariantKey,
                    );
                    const baselineRank = getVariantResult(
                      selectedCase,
                      baselineCaseVariantKey,
                      baselineCaseVariantKey,
                      primaryCandidateCaseVariantKey,
                    )?.rank;
                    const verdictLabel = displayedVerdict(
                      variantDelta?.verdict ?? "unchanged",
                      baselineRank,
                    );
                    return (
                      <Fragment key={`drawer-summary-${variantKey}`}>
                        <span
                          title={
                            verdictLabel === "maintained"
                              ? "The card remained at the best possible rank: #1."
                              : undefined
                          }
                          style={{
                            padding: "3px 7px",
                            borderRadius: "5px",
                            background: "var(--cr-surface-elevated)",
                            color: verdictColor(verdictLabel),
                          }}
                        >
                          <CompactVariantName name={variantKey} />:{" "}
                          {verdictLabel.toUpperCase()}
                        </span>
                        {variantDelta?.scoreDelta != null && (
                          <span
                            style={{
                              padding: "3px 7px",
                              borderRadius: "5px",
                              background: "var(--cr-surface-elevated)",
                              color: "var(--cr-foreground-secondary)",
                            }}
                          >
                            <CompactVariantName name={variantKey} /> score Δ{" "}
                            {variantDelta.scoreDelta > 0 ? "+" : ""}
                            {variantDelta.scoreDelta}
                          </span>
                        )}
                        {variantDelta?.rankDelta != null && (
                          <span
                            style={{
                              padding: "3px 7px",
                              borderRadius: "5px",
                              background: "var(--cr-surface-elevated)",
                              color: "var(--cr-foreground-secondary)",
                            }}
                          >
                            <CompactVariantName name={variantKey} /> rank Δ{" "}
                            {variantDelta.rankDelta > 0 ? "+" : ""}
                            {variantDelta.rankDelta}
                          </span>
                        )}
                      </Fragment>
                    );
                  })}
              </div>

              {!isStandaloneRun &&
                comparisonCandidateKeys.map((variantKey: string) => {
                  const assessment = getVariantAssessment(
                    selectedCase,
                    variantKey,
                    primaryCandidateCaseVariantKey,
                  );
                  if (!assessment) return null;
                  const passed = assessment.matchesExpectation === true;
                  const unresolved = assessment.matchesExpectation == null;
                  return (
                    <div
                      key={`drawer-assessment-${variantKey}`}
                      style={{
                        marginBottom: "14px",
                        padding: "10px 11px",
                        border: `1px solid ${unresolved ? "var(--cr-warning)" : passed ? "var(--cr-success)" : "var(--cr-danger)"}`,
                        borderRadius: "7px",
                        background: unresolved
                          ? "var(--cr-primary-subtle)"
                          : passed
                            ? "var(--cr-primary-subtle)"
                            : "var(--cr-primary-subtle)",
                        color: unresolved
                          ? "var(--cr-warning)"
                          : passed
                            ? "var(--cr-success)"
                            : "var(--cr-danger)",
                        fontSize: "11px",
                        lineHeight: 1.5,
                      }}
                    >
                      <div style={{ fontWeight: 800, marginBottom: "3px" }}>
                        {unresolved
                          ? "Expectation not validated"
                          : passed
                            ? "✓ Expected movement"
                            : "✕ Unexpected movement"}
                      </div>
                      <div>{assessment.statement}</div>
                    </div>
                  );
                })}

              {!isStandaloneRun &&
                comparisonCandidateKeys.some(
                  (variantKey: string) =>
                    getVariantDelta(
                      selectedCase,
                      variantKey,
                      primaryCandidateCaseVariantKey,
                    )?.reasons?.length > 0,
                ) && (
                  <div
                    style={{
                      marginBottom: "14px",
                      padding: "9px 10px",
                      border: "1px solid var(--cr-border)",
                      borderRadius: "6px",
                      background: "var(--cr-surface)",
                      color: "var(--cr-foreground-muted)",
                      fontSize: "11px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "5px",
                    }}
                  >
                    {comparisonCandidateKeys.map((variantKey: string) => {
                      const reasons =
                        getVariantDelta(
                          selectedCase,
                          variantKey,
                          primaryCandidateCaseVariantKey,
                        )?.reasons ?? [];
                      return reasons.length > 0 ? (
                        <div key={`drawer-reasons-${variantKey}`}>
                          <strong
                            style={{ color: "var(--cr-foreground-secondary)" }}
                          >
                            <CompactVariantName name={variantKey} />:
                          </strong>{" "}
                          {reasons.join(", ")}
                        </div>
                      ) : null;
                    })}
                  </div>
                )}

              {getMissingInputDetails(
                selectedCase,
                resultVariantKeys,
                baselineCaseVariantKey,
                primaryCandidateCaseVariantKey,
                isStandaloneRun,
              ).length > 0 && (
                <div
                  style={{
                    marginBottom: "14px",
                    padding: "10px",
                    border: "1px solid #ca8a04",
                    borderRadius: "6px",
                    background: "var(--cr-primary-subtle)",
                    fontSize: "11px",
                  }}
                >
                  <div
                    style={{
                      marginBottom: "6px",
                      color: "var(--cr-warning)",
                      fontWeight: 800,
                    }}
                  >
                    Missing input
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "5px",
                    }}
                  >
                    {getMissingInputDetails(
                      selectedCase,
                      resultVariantKeys,
                      baselineCaseVariantKey,
                      primaryCandidateCaseVariantKey,
                      isStandaloneRun,
                    ).map((detail) => (
                      <div
                        key={`${detail.scope}-${detail.code ?? detail.message}`}
                        style={{ color: "var(--cr-warning)", lineHeight: 1.4 }}
                      >
                        <strong>
                          {detail.scope}
                          {detail.variantName ? (
                            <>
                              {" "}
                              — <CompactVariantName name={detail.variantName} />
                            </>
                          ) : (
                            ""
                          )}
                          :
                        </strong>{" "}
                        {detail.message}
                        {detail.code && (
                          <span
                            style={{
                              marginLeft: "6px",
                              color: "var(--cr-warning)",
                              fontSize: "9px",
                            }}
                          >
                            {detail.code}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div
                style={{
                  marginBottom: "14px",
                  padding: "10px",
                  border: "1px solid var(--cr-border)",
                  borderRadius: "7px",
                  background: "var(--cr-surface)",
                }}
              >
                <label
                  htmlFor="ranking-card-filter"
                  style={{
                    display: "block",
                    marginBottom: "6px",
                    color: "var(--cr-foreground-muted)",
                    fontSize: "11px",
                    fontWeight: 700,
                  }}
                >
                  Filter ranked cards
                </label>
                <div style={{ display: "flex", gap: "7px" }}>
                  <input
                    id="ranking-card-filter"
                    type="search"
                    value={rankingCardFilter}
                    onChange={(event) =>
                      setRankingCardFilter(event.target.value)
                    }
                    placeholder="Card name, classification, or rank…"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      border: "1px solid var(--cr-border-strong)",
                      borderRadius: "5px",
                      background: "var(--cr-surface)",
                      color: "var(--cr-foreground)",
                      padding: "7px 9px",
                      fontSize: "11px",
                    }}
                  />
                  {rankingCardFilter && (
                    <button
                      type="button"
                      onClick={() => setRankingCardFilter("")}
                      style={{
                        border: "1px solid var(--cr-border-strong)",
                        borderRadius: "5px",
                        background: "var(--cr-surface-elevated)",
                        color: "var(--cr-foreground-secondary)",
                        padding: "6px 10px",
                        fontSize: "10px",
                        cursor: "pointer",
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                {resultVariantKeys.map(
                  (variantKey: string, variantIndex: number) => (
                    <StrategyResultDetail
                      key={`drawer-result-${variantKey}`}
                      title={
                        isStandaloneRun
                          ? "Result"
                          : variantKey === baselineCaseVariantKey
                            ? "Baseline output"
                            : "Candidate output"
                      }
                      variantName={variantKey}
                      result={getVariantResult(
                        selectedCase,
                        variantKey,
                        baselineCaseVariantKey,
                        primaryCandidateCaseVariantKey,
                      )}
                      accentColor={
                        VARIANT_ACCENT_COLORS[
                          variantIndex % VARIANT_ACCENT_COLORS.length
                        ]
                      }
                      rankingCardFilter={rankingCardFilter}
                    />
                  ),
                )}
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
