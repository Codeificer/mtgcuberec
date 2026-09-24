/**
 * Shared strategy metadata type.
 *
 * Every registered strategy in every type (draft, deck, cube, replacement)
 * carries a `meta` field of this shape.  The admin UI reads these fields to
 * power the Strategies tab — version browsing, comparison, and active-default
 * management.
 *
 * Convention
 * ──────────
 * • `key`     — stable versioned identifier stored in DB rows, e.g. "aggro-v1".
 *               Matches the `name` field on the parent entry.
 * • `family`  — base name without the version suffix, e.g. "aggro".
 *               Derived automatically by `defineMeta` if not overridden.
 * • `version` — semver-ish string, e.g. "v1", "v2", "v1.1".
 * • `strategyType` — which registry this belongs to.
 */

export type StrategyType =
  | 'draft'
  | 'deck'
  | 'cube'
  | 'replacement'
  | 'cube-analysis'
  | 'cube-optimization'
  | 'archetype-builder'
  | 'theme-expansion'
  | 'power-level-calibration'
  | 'budget-conversion'
  | 'cube-identity-review'
  | 'set-update'
  | 'rotation'
  | 'banlist-restriction'
  | 'meta-adaptation'
  | 'duplicate-cleanup'
  | 'deck-advisor'
  | 'card-evaluation'
  | 'archetype-analysis'
  | 'cube-metrics'
  | 'draft-analytics';

export type StrategyMeta = {
  /** Stable versioned key — must match the parent entry's `name`. */
  key: string;
  /** Base name without version suffix (e.g. "aggro" from "aggro-v1"). */
  family: string;
  /** Human-readable label. */
  label: string;
  /** Full description of the strategy's approach. */
  description: string;
  /** Version string (e.g. "v1", "v2"). */
  version: string;
  /** Which strategy registry this belongs to. */
  strategyType: StrategyType;
  /** ISO date string — when this version was first written. */
  createdAt: string;
  /** ISO date string — when this version was last modified. */
  updatedAt: string;
};

// ---------------------------------------------------------------------------
// Builder helper
// ---------------------------------------------------------------------------

/**
 * Construct a `StrategyMeta` from minimal inputs.
 * `family` and `version` are derived from `key` when not supplied.
 *
 * Key convention: "<family>-v<N>"  e.g. "aggro-v1" → family="aggro", version="v1"
 * Any key not matching the pattern falls back to family=key, version="v1".
 */
export function defineMeta(opts: {
  key: string;
  label: string;
  description: string;
  strategyType: StrategyType;
  createdAt: string;
  updatedAt?: string;
  /** Override auto-derived family. */
  family?: string;
  /** Override auto-derived version. */
  version?: string;
}): StrategyMeta {
  // Parse "aggro-v1" → family="aggro", version="v1"
  const match = opts.key.match(/^(.+)-(v\d[\w.]*)$/);
  const family  = opts.family  ?? (match ? match[1]! : opts.key);
  const version = opts.version ?? (match ? match[2]! : 'v1');

  return {
    key:          opts.key,
    family,
    label:        opts.label,
    description:  opts.description,
    version,
    strategyType: opts.strategyType,
    createdAt:    opts.createdAt,
    updatedAt:    opts.updatedAt ?? opts.createdAt,
  };
}
