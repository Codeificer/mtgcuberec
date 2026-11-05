/**
 * wheel-frequency-v1 — Wheel Frequency Analysis strategy.
 *
 * Analyses which cards consistently wheel (pass all the way around the table
 * and return to the original drafter's pack).  High wheel rates indicate
 * that the card is undervalued, signals a colour is open, or the card is
 * simply weak.
 *
 * A high wheel rate for a strong card suggests the cube has a signalling
 * problem.  A high wheel rate for a weak card confirms it should be cut.
 *
 * Returns rows sorted by wheel count descending.
 */

import type { DraftAnalyticsStrategy } from './lib';
import { countBy } from './lib';

export const wheelFrequencyV1Strategy: DraftAnalyticsStrategy = (picks, wheels, _decks, limit) => {
  if (!wheels.length) {
    return { title: 'Wheel Frequency Analysis', summary: 'No wheel records provided.', rows: [], findings: [] };
  }

  const wheelCounts = countBy(wheels, w => w.cardName);
  const totalDrafts = new Set(wheels.map(w => w.draftId)).size || 1;

  // Build pick counts for cross-reference
  const pickCounts = countBy(picks, p => p.cardName);

  const rows = [...wheelCounts.entries()]
    .map(([name, wheelCount]) => {
      const pickCount = pickCounts.get(name) ?? 0;
      const total = pickCount + wheelCount;
      const wheelRate = total > 0 ? wheelCount / total : 0;
      return {
        Card: name,
        'Wheel Count': wheelCount,
        'Pick Count': pickCount,
        'Wheel Rate': `${Math.round(wheelRate * 100)}%`,
        'Wheels/Draft': Math.round((wheelCount / totalDrafts) * 100) / 100,
      };
    })
    .sort((a, b) => b['Wheel Count'] - a['Wheel Count'])
    .slice(0, limit);

  const highWheelRate = [...wheelCounts.entries()]
    .map(([name, wc]) => {
      const pc = pickCounts.get(name) ?? 0;
      const rate = (wc + pc) > 0 ? wc / (wc + pc) : 0;
      return { name, rate, wc };
    })
    .filter(x => x.rate >= 0.50 && x.wc >= 3)
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 5)
    .map(x => `${x.name} (${Math.round(x.rate * 100)}%)`);

  const findings = [
    `${wheelCounts.size} unique card(s) wheeled across ${totalDrafts} draft(s).`,
    highWheelRate.length
      ? `Consistently wheeling cards (≥50% wheel rate): ${highWheelRate.join(', ')}. Consider cutting or evaluating why these are unpopular.`
      : 'No cards are consistently wheeling at high rates.',
  ];

  return { title: 'Wheel Frequency Analysis', summary: `${wheels.length} wheel events across ${totalDrafts} draft(s).`, rows, findings };
};
