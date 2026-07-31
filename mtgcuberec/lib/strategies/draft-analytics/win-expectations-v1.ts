/**
 * win-expectations-v1 — Archetype Win Expectations strategy.
 *
 * Computes average win-rate per archetype across all recorded draft decks.
 * Also surfaces archetypes with very low sample sizes (< 5 drafts) where
 * win-rate data may not be reliable.
 */

import type { DraftAnalyticsStrategy } from './lib';
import { groupBy, mean } from './lib';

export const winExpectationsV1Strategy: DraftAnalyticsStrategy = (_picks, _wheels, decks, _limit) => {
  if (!decks.length) {
    return { title: 'Archetype Win Expectations', summary: 'No draft deck records provided.', rows: [], findings: [] };
  }

  const byArchetype = groupBy(decks, d => d.archetype);

  const rows = [...byArchetype.entries()]
    .map(([arch, dks]) => ({
      Archetype: arch,
      Drafts: dks.length,
      'Avg Win Rate': `${Math.round(mean(dks.map(d => d.winRate)) * 100)}%`,
      'Best Win Rate': `${Math.round(Math.max(...dks.map(d => d.winRate)) * 100)}%`,
    }))
    .sort((a, b) => parseFloat(b['Avg Win Rate']) - parseFloat(a['Avg Win Rate']));

  const findings: string[] = [];
  const winRates = [...byArchetype.entries()].map(([arch, dks]) => ({ arch, avg: mean(dks.map(d => d.winRate)), count: dks.length }));
  const strong = winRates.filter(r => r.avg >= 0.60 && r.count >= 5).map(r => r.arch);
  const weak   = winRates.filter(r => r.avg <= 0.40 && r.count >= 5).map(r => r.arch);
  const thin   = winRates.filter(r => r.count < 5).map(r => r.arch);

  if (strong.length) findings.push(`Strong archetypes (≥60% win-rate): ${strong.join(', ')}.`);
  if (weak.length)   findings.push(`Weak archetypes (≤40% win-rate): ${weak.join(', ')}. Consider buffing these.`);
  if (thin.length)   findings.push(`Low sample size (<5 drafts): ${thin.join(', ')} — data may be unreliable.`);
  if (!findings.length) findings.push('All archetypes have similar win rates — cube appears well-balanced.');

  return { title: 'Archetype Win Expectations', summary: `${decks.length} deck records across ${byArchetype.size} archetype(s).`, rows, findings };
};
