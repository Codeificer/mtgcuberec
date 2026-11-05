/**
 * synergy-v1 — "Cube Synergy" replacement strategy.
 *
 * Finds cards that synergise with the rest of the cube's existing cards,
 * regardless of how similar they are to the target.  Useful for plugging
 * theme gaps — e.g. the cube has many graveyard cards and you want a
 * replacement that plays into that theme.
 *
 * Scoring weights:
 *   - Keyword overlap with the cube's most-common keywords  (primary)
 *   - Subtype overlap with the cube's most-common subtypes  (secondary)
 *   - Colour-identity fit within the cube                   (tertiary)
 *   - Loose role similarity to the target                   (quaternary, light)
 */

import type { ReplacementStrategy, ReplacementCard } from './lib';
import { sharedKeywords, sharedSubtypes } from './lib';

const TRACKED_KEYWORDS = [
  'flying', 'trample', 'haste', 'vigilance', 'lifelink', 'deathtouch',
  'first strike', 'double strike', 'reach', 'hexproof', 'indestructible',
  'flash', 'protection', 'menace', 'ward', 'crew', 'equip',
  'draw a card', 'sacrifice', 'destroy', 'exile', 'counter', 'token',
  'graveyard', 'return', 'proliferate', 'scry', 'surveil', 'investigate',
  '+1/+1 counter', '-1/-1 counter', 'energy', 'treasure', 'clue', 'food',
];

function buildCubeKeywordProfile(cubeCards: ReplacementCard[]): Map<string, number> {
  const freq = new Map<string, number>();
  for (const card of cubeCards) {
    const text = (card.oracleText ?? '').toLowerCase();
    for (const kw of TRACKED_KEYWORDS) {
      if (text.includes(kw)) freq.set(kw, (freq.get(kw) ?? 0) + 1);
    }
  }
  return freq;
}

function buildCubeSubtypeProfile(cubeCards: ReplacementCard[]): Map<string, number> {
  const freq = new Map<string, number>();
  for (const card of cubeCards) {
    const right = card.type.split(' — ')[1] ?? '';
    for (const sub of right.split(' ').map(s => s.trim().toLowerCase()).filter(Boolean)) {
      freq.set(sub, (freq.get(sub) ?? 0) + 1);
    }
  }
  return freq;
}

export const synergyV1Strategy: ReplacementStrategy = (ctx, limit) => {
  const { target, cubeCards, candidates } = ctx;

  const kwProfile  = buildCubeKeywordProfile(cubeCards);
  const subProfile = buildCubeSubtypeProfile(cubeCards);
  const cubeSize   = Math.max(cubeCards.length, 1);
  const cubeColors = new Set(cubeCards.flatMap(card => card.colorIdentity));

  const colorFit = (candidate: ReplacementCard): number => {
    if (!candidate.colorIdentity.length) return 1;
    const matchingColors = candidate.colorIdentity.filter(color => cubeColors.has(color)).length;
    return matchingColors / candidate.colorIdentity.length;
  };

  const score = (c: ReplacementCard): number => {
    let s = 0;

    // 1. Keyword synergy with the cube
    const text = (c.oracleText ?? '').toLowerCase();
    for (const kw of TRACKED_KEYWORDS) {
      if (text.includes(kw)) {
        const freq = kwProfile.get(kw) ?? 0;
        s += (freq / cubeSize) * 20; // normalised frequency → 0–20 contribution
      }
    }

    // 2. Subtype synergy with the cube
    const right = c.type.split(' — ')[1] ?? '';
    for (const sub of right.split(' ').map(x => x.trim().toLowerCase()).filter(Boolean)) {
      const freq = subProfile.get(sub) ?? 0;
      s += (freq / cubeSize) * 15;
    }

    // 3. Colour-identity fit
    s += colorFit(c) * 8;

    // 4. Light keyword overlap with the target (don't lose all role similarity)
    s += sharedKeywords(target, c) * 0.5;
    s += sharedSubtypes(target, c) * 0.5;

    // 5. CMC closeness — light signal
    const cmcDiff = Math.abs(c.cmc - target.cmc);
    s -= cmcDiff * 0.5;

    return s;
  };

  return [...candidates]
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
};
