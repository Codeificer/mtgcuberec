/**
 * Shared types and helpers for deck-building strategies.
 *
 * Import from here in each strategy file — never from index.ts — to avoid
 * circular dependencies.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DraftPoolCard = {
  id: string;           // DraftPackCard.id
  scryfallId: string;
  name: string;
  manaCost: string | null;
  cmc: number;
  colors: string[];
  colorIdentity: string[];
  type: string;
  oracleText: string | null;
  rarity: string;       // 'common' | 'uncommon' | 'rare' | 'mythic'
};

export type BuiltDeck = {
  /** Cards selected for the mainboard (no lands — lands added separately). */
  mainboard: DraftPoolCard[];
  /** Leftover cards placed in the sideboard. */
  sideboard: DraftPoolCard[];
  /**
   * Suggested basic land counts keyed by land name.
   * Only populated when the strategy targets a specific deck size.
   */
  lands: Record<string, number>;
  /** 0–100 quality score for this deck build. */
  score: number;
  /** Human-readable breakdown of how the score was computed. */
  scoreBreakdown: string;
};

/** A deck-building strategy function. */
export type DeckStrategy = (pool: DraftPoolCard[], deckSize?: number) => BuiltDeck;

// ---------------------------------------------------------------------------
// Card predicates
// ---------------------------------------------------------------------------

export function isCreature(card: DraftPoolCard): boolean {
  return card.type.toLowerCase().includes('creature');
}

export function isLand(card: DraftPoolCard): boolean {
  return card.type.toLowerCase().includes('land');
}

// ---------------------------------------------------------------------------
// Rarity ranking
// ---------------------------------------------------------------------------

/** Rarity rank: common=0, uncommon=1, rare=2, mythic=3 */
export function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 3;
    case 'rare':     return 2;
    case 'uncommon': return 1;
    default:         return 0;
  }
}

// ---------------------------------------------------------------------------
// Mana pip counting
// ---------------------------------------------------------------------------

const COLOUR_SYMBOLS = new Set(['W', 'U', 'B', 'R', 'G']);
const LAND_FOR_COLOUR: Record<string, string> = {
  W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest',
};

/** Parse coloured pip counts from a Scryfall mana cost string like "{2}{W}{W}{U}". */
function countPips(manaCost: string | null): Map<string, number> {
  const tally = new Map<string, number>();
  if (!manaCost) return tally;
  for (const token of manaCost.match(/\{[^}]+\}/g) ?? []) {
    const parts = token.slice(1, -1).split('/');
    const coloured = parts.filter(p => COLOUR_SYMBOLS.has(p));
    if (!coloured.length) continue;
    const share = 1 / coloured.length;
    for (const c of coloured) tally.set(c, (tally.get(c) ?? 0) + share);
  }
  return tally;
}

// ---------------------------------------------------------------------------
// Land suggestion
// ---------------------------------------------------------------------------

/**
 * Build a pip-proportional basic-land distribution using the largest-remainder
 * method so counts always sum exactly to `slots`.
 */
export function suggestLands(mainboard: DraftPoolCard[], slots: number): Record<string, number> {
  const base = { Plains: 0, Island: 0, Swamp: 0, Mountain: 0, Forest: 0 };
  if (slots <= 0) return base;

  const totals = new Map<string, number>();
  for (const card of mainboard) {
    for (const [c, v] of countPips(card.manaCost)) {
      totals.set(c, (totals.get(c) ?? 0) + v);
    }
  }

  const active = [...totals.entries()].filter(([, v]) => v > 0);
  if (!active.length) return base;

  const pipTotal = active.reduce((s, [, v]) => s + v, 0);
  const raw = active.map(([colour, pips]) => ({
    colour,
    landName: LAND_FOR_COLOUR[colour]!,
    exact: (pips / pipTotal) * slots,
  }));

  let distributed = 0;
  const floored = raw.map(r => {
    const f = Math.floor(r.exact);
    distributed += f;
    return { ...r, floored: f, remainder: r.exact - f };
  });

  const leftover = slots - distributed;
  floored.sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < leftover; i++) floored[i]!.floored += 1;

  const result = { ...base };
  for (const { landName, floored: qty } of floored) (result as any)[landName] = qty;
  return result;
}

// ---------------------------------------------------------------------------
// Deck scoring
// ---------------------------------------------------------------------------

/**
 * Compute a quality score (0–100) for a mainboard.
 *
 * Four factors (max points shown):
 *   30 — Colour consistency  (fewer colours = more consistent)
 *   20 — Creature ratio      (target ~35% creatures)
 *   25 — Mana curve shape    (smooth peak at 2–3 CMC)
 *   25 — Card quality        (average rarity)
 */
export function scoreDeck(mainboard: DraftPoolCard[]): { score: number; breakdown: string } {
  if (!mainboard.length) return { score: 0, breakdown: 'Empty mainboard.' };

  const nonLand = mainboard.filter(c => !isLand(c));
  if (!nonLand.length) return { score: 0, breakdown: 'No non-land cards.' };

  // 1. Colour consistency (0–30)
  const colourSet = new Set(nonLand.flatMap(c => c.colors));
  const colourCount = colourSet.size || 1;
  const colourScore = colourCount <= 1 ? 30 : colourCount === 2 ? 24 : colourCount === 3 ? 15 : 8;

  // 2. Creature ratio (0–20) — target 35%
  const creatureCount = nonLand.filter(isCreature).length;
  const creatureRatio = creatureCount / nonLand.length;
  const creatureScore = Math.round(20 * Math.max(0, 1 - Math.abs(creatureRatio - 0.35) / 0.35));

  // 3. Mana curve (0–25) — ideal shape [20%, 25%, 25%, 20%, 10%] across 5 CMC buckets
  const curveCounts = [0, 0, 0, 0, 0];
  for (const c of nonLand) {
    const b = c.cmc <= 1 ? 0 : c.cmc <= 2 ? 1 : c.cmc <= 3 ? 2 : c.cmc <= 4 ? 3 : 4;
    curveCounts[b]!++;
  }
  const idealFracs = [0.20, 0.25, 0.25, 0.20, 0.10];
  let curveError = 0;
  for (let i = 0; i < 5; i++) {
    curveError += Math.abs((curveCounts[i]! / nonLand.length) - idealFracs[i]!);
  }
  const curveScore = Math.round(25 * Math.max(0, 1 - curveError / 0.5));

  // 4. Rarity weight (0–25)
  const avgRarity = nonLand.reduce((s, c) => s + rarityRank(c.rarity), 0) / nonLand.length;
  const rarityScore = Math.round(25 * Math.min(1, avgRarity / 2));

  const total = colourScore + creatureScore + curveScore + rarityScore;
  const breakdown = [
    `Colour consistency: ${colourScore}/30 (${colourCount} colour${colourCount !== 1 ? 's' : ''})`,
    `Creature ratio: ${creatureScore}/20 (${creatureCount} creatures, ${Math.round(creatureRatio * 100)}%)`,
    `Mana curve: ${curveScore}/25`,
    `Card quality: ${rarityScore}/25`,
  ].join(' · ');

  return { score: Math.min(100, total), breakdown };
}
