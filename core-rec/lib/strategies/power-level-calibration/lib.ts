/**
 * Shared types and helpers for power-level-calibration strategies.
 *
 * A power-level-calibration strategy receives an existing cube and a
 * candidate pool, and returns swap suggestions that move the cube's overall
 * power level toward a target band (e.g. Vintage, Legacy, Peasant, Pauper,
 * Commander, or a numeric custom level).
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type CalibrationCard = {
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
  prices: { usd?: string | null } | null;
};

// ---------------------------------------------------------------------------
// Power bands
// ---------------------------------------------------------------------------

/**
 * Named power bands, ordered from lowest (pauper) to highest (vintage).
 * 'custom' uses the numeric `targetPower` field.
 */
export type PowerBand =
  | 'pauper'
  | 'peasant'
  | 'commander'
  | 'legacy'
  | 'vintage'
  | 'custom';

/** Numeric power score associated with each named band (0–100 scale). */
export const POWER_BAND_SCORES: Record<PowerBand, number> = {
  pauper:    20,
  peasant:   35,
  commander: 55,
  legacy:    75,
  vintage:   90,
  custom:    50, // overridden by targetPower
};

// ---------------------------------------------------------------------------
// Context & report shapes
// ---------------------------------------------------------------------------

export type CalibrationContext = {
  /** Cards currently in the cube. */
  cubeCards: CalibrationCard[];
  /** Pre-filtered pool of candidate replacements. */
  candidates: CalibrationCard[];
  /** Target power band. */
  powerBand: PowerBand;
  /**
   * 0–100 target power score when powerBand === 'custom'.
   * Ignored for named bands.
   */
  targetPower?: number;
};

export type CalibrationSwap = {
  cut: CalibrationCard;
  add: CalibrationCard;
  /** How much this swap moves the cube toward the target. */
  delta: number;
  reason: string;
};

export type CalibrationReport = {
  currentPowerScore: number;
  targetPowerScore: number;
  swaps: CalibrationSwap[];
  summary: string;
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

export type PowerLevelCalibrationStrategy = (
  ctx: CalibrationContext,
  limit: number,
) => CalibrationReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/**
 * Heuristic power score for a single card (0–100 scale).
 * Considers rarity, CMC efficiency, and high-power oracle-text signals.
 */
export function cardPowerScore(c: CalibrationCard): number {
  let score = 0;

  // Rarity base
  switch (c.rarity.toLowerCase()) {
    case 'mythic':   score += 40; break;
    case 'rare':     score += 28; break;
    case 'uncommon': score += 16; break;
    default:         score += 6;  break;
  }

  // CMC efficiency bonus (lower CMC → higher power ceiling)
  if (c.cmc <= 1) score += 20;
  else if (c.cmc === 2) score += 12;
  else if (c.cmc === 3) score += 6;

  // High-power oracle-text signals
  const text = (c.oracleText ?? '').toLowerCase();
  const HIGH_POWER_SIGNALS = [
    'tutor', 'search your library', 'extra turn', 'combo', 'infinite',
    'draw two', 'draw three', 'counter target', 'exile target', 'annihilator',
    'storm', 'copy', 'free', 'untap all', 'double your',
  ];
  for (const sig of HIGH_POWER_SIGNALS) {
    if (text.includes(sig)) score += 8;
  }

  return Math.min(100, score);
}

export function isLand(c: CalibrationCard): boolean {
  return c.type.toLowerCase().includes('land');
}
