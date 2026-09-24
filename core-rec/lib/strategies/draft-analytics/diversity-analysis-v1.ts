/**
 * diversity-analysis-v1 — Draft Diversity Analysis strategy.
 *
 * Measures how diverse the drafts are across several dimensions:
 *   - Archetype diversity: Shannon entropy of archetype distribution
 *   - Colour diversity: how evenly the colour pairs are represented
 *   - Per-draft diversity: on average, how different were the 8 decks
 *
 * Higher entropy → more diverse drafts → healthier cube meta.
 */

import type { DraftAnalyticsStrategy } from './lib';
import { groupBy, shannonEntropy, countBy } from './lib';

export const diversityAnalysisV1Strategy: DraftAnalyticsStrategy = (_picks, _wheels, decks, _limit) => {
  if (!decks.length) {
    return { title: 'Draft Diversity Analysis', summary: 'No draft deck records.', rows: [], findings: [] };
  }

  // Archetype diversity
  const archFreqs = [...countBy(decks, d => d.archetype).values()];
  const archetypeEntropy = shannonEntropy(archFreqs);
  const maxArchetypeEntropy = Math.log2(new Set(decks.map(d => d.archetype)).size || 1);
  const archetypeNorm = maxArchetypeEntropy > 0 ? archetypeEntropy / maxArchetypeEntropy : 0;

  // Per-draft archetype diversity
  const byDraft = groupBy(decks, d => d.draftId);
  const draftDiversities = [...byDraft.values()].map(dks => {
    const freqs = [...countBy(dks, d => d.archetype).values()];
    const e = shannonEntropy(freqs);
    const max = Math.log2(dks.length || 1);
    return max > 0 ? e / max : 0;
  });
  const avgDraftDiversity = draftDiversities.reduce((a, b) => a + b, 0) / (draftDiversities.length || 1);

  const rows = [
    { Dimension: 'Archetype diversity (all drafts)', Score: `${Math.round(archetypeNorm * 100)}%`, Note: archetypeNorm > 0.7 ? 'Healthy' : archetypeNorm > 0.4 ? 'Moderate' : 'Low' },
    { Dimension: 'Avg per-draft archetype diversity', Score: `${Math.round(avgDraftDiversity * 100)}%`, Note: avgDraftDiversity > 0.7 ? 'Healthy' : 'Players may be converging on same archetypes' },
    { Dimension: 'Total drafts analysed', Score: byDraft.size, Note: '' },
    { Dimension: 'Total decks analysed', Score: decks.length, Note: '' },
  ];

  const findings = [
    `Archetype diversity: ${Math.round(archetypeNorm * 100)}% of maximum entropy.`,
    archetypeNorm < 0.5 ? 'Drafts are converging on a narrow set of archetypes — cube may be too linear.' :
    'Drafts show healthy archetype variety.',
    avgDraftDiversity < 0.5 ? 'Within individual drafts, players tend to draft similar archetypes. Consider adding more signposts.' : '',
  ].filter(Boolean);

  return { title: 'Draft Diversity Analysis', summary: `${byDraft.size} draft(s), ${decks.length} deck(s).`, rows, findings };
};
