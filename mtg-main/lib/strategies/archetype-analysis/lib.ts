/**
 * Shared types and helpers for archetype-analysis strategies.
 *
 * Archetype-analysis strategies receive a cube's card pool and return
 * structured reports about archetype viability, balance, gaps, and tiers.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type ArchAnalysisCard = {
  scryfallId: string;
  name: string;
  manaCost: string | null;
  cmc: number;
  colors: string[];
  colorIdentity: string[];
  type: string;
  oracleText: string | null;
  rarity: string;
  set: string;
  prices: { usd?: string | null } | null;
};

// ---------------------------------------------------------------------------
// Core archetype signal map
// ---------------------------------------------------------------------------

export const ARCHETYPE_SIGNALS: Record<string, string[]> = {
  aggro:        ['haste', 'first strike', 'double strike', 'trample', 'prowess', 'menace', 'attack'],
  control:      ['counter', 'destroy', 'exile', 'draw a card', 'wrath', 'sweeper'],
  midrange:     ['enters the battlefield', 'planeswalker', '3/3', '4/4', '5/5'],
  tempo:        ['flash', 'bounce', 'return target', 'tap', 'flying', 'evasion'],
  combo:        ['storm', 'tutor', 'untap', 'extra turn', 'copy', 'loop', 'infinite'],
  ramp:         ['add', 'mana', 'search your library for a land', 'ramp'],
  reanimator:   ['graveyard', 'flashback', 'dredge', 'unearth', 'mill', 'discard', 'return from'],
  aristocrats:  ['sacrifice', 'dies', 'whenever a creature', 'drain', 'life loss'],
  tokens:       ['token', 'populate', 'create', 'convoke', 'anthem'],
  spellslinger: ['instant', 'sorcery', 'prowess', 'magecraft', 'whenever you cast'],
  stompy:       ['trample', 'green', 'ramp', 'large', 'fight'],
  tribal:       ['elf', 'goblin', 'zombie', 'vampire', 'dragon', 'human', 'merfolk', 'knight'],
};

export const ARCHETYPES = Object.keys(ARCHETYPE_SIGNALS);

// ---------------------------------------------------------------------------
// Per-archetype report
// ---------------------------------------------------------------------------

export type ArchetypeProfile = {
  name: string;
  /** How many non-land cube cards actively support this archetype. */
  supportCount: number;
  /** Fraction of non-land cards that mention at least one signal (0–1). */
  density: number;
  /** 0–100 viability score. */
  viabilityScore: number;
  /** Primary colours associated with this archetype in the cube. */
  primaryColors: string[];
  /** Signals that are well-covered (≥ 3 cards). */
  strongSignals: string[];
  /** Signals with 0–1 supporting cards — potential gaps. */
  weakSignals: string[];
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

export type ArchetypeAnalysisStrategy = (
  cards: ArchAnalysisCard[],
  limit: number,
) => ArchetypeProfile[];

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function isLand(c: ArchAnalysisCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 4;
    case 'rare':     return 3;
    case 'uncommon': return 2;
    default:         return 1;
  }
}

/** Count how many signals from a list appear in a card's oracle text + type. */
export function signalHits(card: ArchAnalysisCard, signals: string[]): number {
  const text = ((card.oracleText ?? '') + ' ' + card.type).toLowerCase();
  return signals.filter(s => text.includes(s)).length;
}

/** Build a full profile for one archetype over a non-land card pool. */
export function buildArchetypeProfile(name: string, nonLands: ArchAnalysisCard[]): ArchetypeProfile {
  const signals = ARCHETYPE_SIGNALS[name] ?? [];
  const supporters = nonLands.filter(c => signalHits(c, signals) > 0);
  const density = nonLands.length > 0 ? supporters.length / nonLands.length : 0;

  // Per-signal coverage counts
  const sigCoverage: Record<string, number> = {};
  for (const sig of signals) {
    sigCoverage[sig] = nonLands.filter(c =>
      ((c.oracleText ?? '') + ' ' + c.type).toLowerCase().includes(sig)
    ).length;
  }
  const strongSignals = signals.filter(s => (sigCoverage[s] ?? 0) >= 3);
  const weakSignals   = signals.filter(s => (sigCoverage[s] ?? 0) <= 1);

  // Colour associations
  const colourCount: Record<string, number> = {};
  for (const c of supporters) {
    for (const col of c.colors) {
      colourCount[col] = (colourCount[col] ?? 0) + 1;
    }
  }
  const primaryColors = Object.entries(colourCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([col]) => col);

  // Viability score (0–100)
  const densityScore    = Math.min(40, density * 200);         // 40 pts max
  const coverageScore   = Math.min(40, (strongSignals.length / Math.max(signals.length, 1)) * 40);
  const qualityScore    = Math.min(20, supporters.reduce((s, c) => s + rarityRank(c.rarity), 0) / Math.max(supporters.length, 1) * 5);
  const viabilityScore  = Math.round(densityScore + coverageScore + qualityScore);

  return { name, supportCount: supporters.length, density, viabilityScore, primaryColors, strongSignals, weakSignals };
}
