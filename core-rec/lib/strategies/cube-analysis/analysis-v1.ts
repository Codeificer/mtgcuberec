/**
 * analysis-v1 — Cube Analysis strategy.
 *
 * Produces a structured report covering:
 *   - Type breakdown (creatures / instants / sorceries / enchantments / artifacts / planeswalkers / lands / other)
 *   - Colour distribution across non-land cards
 *   - Mana curve (CMC buckets 0–6+)
 *   - Rarity distribution
 *   - Archetype support detection (12 common archetypes)
 *   - Textual findings with recommendations
 */

import type { CubeAnalysisStrategy, AnalysisCard, ArchetypeSupport } from './lib';
import { isLand } from './lib';

const ARCHETYPE_SIGNALS: Record<string, string[]> = {
  reanimator:  ['graveyard', 'return', 'unearth', 'flashback', 'dredge', 'mill', 'discard'],
  storm:       ['storm', 'copy', 'mana', 'draw a card', 'ritual'],
  aristocrats: ['sacrifice', 'dies', 'token', 'whenever a creature', 'drain'],
  tokens:      ['token', 'populate', 'create', 'anthem', '+1/+1 counter'],
  aggro:       ['haste', 'first strike', 'double strike', 'trample', 'attack'],
  control:     ['counter', 'destroy', 'exile', 'draw a card', 'wrath'],
  combo:       ['tutor', 'search', 'untap', 'extra turn', 'copy'],
  midrange:    ['enters the battlefield', 'planeswalker'],
  ramp:        ['add', 'mana', 'search your library for a land'],
  tempo:       ['flash', 'return', 'bounce', 'tap', 'flying'],
  spellslinger: ['instant', 'sorcery', 'prowess', 'magecraft', 'whenever you cast'],
  tribal:      ['elf', 'zombie', 'human', 'goblin', 'vampire', 'dragon', 'merfolk'],
};

function archetypeHits(card: AnalysisCard, signals: string[]): boolean {
  const text = ((card.oracleText ?? '') + ' ' + card.type).toLowerCase();
  return signals.some(s => text.includes(s));
}

export const analysisV1Strategy: CubeAnalysisStrategy = (cards) => {
  const total = cards.length;
  if (total === 0) {
    return {
      totalCards: 0,
      typeBreakdown: { creatures: 0, instants: 0, sorceries: 0, enchantments: 0, artifacts: 0, planeswalkers: 0, lands: 0, other: 0 },
      colorDistribution: {},
      manaCurve: { buckets: {}, averageCmc: 0 },
      rarityDistribution: {},
      archetypeSupport: [],
      findings: ['No cards in the cube.'],
    };
  }

  // ── Type breakdown ────────────────────────────────────────────────────────
  const typeBreakdown = { creatures: 0, instants: 0, sorceries: 0, enchantments: 0, artifacts: 0, planeswalkers: 0, lands: 0, other: 0 };
  for (const c of cards) {
    const t = c.type.toLowerCase();
    if (t.includes('land'))         typeBreakdown.lands++;
    else if (t.includes('creature')) typeBreakdown.creatures++;
    else if (t.includes('instant'))  typeBreakdown.instants++;
    else if (t.includes('sorcery'))  typeBreakdown.sorceries++;
    else if (t.includes('enchantment')) typeBreakdown.enchantments++;
    else if (t.includes('artifact')) typeBreakdown.artifacts++;
    else if (t.includes('planeswalker')) typeBreakdown.planeswalkers++;
    else                             typeBreakdown.other++;
  }

  // ── Colour distribution (non-land) ───────────────────────────────────────
  const colorDistribution: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const nonLands = cards.filter(c => !isLand(c));
  for (const c of nonLands) {
    if (!c.colors.length) { colorDistribution['C']!++; continue; }
    for (const col of c.colors) {
      if (col in colorDistribution) colorDistribution[col]!++;
    }
  }

  // ── Mana curve ───────────────────────────────────────────────────────────
  const buckets: Record<number, number> = {};
  let cmcSum = 0;
  for (const c of nonLands) {
    const b = Math.min(c.cmc, 6);
    buckets[b] = (buckets[b] ?? 0) + 1;
    cmcSum += c.cmc;
  }
  const averageCmc = nonLands.length ? cmcSum / nonLands.length : 0;

  // ── Rarity distribution ───────────────────────────────────────────────────
  const rarityDistribution: Record<string, number> = {};
  for (const c of cards) {
    const r = c.rarity.toLowerCase();
    rarityDistribution[r] = (rarityDistribution[r] ?? 0) + 1;
  }

  // ── Archetype support ─────────────────────────────────────────────────────
  const archetypeSupport: ArchetypeSupport[] = Object.entries(ARCHETYPE_SIGNALS).map(([arch, sigs]) => {
    const hits = nonLands.filter(c => archetypeHits(c, sigs));
    return { archetype: arch, cardCount: hits.length, coverage: hits.length / Math.max(nonLands.length, 1) };
  }).sort((a, b) => b.coverage - a.coverage);

  // ── Findings ──────────────────────────────────────────────────────────────
  const findings: string[] = [];

  // Colour balance
  const colorCounts = ['W', 'U', 'B', 'R', 'G'].map(c => colorDistribution[c] ?? 0);
  const colorMax = Math.max(...colorCounts);
  const colorMin = Math.min(...colorCounts);
  if (nonLands.length > 0 && (colorMax - colorMin) / nonLands.length > 0.15) {
    findings.push('Colour distribution is skewed. Consider balancing the five colours more evenly.');
  } else {
    findings.push('Colour distribution looks reasonably balanced.');
  }

  // Mana curve
  if (averageCmc > 3.5) findings.push(`Average CMC is ${averageCmc.toFixed(2)} — consider cutting some high-CMC cards to speed up games.`);
  else if (averageCmc < 2.0) findings.push(`Average CMC is ${averageCmc.toFixed(2)} — the cube may be too aggressive or lacking late-game payoffs.`);
  else findings.push(`Average CMC is ${averageCmc.toFixed(2)}, which is in a healthy range.`);

  // Creature density
  const creaturePct = total > 0 ? typeBreakdown.creatures / total : 0;
  if (creaturePct < 0.3) findings.push('Creature count is low (<30%). Drafters may struggle to build boards.');
  else if (creaturePct > 0.55) findings.push('Creature count is very high (>55%). Non-creature spells may feel thin.');

  // Land density
  const landPct = total > 0 ? typeBreakdown.lands / total : 0;
  if (landPct < 0.10) findings.push('Land count is below 10% — fixing may be insufficient for multi-colour archetypes.');
  else if (landPct > 0.20) findings.push('Land count is above 20% — consider trimming lands to add more spells.');

  // Top archetypes
  const topArchetypes = archetypeSupport.filter(a => a.coverage > 0.1).slice(0, 3);
  if (topArchetypes.length) {
    findings.push(`Strongest supported archetypes: ${topArchetypes.map(a => `${a.archetype} (${Math.round(a.coverage * 100)}%)`).join(', ')}.`);
  }

  // Thin archetypes
  const thinArchetypes = archetypeSupport.filter(a => a.coverage > 0 && a.coverage < 0.05);
  if (thinArchetypes.length) {
    findings.push(`These archetypes have thin support (<5%) and may feel unplayable: ${thinArchetypes.map(a => a.archetype).join(', ')}.`);
  }

  return {
    totalCards: total,
    typeBreakdown,
    colorDistribution,
    manaCurve: { buckets, averageCmc: Math.round(averageCmc * 100) / 100 },
    rarityDistribution,
    archetypeSupport,
    findings,
  };
};
