/**
 * training-sets.ts
 *
 * Aggregates all training sets for the validation page.
 *
 * Static sets (e.g. Set 1) are defined inline in training-set-1.ts.
 * CSV-based sets are loaded from src/data/validation/*.csv at server
 * evaluation time via Node's `fs` module — no CSV library needed.
 *
 * To add a new dataset: drop a .csv into src/data/validation/ with the
 * taxonomy column schema (see training-set-2.csv for reference).
 * It will be picked up automatically on the next build / server restart.
 */

import fs from "fs";
import path from "path";
import { TRAINING_SET_1, type TrainingPair, type Classification } from "./training-set-1";
import {
  TRAINING_SET_3,
  TRAINING_SET_3_RECOMMENDED_CONTEXT_CARDS,
} from "./training-set-3";

export interface TrainingSetDefinition {
  label: string;
  pairs: TrainingPair[];
  recommendedContextCards?: string[];
}

// ── Minimal CSV parser ────────────────────────────────────────────────────────
// Handles quoted fields (including newlines inside quotes) and escaped quotes.

function parseCSV(raw: string): Record<string, string>[] {
  const rows: Record<string, string>[] = [];
  let headers: string[] = [];
  let field = "";
  let inQuote = false;
  let fields: string[] = [];
  let isHeader = true;

  const commitField = () => { fields.push(field); field = ""; };
  const commitRow = () => {
    if (fields.length === 0) return;
    if (isHeader) { headers = fields; isHeader = false; }
    else {
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => { obj[h] = fields[i] ?? ""; });
      rows.push(obj);
    }
    fields = [];
  };

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inQuote) {
      if (ch === '"' && next === '"') { field += '"'; i++; }
      else if (ch === '"') { inQuote = false; }
      else { field += ch; }
    } else {
      if (ch === '"') { inQuote = true; }
      else if (ch === ',') { commitField(); }
      else if (ch === '\r' && next === '\n') { commitField(); commitRow(); i++; }
      else if (ch === '\n' || ch === '\r') { commitField(); commitRow(); }
      else { field += ch; }
    }
  }
  commitField();
  commitRow();
  return rows;
}

// ── Map taxonomy CSV row → TrainingPair ──────────────────────────────────────

function mapClassification(raw: string): Classification {
  if (raw === "strict_candidate")           return "strict";
  if (raw === "high_confidence_with_caveat") return "near_strict";
  if (raw === "near_strict_candidate")      return "near_strict";
  return "near_strict";
}

function csvRowToTrainingPair(r: Record<string, string>): TrainingPair {
  const cls = mapClassification(r.classification ?? "");
  return {
    rank:                      Number(r.rank ?? 0),
    old_card:                  r.old_card ?? "",
    new_card:                  r.new_card ?? "",
    classification:            cls,
    upgrade_type:              (r.upgrade_evidence ?? "").split(";")[0].trim().replace(/\s+/g, "_") || "upgrade",
    old_mana_cost:             r.old_mana_cost ?? "",
    new_mana_cost:             r.new_mana_cost ?? "",
    automation_reason:         r.upgrade_evidence ?? "",
    include_in_strict_training: cls === "strict",
    validation_note:           r.caveats || "Verify current Oracle text, card supertypes/subtypes, and color requirements before auto-accepting.",
  };
}

// ── Load all CSVs from src/data/validation/ ──────────────────────────────────

function loadCSVSets(): Record<string, TrainingSetDefinition> {
  const result: Record<string, TrainingSetDefinition> = {};
  const dir = path.join(process.cwd(), "src", "data", "validation");
  if (!fs.existsSync(dir)) return result;

  const files = fs.readdirSync(dir)
    .filter(f => f.endsWith(".csv"))
    .sort();

  for (const file of files) {
    const raw     = fs.readFileSync(path.join(dir, file), "utf-8");
    const rows    = parseCSV(raw);
    const pairs   = rows.map(csvRowToTrainingPair).filter(p => p.old_card);
    const num     = file.replace(/^training-set-/, "").replace(".csv", "");
    const key     = `csv-${num}`;
    const label   = `Set ${num} — CSV Dataset (${pairs.length} pairs)`;
    result[key]   = { label, pairs };
  }
  return result;
}

// ── Combined TRAINING_SETS export ────────────────────────────────────────────

export { type TrainingPair, type Classification };

export const TRAINING_SETS: Record<string, TrainingSetDefinition> = {
  "set-1": { label: "Set 1 — Core Replacement Taxonomy", pairs: TRAINING_SET_1 },
  "set-3": {
    label: "Set 3 — Fluctuator Cycling Synergy",
    pairs: TRAINING_SET_3,
    recommendedContextCards: TRAINING_SET_3_RECOMMENDED_CONTEXT_CARDS,
  },
  ...loadCSVSets(),
};
