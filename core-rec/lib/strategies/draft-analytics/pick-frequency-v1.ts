/**
 * pick-frequency-v1 — Pick Frequency Analysis strategy.
 *
 * Computes how often each card was picked and at what pick number.
 * Cards picked consistently early (pick 1–3) are identified as high-value
 * signals.  Cards picked very late or not at all are potential cuts.
 *
 * Returns rows sorted by average pick position ascending (most-wanted first).
 */

import type { DraftAnalyticsStrategy } from './lib';
import { groupBy, mean } from './lib';

export const pickFrequencyV1Strategy: DraftAnalyticsStrategy = (picks, _wheels, _decks, limit) => {
  if (!picks.length) {
    return { title: 'Pick Frequency Analysis', summary: 'No pick records provided.', rows: [], findings: [] };
  }

  const byCard = groupBy(picks, p => p.cardName);
  const totalDrafts = new Set(picks.map(p => p.draftId)).size || 1;

  const rows = [...byCard.entries()]
    .map(([name, cardPicks]) => ({
      Card: name,
      'Total Picks': cardPicks.length,
      'Avg Pick #': Math.round(mean(cardPicks.map(p => p.pickNumber + 1)) * 10) / 10,
      'Avg Pack #': Math.round(mean(cardPicks.map(p => p.packNumber + 1)) * 10) / 10,
      'Picks/Draft': Math.round((cardPicks.length / totalDrafts) * 100) / 100,
    }))
    .sort((a, b) => a['Avg Pick #'] - b['Avg Pick #'])
    .slice(0, limit);

  // High-value: picked before pick 4 on average
  const highValue = [...byCard.entries()]
    .filter(([, ps]) => mean(ps.map(p => p.pickNumber + 1)) <= 3)
    .map(([name]) => name)
    .slice(0, 5);

  // Low value: picked after pick 10 on average
  const lowValue = [...byCard.entries()]
    .filter(([, ps]) => mean(ps.map(p => p.pickNumber + 1)) >= 10)
    .map(([name]) => name)
    .slice(0, 5);

  const findings = [
    `${byCard.size} unique cards picked across ${totalDrafts} draft(s).`,
    highValue.length ? `Most contested cards (avg pick ≤3): ${highValue.join(', ')}.` : '',
    lowValue.length  ? `Late picks (avg pick ≥10) — potential cuts: ${lowValue.join(', ')}.` : '',
  ].filter(Boolean);

  return { title: 'Pick Frequency Analysis', summary: `${picks.length} picks across ${totalDrafts} draft(s).`, rows, findings };
};
