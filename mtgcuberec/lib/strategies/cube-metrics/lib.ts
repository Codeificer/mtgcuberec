/**
 * Shared types and helpers for cube-metrics strategies.
 *
 * Cube-metrics strategies receive a cube's card pool and return a single
 * numeric or structured metric report — colour balance, mana curve, type
 * distribution, interaction density, removal density, or creature density.
 * Each strategy is self-contained and returns a MetricReport.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type MetricCard = {
  scryfallId: string;
  name: string;
  manaCost: string | null;
  cmc: number;
  colors: string[];
  colorIdentity: string[];
  type: string;
  oracleText: string | null;
  rarity: string;
  set: string;
};

// ---------------------------------------------------------------------------
// Report shape
// ---------------------------------------------------------------------------

export type MetricDataPoint = {
  label: string;
  value: number;
  /** Optional benchmark to compare against (e.g. ideal percentage). */
  benchmark?: number;
  /** True when the value is outside a healthy range. */
  flagged?: boolean;
  note?: string;
};

export type MetricReport = {
  /** Short title of this metric. */
  metric: string;
  /** Overall health score 0–100 (100 = perfectly balanced). */
  healthScore: number;
  /** Individual data points (e.g. per-colour counts, per-CMC counts). */
  dataPoints: MetricDataPoint[];
  /** Human-readable findings. */
  findings: string[];
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

/**
 * A cube-metrics strategy function.
 * Receives the full card pool and returns a MetricReport.
 */
export type CubeMetricStrategy = (cards: MetricCard[]) => MetricReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function isLand(c: MetricCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function isCreature(c: MetricCard): boolean {
  return c.type.toLowerCase().includes('creature');
}

export function isInstant(c: MetricCard): boolean {
  return c.type.toLowerCase().includes('instant');
}

export function isSorcery(c: MetricCard): boolean {
  return c.type.toLowerCase().includes('sorcery');
}

export function isEnchantment(c: MetricCard): boolean {
  return c.type.toLowerCase().includes('enchantment');
}

export function isArtifact(c: MetricCard): boolean {
  return c.type.toLowerCase().includes('artifact');
}

export function isPlaneswalker(c: MetricCard): boolean {
  return c.type.toLowerCase().includes('planeswalker');
}

export function cmcBucket(cmc: number): number {
  if (cmc <= 1) return 0;
  if (cmc <= 2) return 1;
  if (cmc <= 3) return 2;
  if (cmc <= 4) return 3;
  return 4;
}

/** Mean of an array of numbers. */
export function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Standard deviation of an array of numbers. */
export function stddev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / values.length);
}
