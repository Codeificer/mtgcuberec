/**
 * MTG creature-type avatar definitions.
 *
 * Avatars are now rendered by our own SVG generator (lib/avatar-svg.ts)
 * served from /api/avatars/[class].  The `style` field is kept for
 * backwards-compat but is ignored by the picker — the route is used directly.
 *
 * Usage:
 *   import { getMtgCreatureAvatar, MTG_CREATURE_AVATARS } from '@/lib/mtg-avatars';
 *   const url = getMtgCreatureAvatar('Wizard');
 *   const url = getMtgCreatureAvatar('Dragon', { seed: 'my-seed', bg: 'ffd6cc' });
 */

export type MtgCreatureType =
  | 'Wizard'
  | 'Warrior'
  | 'Human'
  | 'Elf'
  | 'Zombie'
  | 'Goblin'
  | 'Soldier'
  | 'Cleric'
  | 'Rogue'
  | 'Knight'
  | 'Vampire'
  | 'Angel'
  | 'Dragon'
  | 'Beast'
  | 'Shaman'
  | 'Druid'
  | 'Merfolk'
  | 'Demon'
  | 'Spirit'
  | 'Cat';

export interface AvatarConfig {
  /**
   * Kept for display / reference only.
   * The avatar is rendered by /api/avatars/[class], not by DiceBear.
   */
  style: string;
  /** Default seed used when no seed is provided */
  seed: string;
  /** Hex background color (no #) — thematic MTG colour for this class */
  backgroundColor: string;
  /** Short description of the thematic rationale */
  description: string;
}

/**
 * Complete avatar configuration for all 20 MTG creature types.
 */
export const MTG_CREATURE_AVATARS: Record<MtgCreatureType, AvatarConfig> = {
  // ── Blue / spell-casters ──────────────────────────────────────────────────
  Wizard: {
    style: 'custom',
    seed: 'Jace-Beleren',
    backgroundColor: 'b6d0f7',
    description: 'Robed scholar — blue mage archetype',
  },
  Merfolk: {
    style: 'custom',
    seed: 'Sygg-River-Guide',
    backgroundColor: 'a8d8ea',
    description: 'Ethereal aquatic figure — blue/green island-dweller',
  },

  // ── White / order ─────────────────────────────────────────────────────────
  Human: {
    style: 'custom',
    seed: 'Thalia-Guardian',
    backgroundColor: 'f5f0e8',
    description: 'Versatile everyman — white plains archetype',
  },
  Soldier: {
    style: 'custom',
    seed: 'Brimaz-King',
    backgroundColor: 'e8e4d8',
    description: 'Bold armored figure — white weenie archetype',
  },
  Cleric: {
    style: 'custom',
    seed: 'Heliod-Sun-Crowned',
    backgroundColor: 'fef9ec',
    description: 'Devout healer — white/black devotion archetype',
  },
  Knight: {
    style: 'custom',
    seed: 'Benalia-Knight',
    backgroundColor: 'd6cfc0',
    description: 'Mounted champion — white/black aggro archetype',
  },
  Angel: {
    style: 'custom',
    seed: 'Avacyn-Angel-Hope',
    backgroundColor: 'fdf4c8',
    description: 'Radiant divine being — white finisher archetype',
  },

  // ── Black / dark ──────────────────────────────────────────────────────────
  Zombie: {
    style: 'custom',
    seed: 'Gravecrawler-Undead',
    backgroundColor: '374151',
    description: 'Undead shambler — black graveyard archetype',
  },
  Vampire: {
    style: 'custom',
    seed: 'Edgar-Markov-Blood',
    backgroundColor: '2d1b33',
    description: 'Dark aristocrat — black/red aggro archetype',
  },
  Demon: {
    style: 'custom',
    seed: 'Griselbrand-Hellfire',
    backgroundColor: '1a1226',
    description: 'Monstrous otherworldly entity — black bomb archetype',
  },

  // ── Red / chaos ───────────────────────────────────────────────────────────
  Goblin: {
    style: 'custom',
    seed: 'Krenko-Mob-Boss',
    backgroundColor: 'fee2e2',
    description: 'Chaotic little menace — red aggro archetype',
  },
  Dragon: {
    style: 'custom',
    seed: 'Shivan-Dragon-Fire',
    backgroundColor: 'ffd6cc',
    description: 'Ancient fire-breathing titan — red/multicolor finisher',
  },

  // ── Green / nature ────────────────────────────────────────────────────────
  Elf: {
    style: 'custom',
    seed: 'Llanowar-Elves-Forest',
    backgroundColor: 'c8e6c9',
    description: 'Sylvan archer — green tribal archetype',
  },
  Beast: {
    style: 'custom',
    seed: 'Ravenous-Baloth-Wild',
    backgroundColor: 'd4edda',
    description: 'Primal creature — green stompy archetype',
  },
  Druid: {
    style: 'custom',
    seed: 'Selvala-Explorer',
    backgroundColor: 'b8e0c8',
    description: 'Nature channeler — green ramp archetype',
  },
  Shaman: {
    style: 'custom',
    seed: 'Bloodbraid-Elf-Shaman',
    backgroundColor: 'dff0d8',
    description: 'Spirit-caller — red/green midrange archetype',
  },
  Cat: {
    style: 'custom',
    seed: 'Nacatl-Pride-Hunt',
    backgroundColor: 'fff3cd',
    description: 'Proud feline warrior — Naya aggro archetype',
  },

  // ── Multicolor / other ────────────────────────────────────────────────────
  Warrior: {
    style: 'custom',
    seed: 'Zurgo-Helmsmasher',
    backgroundColor: 'fdebd0',
    description: 'Fierce melee combatant — aggro/midrange archetype',
  },
  Rogue: {
    style: 'custom',
    seed: 'Zareth-San-Rogue',
    backgroundColor: 'e8daf5',
    description: 'Cunning infiltrator — blue/black tempo archetype',
  },
  Spirit: {
    style: 'custom',
    seed: 'Yuriko-Shadow-Creep',
    backgroundColor: 'e9e0f8',
    description: 'Translucent spectral entity — white/blue/black archetype',
  },
};

/**
 * Build the local avatar API URL for a given MTG creature type.
 * The route at /api/avatars/[class] renders the custom SVG server-side.
 *
 * @param creatureType    - One of the 20 supported MTG creature types
 * @param options.seed    - Seed string (default: class's thematic seed)
 * @param options.bg      - 6-char hex background color, no # (default: thematic color)
 */
export function getMtgCreatureAvatar(
  creatureType: MtgCreatureType,
  options?: { seed?: string; bg?: string },
): string {
  const config = MTG_CREATURE_AVATARS[creatureType];
  const seed = options?.seed ?? config.seed;
  const bg   = options?.bg   ?? config.backgroundColor;
  const params = new URLSearchParams({ seed, backgroundColor: bg });
  return `/api/avatars/${creatureType}?${params.toString()}`;
}

/**
 * Returns the avatar URL for any string that may contain a creature type.
 * Falls back to Human when no match is found.
 *
 * @param typeString - Raw MTG type line, e.g. "Legendary Creature — Human Wizard"
 * @param seed       - Optional seed override
 */
export function getMtgTypeLineAvatar(typeString: string, seed?: string): string {
  const supported = Object.keys(MTG_CREATURE_AVATARS) as MtgCreatureType[];
  const match = supported.find((t) => typeString.includes(t));
  const type  = match ?? 'Human';
  return getMtgCreatureAvatar(type, seed ? { seed } : undefined);
}
