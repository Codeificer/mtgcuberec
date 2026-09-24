/**
 * Power Level Calibration Strategy Registry
 *
 * A power-level-calibration strategy receives an existing cube, a candidate
 * pool, and a target power band, then returns swap suggestions that move the
 * cube's average power score toward Vintage, Legacy, Peasant, Pauper,
 * Commander, or a custom numeric target.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/power-level-calibration/<name>.ts` and export a `PowerLevelCalibrationStrategy`.
 * 2. Import it below and add an entry to `POWER_CALIBRATION_REGISTRY`.
 */

export type { CalibrationCard, CalibrationContext, CalibrationReport, PowerLevelCalibrationStrategy, PowerBand } from './lib';
export type { StrategyMeta } from '../meta';

import type { PowerLevelCalibrationStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { powerCalibrationV1Strategy } from './calibration-v1';

export type PowerCalibrationEntry = {
  name: string;
  meta: StrategyMeta;
  fn: PowerLevelCalibrationStrategy;
};

const POWER_CALIBRATION_REGISTRY: PowerCalibrationEntry[] = [
  {
    name: 'calibration-v1',
    meta: defineMeta({
      key: 'calibration-v1',
      label: 'Power Level Calibration',
      description: 'Brings the cube closer to a target power band: Vintage, Legacy, Peasant, Pauper, Commander, or a custom level.',
      strategyType: 'power-level-calibration',
      createdAt: '2025-01-01',
    }),
    fn: powerCalibrationV1Strategy,
  },
];

export const DEFAULT_POWER_CALIBRATION_STRATEGY = 'calibration-v1';

export function listPowerCalibrationStrategies(): PowerCalibrationEntry[] {
  return POWER_CALIBRATION_REGISTRY;
}

export function resolvePowerCalibrationStrategy(name: string): PowerLevelCalibrationStrategy {
  return POWER_CALIBRATION_REGISTRY.find(e => e.name === name)?.fn ?? powerCalibrationV1Strategy;
}
