/**
 * sideboard-guide-v1 — Sideboard Guide strategy.
 *
 * Identifies the top sideboard candidates from the available pool and
 * explains what matchup or situation each card addresses.
 *
 * Categories evaluated:
 *   - Graveyard hate
 *   - Artifact / enchantment removal
 *   - Life-gain (against aggro / burn)
 *   - Counter-magic (against combo)
 *   - Creature hate (sweepers, edict effects)
 *   - Colour hate (protection from, islandwalk, etc.)
 */

import type { DeckAdvisorStrategy, DeckAdvisorReport } from './lib';
import { isLand } from './lib';

type SideboardCategory = {
  name: string;
  signals: string[];
  matchup: string;
};

const CATEGORIES: SideboardCategory[] = [
  { name: 'Graveyard hate',    signals: ['exile cards from graveyard', 'exile all cards from target', 'graveyard is emptied', 'shuffle', 'leyline of the void', 'rest in peace'],             matchup: 'Reanimator, Flashback, Dredge' },
  { name: 'Artifact removal',  signals: ['destroy target artifact', 'exile target artifact', 'shatter', 'naturalize', 'disenchant', 'ancient grudge'],                                        matchup: 'Artifact-heavy decks, Equipment strategies' },
  { name: 'Enchantment removal', signals: ['destroy target enchantment', 'exile target enchantment', 'disenchant', 'naturalize', 'seal of primordium'],                                       matchup: 'Enchantress, Prison, Pillow Fort' },
  { name: 'Life gain',         signals: ['gain life', 'lifelink', 'you gain', 'extort'],                                                                                                      matchup: 'Aggro, Burn' },
  { name: 'Counter-magic',     signals: ['counter target spell', 'counter target creature', 'negate', 'dispel', 'spell pierce'],                                                              matchup: 'Combo, Storm' },
  { name: 'Sweeper',           signals: ['deal damage to each creature', 'destroy all creatures', 'exile all creatures', 'wrath', 'damnation', 'pyroclasm'],                                  matchup: 'Token strategies, wide boards' },
  { name: 'Edict effect',      signals: ['target player sacrifices', 'each opponent sacrifices', 'liliana', 'diabolic edict'],                                                                matchup: 'Voltron, Hexproof threats' },
  { name: 'Colour hate',       signals: ['protection from', 'can\'t be blocked by', 'islandwalk', 'plainswalk', 'swampwalk', 'mountainwalk', 'forestwalk'],                                  matchup: 'Specific mono-colour opponents' },
];

export const sideboardGuideV1Strategy: DeckAdvisorStrategy = (ctx, limit) => {
  const { available } = ctx;
  const nonLandAvail = available.filter(c => !isLand(c));

  const recommendations = [];
  const usedIds = new Set<string>();

  for (const cat of CATEGORIES) {
    if (recommendations.length >= limit) break;
    const match = nonLandAvail.find(c => {
      if (usedIds.has(c.scryfallId)) return false;
      const text = ((c.oracleText ?? '') + ' ' + c.name).toLowerCase();
      return cat.signals.some(sig => text.includes(sig));
    });
    if (!match) continue;
    usedIds.add(match.scryfallId);
    recommendations.push({
      cut: null,
      add: match,
      reason: `[${cat.name}] ${match.name} — answers ${cat.matchup}.`,
    });
  }

  return {
    title: 'Sideboard Guide',
    summary: `Identified ${recommendations.length} sideboard option(s) from your available cards. Bring these in for the matchups noted.`,
    recommendations,
  } satisfies DeckAdvisorReport;
};
