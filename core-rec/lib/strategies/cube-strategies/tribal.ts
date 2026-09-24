/**
 * tribal-v1 — Multi-tribe synergy cube strategy.
 *
 * When params.tribalTypes is set (e.g. ["Elf", "Zombie", "Dragon"]) the
 * non-land slots are divided evenly across the tribes.  Each tribe's slot
 * is filled by scoring cards of that type highest, followed by spells that
 * reference the type in oracle text.
 *
 * Remaining unfilled slots (when a tribe doesn't have enough cards) are
 * distributed to the tribe with the largest pool.  Falls back to balanced
 * behaviour when no tribes are specified.
 */

import type { CubeStrategy, CandidateCard } from './lib';
import { rarityRank, isLand, isCreature } from './lib';

/** Score a card for a single tribe (case-insensitive). */
function tribeScore(c: CandidateCard, tribeLower: string): number {
  let s = rarityRank(c.rarity) * 4;
  if (isCreature(c)) s += 4;
  const typeLower   = c.type.toLowerCase();
  const oracleLower = (c.oracleText ?? '').toLowerCase();
  if (typeLower.includes(tribeLower))   s += 12;  // creature of the tribe
  else if (oracleLower.includes(tribeLower)) s += 6; // spell referencing it
  return s;
}

export const tribalV1Strategy: CubeStrategy = (candidates, params) => {
  const { targetSize, tribalTypes } = params;

  const tribes = (tribalTypes ?? [])
    .map(t => t.trim().toLowerCase())
    .filter(Boolean);

  const landSlots  = Math.round(targetSize * 0.15);
  const spellSlots = targetSize - landSlots;
  const lands      = candidates.filter(isLand);
  const nonLands   = candidates.filter(c => !isLand(c));

  // ── No tribes supplied — fall back to rarity-ordered selection ────────────
  if (tribes.length === 0) {
    const sorted = nonLands.sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity));
    return [
      ...sorted.slice(0, spellSlots),
      ...lands.slice(0, landSlots),
    ].slice(0, targetSize);
  }

  // ── Divide spell slots evenly across tribes ────────────────────────────────
  const basePerTribe = Math.floor(spellSlots / tribes.length);
  // Distribute any remainder to the first N tribes
  const extraSlots   = spellSlots - basePerTribe * tribes.length;

  const selected: CandidateCard[] = [];
  const usedIds = new Set<string>();

  // Helper: pick `count` cards from `pool` not already used
  function pick(pool: CandidateCard[], count: number): CandidateCard[] {
    const out: CandidateCard[] = [];
    for (const c of pool) {
      if (usedIds.has(c.scryfallId)) continue;
      out.push(c);
      usedIds.add(c.scryfallId);
      if (out.length >= count) break;
    }
    return out;
  }

  // For each tribe, sort its cards by tribeScore and pick its slot allocation
  const tribeQueues: CandidateCard[][] = tribes.map(tribe =>
    [...nonLands].sort((a, b) => tribeScore(b, tribe) - tribeScore(a, tribe))
  );

  for (let i = 0; i < tribes.length; i++) {
    const slots  = basePerTribe + (i < extraSlots ? 1 : 0);
    const picked = pick(tribeQueues[i]!, slots);
    selected.push(...picked);
  }

  // ── Fill any remaining spell slots if tribes didn't supply enough ──────────
  if (selected.length < spellSlots) {
    // Fallback: pick from the largest tribe's queue
    const fallback = [...nonLands].sort((a, b) => {
      const maxA = Math.max(...tribes.map(t => tribeScore(a, t)));
      const maxB = Math.max(...tribes.map(t => tribeScore(b, t)));
      return maxB - maxA;
    });
    const remaining = pick(fallback, spellSlots - selected.length);
    selected.push(...remaining);
  }

  // ── Append land slots ──────────────────────────────────────────────────────
  selected.push(...lands.slice(0, landSlots));

  return selected.slice(0, targetSize);
};
