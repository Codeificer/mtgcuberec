/**
 * CubeRec Theme & Archetype Hub Taxonomy
 *
 * Three hub families:
 *
 *  STRATEGY  – gameplay themes detected by matching oracle-text / type keywords
 *              against the CubeCard rows that live in a cube.
 *
 *  ENV       – cube environment types mapped to the Cube.format / Cube.powerLevel
 *              enum columns.
 *
 *  META      – cross-cutting meta-types (multiplayer, commander, set, tribal)
 *              detected by cube tags, categories, or card-type heuristics.
 *
 * Intersections are expressed as { primary: HubSlug; secondary: HubSlug[] }.
 * The query layer ANDs all active filters together.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type HubFamily = 'strategy' | 'env' | 'meta';

/** Machine-readable slug used in URLs and API calls. */
export type HubSlug =
  // strategy
  | 'artifacts'
  | 'graveyard'
  | 'blink'
  | 'spells'
  | 'tokens'
  | 'lands'
  | 'sacrifice'
  | 'counters'
  | 'reanimator'
  | 'storm'
  | 'tribal'
  // env
  | 'peasant'
  | 'pauper'
  | 'powered'
  | 'unpowered'
  | 'vintage'
  | 'legacy'
  | 'modern'
  | 'set-cube'
  // meta
  | 'multiplayer'
  | 'commander';

export interface HubDef {
  slug: HubSlug;
  label: string;
  family: HubFamily;
  /** Short blurb shown in the hub index and hub header. */
  description: string;
  /** Emoji/icon shorthand used in the index grid. */
  icon: string;
  /**
   * Oracle-text / type fragments used to detect cards that belong to this theme.
   * Any card whose `oracleText` or `type` contains at least one of these strings
   * (case-insensitive) is counted as a "theme card."
   *
   * For ENV/META hubs this array is empty — matching is done on Cube columns.
   */
  cardKeywords: string[];
  /**
   * Cube.format values that match this hub.
   * Used for ENV hubs; empty for strategy/meta hubs.
   */
  cubeFormats: string[];
  /**
   * Cube.powerLevel values that match this hub.
   * Used for ENV hubs; empty for strategy/meta hubs.
   */
  cubePowerLevels: string[];
  /**
   * CubeTag names that indicate this hub (substring match).
   * Used for META hubs.
   */
  cubeTags: string[];
  /**
   * Related hub slugs shown as "See also" at the bottom of the hub page.
   */
  related: HubSlug[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Taxonomy
// ─────────────────────────────────────────────────────────────────────────────

export const HUBS: HubDef[] = [
  // ── Strategy themes ────────────────────────────────────────────────────────
  {
    slug: 'artifacts',
    label: 'Artifacts',
    family: 'strategy',
    description:
      'Cubes built around artifact synergies — affinity, metalcraft, improvise, Urza-style engines and value.',
    icon: '⚙️',
    cardKeywords: ['artifact', 'metalcraft', 'affinity', 'improvise', 'proliferate'],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['artifacts', 'affinity', 'metalcraft'],
    related: ['sacrifice', 'counters', 'storm'],
  },
  {
    slug: 'graveyard',
    label: 'Graveyard',
    family: 'strategy',
    description:
      'Dredge, flashback, delirium, and self-mill strategies that treat the graveyard as a second hand.',
    icon: '💀',
    cardKeywords: ['graveyard', 'flashback', 'dredge', 'delirium', 'threshold', 'unearth', 'embalm', 'undergrowth', 'escape'],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['graveyard', 'dredge', 'flashback'],
    related: ['reanimator', 'sacrifice', 'tokens'],
  },
  {
    slug: 'blink',
    label: 'Blink',
    family: 'strategy',
    description:
      'Flicker / blink strategies that abuse enters-the-battlefield triggers on creatures and permanents.',
    icon: '✨',
    cardKeywords: ['leaves the battlefield', 'enters the battlefield', 'flicker', 'blink', 'exile and return', 'phased'],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['blink', 'flicker', 'etb'],
    related: ['tokens', 'counters'],
  },
  {
    slug: 'spells',
    label: 'Spells',
    family: 'strategy',
    description:
      'Prowess, magecraft, storm-lite and "cast a spell" payoffs where the act of casting is the engine.',
    icon: '🌀',
    cardKeywords: ['prowess', 'magecraft', 'instant or sorcery', 'whenever you cast', 'noncreature spell'],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['spells', 'prowess', 'magecraft'],
    related: ['storm', 'graveyard'],
  },
  {
    slug: 'tokens',
    label: 'Tokens',
    family: 'strategy',
    description:
      'Go-wide strategies centred on creating creature tokens and capitalising on mass board presence.',
    icon: '🐾',
    cardKeywords: ['create', 'token', 'populate', 'convoke', 'wide'],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['tokens', 'go-wide', 'convoke'],
    related: ['sacrifice', 'blink', 'tribal'],
  },
  {
    slug: 'lands',
    label: 'Lands',
    family: 'strategy',
    description:
      'Land-based engines — landfall, land ramp, cycling lands, and non-basic heavy strategies.',
    icon: '🌲',
    cardKeywords: ['landfall', 'land from your', 'fetch land', 'basic land', 'cycling', 'land enters'],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['lands', 'landfall', 'ramp'],
    related: ['reanimator', 'artifacts'],
  },
  {
    slug: 'sacrifice',
    label: 'Sacrifice',
    family: 'strategy',
    description:
      'Aristocrats, Altars, and food loops — sacrifice outlets, death triggers, and sacrifice payoffs.',
    icon: '🗡️',
    cardKeywords: ['sacrifice', 'when * dies', 'whenever a creature dies', 'aristocrat', 'morbid'],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['sacrifice', 'aristocrats', 'morbid'],
    related: ['tokens', 'graveyard', 'artifacts'],
  },
  {
    slug: 'counters',
    label: '+1/+1 Counters',
    family: 'strategy',
    description:
      'Evolve, modular, undying, proliferate — strategies that put +1/+1 counters on creatures and spread them.',
    icon: '⬆️',
    cardKeywords: ['+1/+1 counter', 'proliferate', 'evolve', 'modular', 'undying', 'persist'],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['counters', '+1/+1', 'proliferate'],
    related: ['blink', 'artifacts', 'tokens'],
  },
  {
    slug: 'reanimator',
    label: 'Reanimator',
    family: 'strategy',
    description:
      'Cheat large threats into play from the graveyard with Reanimate, Exhume, and similar effects.',
    icon: '🪦',
    cardKeywords: ['return target creature card from your graveyard', 'reanimate', 'exhume', 'animate dead', 'unburial'],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['reanimator', 'reanimate'],
    related: ['graveyard', 'lands'],
  },
  {
    slug: 'storm',
    label: 'Storm',
    family: 'strategy',
    description:
      'Fast mana, cantrips, and high spell counts that fuel storm payoffs and related "copies" mechanics.',
    icon: '⚡',
    cardKeywords: ['storm', 'copy target spell', 'empty the warrens', 'grapeshot'],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['storm', 'combo'],
    related: ['spells', 'artifacts'],
  },
  {
    slug: 'tribal',
    label: 'Tribal / Typal',
    family: 'strategy',
    description:
      'Lord effects, typal synergies, and creature-type matters strategies across any tribe.',
    icon: '🐉',
    cardKeywords: ['changeling', 'lord', 'elf you control', 'goblin you control', 'vampire', 'zombie', 'dragon', 'wizard', 'merfolk', 'horror', 'knight', 'sliver'],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['tribal', 'typal'],
    related: ['tokens', 'sacrifice'],
  },

  // ── Environment types ──────────────────────────────────────────────────────
  {
    slug: 'peasant',
    label: 'Peasant',
    family: 'env',
    description:
      'One-rare, four-uncommon, the rest common — the budget format that keeps power balanced and surprises frequent.',
    icon: '🌾',
    cardKeywords: [],
    cubeFormats: ['PEASANT'],
    cubePowerLevels: [],
    cubeTags: ['peasant'],
    related: ['pauper', 'graveyard', 'tokens'],
  },
  {
    slug: 'pauper',
    label: 'Pauper',
    family: 'env',
    description:
      'Commons only — raw card efficiency, cantrip chains, and deep synergy on a tight budget.',
    icon: '🧷',
    cardKeywords: [],
    cubeFormats: ['PAUPER'],
    cubePowerLevels: [],
    cubeTags: ['pauper'],
    related: ['peasant', 'spells'],
  },
  {
    slug: 'powered',
    label: 'Powered',
    family: 'env',
    description:
      'Black Lotus, the Moxen, and the Power Nine — the apex of raw card power in a 360-card shell.',
    icon: '💎',
    cardKeywords: [],
    cubeFormats: [],
    cubePowerLevels: ['POWERED'],
    cubeTags: ['powered', 'power nine'],
    related: ['storm', 'graveyard', 'artifacts'],
  },
  {
    slug: 'unpowered',
    label: 'Unpowered',
    family: 'env',
    description:
      'The most common base configuration — the Power Nine are absent and fair strategies have room to breathe.',
    icon: '🔧',
    cardKeywords: [],
    cubeFormats: [],
    cubePowerLevels: ['UNPOWERED'],
    cubeTags: ['unpowered'],
    related: ['graveyard', 'sacrifice', 'counters'],
  },
  {
    slug: 'vintage',
    label: 'Vintage',
    family: 'env',
    description:
      'All sets legal, any power level — the widest card pool a cube can draw from.',
    icon: '📜',
    cardKeywords: [],
    cubeFormats: ['VINTAGE'],
    cubePowerLevels: [],
    cubeTags: ['vintage'],
    related: ['powered', 'legacy'],
  },
  {
    slug: 'legacy',
    label: 'Legacy',
    family: 'env',
    description:
      'Pre-Modern-era power level without the Power Nine — dual lands, Force of Will, and fast threats.',
    icon: '⚔️',
    cardKeywords: [],
    cubeFormats: ['LEGACY'],
    cubePowerLevels: [],
    cubeTags: ['legacy'],
    related: ['vintage', 'modern', 'unpowered'],
  },
  {
    slug: 'modern',
    label: 'Modern',
    family: 'env',
    description:
      'Eighth Edition and forward — shock lands, fetchlands, and the depth of the Modern card pool.',
    icon: '🗺️',
    cardKeywords: [],
    cubeFormats: ['MODERN'],
    cubePowerLevels: [],
    cubeTags: ['modern'],
    related: ['legacy', 'artifacts', 'spells'],
  },
  {
    slug: 'set-cube',
    label: 'Set Cube',
    family: 'env',
    description:
      'Cubes built entirely (or primarily) from cards in a single MTG set or block.',
    icon: '📦',
    cardKeywords: [],
    cubeFormats: ['CUSTOM'],
    cubePowerLevels: [],
    cubeTags: ['set cube', 'set-cube', 'single set'],
    related: ['tribal', 'tokens'],
  },

  // ── Meta types ─────────────────────────────────────────────────────────────
  {
    slug: 'multiplayer',
    label: 'Multiplayer',
    family: 'meta',
    description:
      'Cubes designed for three-plus-player free-for-all, team drafts, or other multi-player formats.',
    icon: '🤝',
    cardKeywords: [],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['multiplayer', 'multi', 'free for all'],
    related: ['commander', 'tokens'],
  },
  {
    slug: 'commander',
    label: 'Commander',
    family: 'meta',
    description:
      'Commander / EDH cube formats — 100-card decks, legendary commanders, and political gameplay.',
    icon: '👑',
    cardKeywords: [],
    cubeFormats: [],
    cubePowerLevels: [],
    cubeTags: ['commander', 'edh', 'cmdr'],
    related: ['multiplayer', 'tribal', 'sacrifice'],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Lookup helpers
// ─────────────────────────────────────────────────────────────────────────────

export const HUB_BY_SLUG: Record<string, HubDef> = Object.fromEntries(
  HUBS.map((h) => [h.slug, h])
);

export function getHub(slug: string): HubDef | undefined {
  return HUB_BY_SLUG[slug];
}

export function hubsByFamily(family: HubFamily): HubDef[] {
  return HUBS.filter((h) => h.family === family);
}

/**
 * Build the Prisma `where` fragments needed to match a hub.
 *
 * Returns:
 *   cubeWhere   – conditions on the Cube table
 *   cardKeywords – raw fragments for CubeCard.oracleText / type matching
 */
export interface HubCubeFilter {
  /** Prisma AND conditions for the Cube model (format/powerLevel/tags). */
  formatIn: string[];
  powerLevelIn: string[];
  tagContains: string[];
}

export function hubCubeFilter(hub: HubDef): HubCubeFilter {
  return {
    formatIn: hub.cubeFormats,
    powerLevelIn: hub.cubePowerLevels,
    tagContains: hub.cubeTags,
  };
}

/**
 * Merge two hub filters for intersection queries.
 * All non-empty arrays are unioned (not intersected) — a cube qualifies if it
 * satisfies BOTH hubs independently.  The SQL layer ANDs the two separate
 * WHERE blocks.
 */
export function mergeHubFilters(a: HubCubeFilter, b: HubCubeFilter): HubCubeFilter {
  return {
    formatIn: [...new Set([...a.formatIn, ...b.formatIn])],
    powerLevelIn: [...new Set([...a.powerLevelIn, ...b.powerLevelIn])],
    tagContains: [...new Set([...a.tagContains, ...b.tagContains])],
  };
}

/** Canonical URL path for a hub page. */
export function hubPath(slug: HubSlug, secondarySlug?: HubSlug): string {
  if (secondarySlug) return `/themes/${slug}?with=${secondarySlug}`;
  return `/themes/${slug}`;
}

/** All valid intersection pairs (primary ≠ secondary). */
export function validIntersections(): Array<[HubSlug, HubSlug]> {
  const slugs = HUBS.map((h) => h.slug);
  const pairs: Array<[HubSlug, HubSlug]> = [];
  for (const a of slugs) {
    for (const b of slugs) {
      if (a !== b) pairs.push([a, b]);
    }
  }
  return pairs;
}
