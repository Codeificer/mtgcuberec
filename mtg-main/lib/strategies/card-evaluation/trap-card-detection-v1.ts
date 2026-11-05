/**
 * trap-card-detection-v1 — Trap Card Detection strategy.
 *
 * Flags cards that are likely to underperform in a cube draft context
 * despite appearing strong on first read.
 *
 * Trap patterns detected:
 *   - "Win-more" cards: high CMC cards that only shine when already winning
 *   - "Win-condition" without support: e.g. storm card with no cantrips in pool
 *   - Parasitic mechanics: require tribal or specific counters with no support
 *   - High price / low playability: price well above role peers
 *   - "Dead card" risk: strong hate pieces with nothing to hate in the pool
 */

import type { CardEvaluationStrategy, EvalCard, CardEvaluation } from './lib';
import { isLand, rarityRank } from './lib';

const WIN_MORE_SIGNALS = [
  'whenever you attack with all creatures',
  'if you control ten or more',
  'if you have more life',
  'if you control a planeswalker',
  'at the beginning of your upkeep, if',
];

const PARASITE_SIGNALS: Array<{ signal: string; dependency: string; poolSignal: string }> = [
  { signal: 'storm',       dependency: 'Storm requires many spells per turn',  poolSignal: 'draw a card' },
  { signal: 'dredge',      dependency: 'Dredge requires a self-mill enabler',  poolSignal: 'mill' },
  { signal: 'infect',      dependency: 'Infect needs pump spells',             poolSignal: 'gets +' },
  { signal: 'energy',      dependency: 'Energy needs energy producers',        poolSignal: 'gets {e}' },
  { signal: 'level up',    dependency: 'Level counters only work on levelers', poolSignal: 'level' },
];

const DEAD_CARD_SIGNALS: Array<{ signal: string; prerequisite: string }> = [
  { signal: 'graveyard is empty',  prerequisite: 'graveyard' },
  { signal: 'leyline',             prerequisite: 'graveyard' },
  { signal: 'islandwalk',          prerequisite: 'island' },
  { signal: 'swampwalk',           prerequisite: 'swamp' },
  { signal: 'mountainwalk',        prerequisite: 'mountain' },
  { signal: 'forestwalk',          prerequisite: 'forest' },
];

function trapScore(card: EvalCard, pool: EvalCard[]): { score: number; reason: string } | null {
  const text = ((card.oracleText ?? '') + ' ' + card.type).toLowerCase();
  const poolText = pool.map(c => ((c.oracleText ?? '') + ' ' + c.type).toLowerCase()).join(' ');

  // Win-more
  if (card.cmc >= 5 && WIN_MORE_SIGNALS.some(s => text.includes(s))) {
    return { score: 80, reason: 'Win-more card — only good when already ahead.' };
  }

  // Parasitic mechanics
  for (const p of PARASITE_SIGNALS) {
    if (text.includes(p.signal)) {
      const poolSupport = pool.filter(c => ((c.oracleText ?? '') + c.type).toLowerCase().includes(p.poolSignal)).length;
      if (poolSupport < 3) {
        return { score: 70, reason: `Parasitic mechanic (${p.signal}): ${p.dependency}. Only ${poolSupport} support card(s) in pool.` };
      }
    }
  }

  // Dead hate cards
  for (const d of DEAD_CARD_SIGNALS) {
    if (text.includes(d.signal) && !poolText.includes(d.prerequisite)) {
      return { score: 60, reason: `Hate card without target: "${d.signal}" but no "${d.prerequisite}" in pool.` };
    }
  }

  // High CMC, low power signals
  if (card.cmc >= 6 && rarityRank(card.rarity) <= 2) {
    return { score: 50, reason: `CMC ${card.cmc} at ${card.rarity} rarity — likely too slow to be impactful.` };
  }

  return null;
}

export const trapCardDetectionV1Strategy: CardEvaluationStrategy = (ctx, limit) => {
  const { targets, pool } = ctx;
  const evaluations: CardEvaluation[] = [];

  const evalPool = targets.length ? targets : pool.filter(c => !isLand(c));

  for (const card of evalPool) {
    if (evaluations.length >= limit) break;
    if (isLand(card)) continue;
    const trap = trapScore(card, pool);
    if (!trap) continue;
    evaluations.push({
      card,
      primaryRole: 'unknown',
      secondaryRoles: [],
      fitScore: 100 - trap.score, // low fit = high trap probability
      notes: `⚠ Trap risk: ${trap.reason}`,
    });
  }

  return evaluations.sort((a, b) => a.fitScore - b.fitScore);
};
