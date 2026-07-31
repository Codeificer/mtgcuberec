/**
 * review-v1 — Cube Identity Review strategy.
 *
 * Analyses the cube's card pool and returns a structured report describing:
 *   - What themes / keywords define the cube (dominant traits, >10% density)
 *   - What themes are half-developed and could be cut or deepened (5–10%)
 *   - Colour-pair identity signals
 *   - Actionable recommendations to reinforce or focus the identity
 */

import type { CubeIdentityReviewStrategy, IdentityTrait, IdentityRecommendation, CubeIdentityReport } from './lib';
import { isLand, keywordDensity } from './lib';

const THEME_SIGNALS: Array<{ name: string; keywords: string[] }> = [
  { name: 'Graveyard',      keywords: ['graveyard', 'flashback', 'dredge', 'unearth', 'mill', 'return from'] },
  { name: 'Sacrifice',      keywords: ['sacrifice', 'dies', 'whenever a creature dies'] },
  { name: 'Tokens',         keywords: ['token', 'create', 'populate', 'convoke'] },
  { name: 'Counters',       keywords: ['+1/+1 counter', 'proliferate', 'put a counter'] },
  { name: 'Spellslinger',   keywords: ['instant', 'sorcery', 'prowess', 'magecraft', 'whenever you cast'] },
  { name: 'Ramp',           keywords: ['search your library for a land', 'add', 'mana'] },
  { name: 'Card Draw',      keywords: ['draw a card', 'draw two', 'draw three', 'scry', 'surveil'] },
  { name: 'Removal',        keywords: ['destroy target', 'exile target', 'counter target'] },
  { name: 'Lifegain',       keywords: ['gain life', 'lifelink', 'you gain'] },
  { name: 'Tribal',         keywords: ['elf', 'zombie', 'human', 'goblin', 'vampire', 'dragon', 'merfolk', 'knight'] },
  { name: 'Equipment',      keywords: ['equip', 'equipped creature', 'attach'] },
  { name: 'Enchantress',    keywords: ['enchantment', 'aura', 'whenever you cast an enchantment'] },
  { name: 'Reanimator',     keywords: ['return target creature card', 'from your graveyard to the battlefield'] },
  { name: 'Storm / Combo',  keywords: ['storm', 'extra turn', 'untap all', 'copy', 'tutor'] },
  { name: 'Landfall',       keywords: ['landfall', 'whenever a land enters'] },
  { name: 'Tempo',          keywords: ['flash', 'bounce', 'return target', 'tap target'] },
];

const COLOR_NAMES: Record<string, string> = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };

export const identityReviewV1Strategy: CubeIdentityReviewStrategy = (cards) => {
  const nonLands = cards.filter(c => !isLand(c));

  // ── Theme densities ───────────────────────────────────────────────────────
  const allTraits: (IdentityTrait & { _density: number })[] = THEME_SIGNALS.map(({ name, keywords }) => {
    const density = Math.max(...keywords.map(kw => keywordDensity(cards, kw)));
    const topKw = keywords.find(kw => keywordDensity(cards, kw) === density) ?? keywords[0]!;
    return {
      name,
      coverage: Math.round(density * 100) / 100,
      notes: `~${Math.round(density * 100)}% of non-land cards reference "${topKw}".`,
      _density: density,
    };
  }).sort((a, b) => b._density - a._density);

  const dominantTraits: IdentityTrait[] = allTraits
    .filter(t => t._density >= 0.10)
    .map(({ _density: _, ...t }) => t);

  const fragmentedTraits: IdentityTrait[] = allTraits
    .filter(t => t._density >= 0.04 && t._density < 0.10)
    .map(({ _density: _, ...t }) => t);

  // ── Colour identity ───────────────────────────────────────────────────────
  const colorCounts: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  for (const c of nonLands) {
    for (const col of c.colors) {
      if (col in colorCounts) colorCounts[col]!++;
    }
  }
  const colorsPresent = Object.entries(colorCounts)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([col]) => COLOR_NAMES[col] ?? col);

  // ── Identity summary ──────────────────────────────────────────────────────
  const topThemeNames = dominantTraits.slice(0, 2).map(t => t.name);
  const identitySummary = topThemeNames.length
    ? `A ${colorsPresent.slice(0, 3).join('/')} cube built around ${topThemeNames.join(' and ')}.`
    : `A ${colorsPresent.slice(0, 3).join('/')} cube with no single dominant theme.`;

  // ── Recommendations ───────────────────────────────────────────────────────
  const recommendations: IdentityRecommendation[] = [];

  // Colour imbalance
  const counts = Object.values(colorCounts).filter(n => n > 0);
  if (counts.length > 1) {
    const max = Math.max(...counts);
    const min = Math.min(...counts);
    if (max - min > nonLands.length * 0.12) {
      recommendations.push({
        dimension: 'Colour balance',
        action: 'Some colours are significantly over- or under-represented. Trim the largest colour and add cards from the smallest to even out the curve.',
        priority: 'medium',
      });
    }
  }

  // Fragmented themes — cut or deepen
  for (const t of fragmentedTraits.slice(0, 3)) {
    recommendations.push({
      dimension: `${t.name} support`,
      action: `${t.name} has thin coverage (${Math.round(t.coverage * 100)}%). Either add 6–10 more focused cards to make it a real archetype, or cut the stragglers entirely to sharpen the cube's identity.`,
      priority: t.coverage >= 0.07 ? 'medium' : 'low',
    });
  }

  // No dominant theme
  if (dominantTraits.length === 0) {
    recommendations.push({
      dimension: 'Theme focus',
      action: 'No theme reaches >10% density. Pick 2–3 mechanics to champion and cut cards that don\'t serve any of them.',
      priority: 'high',
    });
  }

  // Too many dominant themes — may feel unfocused
  if (dominantTraits.length > 5) {
    recommendations.push({
      dimension: 'Theme focus',
      action: `The cube supports ${dominantTraits.length} dominant themes. Consider narrowing to 3–4 to give each archetype more critical mass.`,
      priority: 'low',
    });
  }

  // Low land count
  const landCount = cards.filter(c => isLand(c)).length;
  if (cards.length > 0 && landCount / cards.length < 0.10) {
    recommendations.push({
      dimension: 'Mana fixing',
      action: 'Lands make up less than 10% of the cube. Drafters building multi-colour archetypes may struggle. Consider adding dual lands or fixing spells.',
      priority: 'high',
    });
  }

  return {
    identitySummary,
    dominantTraits,
    fragmentedTraits,
    recommendations,
  } satisfies CubeIdentityReport;
};
