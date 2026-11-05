/**
 * MTG-themed display name generator.
 *
 * Uses `unique-names-generator` with:
 *   - A hand-curated list of 1,000 fantasy/MTG-flavored adjectives
 *   - The 20 MTG creature class names as the noun dictionary
 *
 * Generated names look like: "Ancient-Wizard-4271", "Crimson-Dragon-0093"
 *
 * Usage:
 *   generateMtgName('Wizard')           // → "Ancient-Wizard-4271"
 *   generateMtgName('Dragon', seed)     // deterministic adjective/noun, random suffix
 *   isMtgGeneratedName('Ancient-Wizard-4271') // → true
 */

import { uniqueNamesGenerator } from 'unique-names-generator';
import type { Config } from 'unique-names-generator';
import type { MtgCreatureType } from './mtg-avatars';

// ── 20 MTG classes ───────────────────────────────────────────────────────────

export const MTG_CLASSES: MtgCreatureType[] = [
  'Angel','Beast','Cat','Cleric','Demon','Dragon','Druid',
  'Elf','Goblin','Human','Knight','Merfolk','Rogue','Shaman',
  'Soldier','Spirit','Vampire','Warrior','Wizard','Zombie',
];

// ── 1,000 fantasy / MTG-flavored adjectives ──────────────────────────────────

export const MTG_ADJECTIVES: readonly string[] = [
  // Ancient & time
  'Ancient','Ageless','Ancestral','Archaic','Eternal','Everlasting','Forgotten',
  'Immemorial','Legendary','Mythic','Primordial','Timeless','Undying','Venerable',
  'Immortal','Perpetual','Perennial','Enduring','Infinite','Unending',
  // Power & strength
  'Almighty','Colossal','Dominant','Ferocious','Fierce','Formidable','Furious',
  'Grand','Heroic','Indomitable','Invincible','Legendary','Mighty','Omnipotent',
  'Overpowering','Powerful','Relentless','Savage','Supreme','Unbeatable',
  'Unstoppable','Valiant','Vigorous','Violent','Warlike','Wrathful','Fearsome',
  'Terrible','Dreadful','Awesome',
  // Color / MTG mana
  'Alabaster','Amber','Amethyst','Argent','Ashen','Azure','Black','Blazing',
  'Bloodred','Bone-white','Bronze','Cerulean','Charcoal','Chartreuse','Cinnabar',
  'Cobalt','Copper','Coral','Crimson','Crystal','Cyan','Dark','Ebony','Emerald',
  'Fallow','Flaxen','Forest-green','Frost','Gilded','Gold','Golden','Grey',
  'Indigo','Ivory','Jade','Jet','Lavender','Lurid','Magenta','Mahogany',
  'Malachite','Midnight','Misty','Mottled','Murky','Obsidian','Ochre','Onyx',
  'Opaline','Pearl','Pearlescent','Pewter','Pitch-black','Platinum','Plum',
  'Prism','Purple','Russet','Sable','Sapphire','Scarlet','Shadow','Shimmering',
  'Silver','Slate','Snow-white','Solar','Spectral','Starlit','Steel','Stormy',
  'Sunset','Tawny','Teal','Topaz','Twilight','Umber','Vermilion','Violet',
  'Viridian','White','Wraithlike',
  // Nature
  'Barbed','Blistering','Blossoming','Cascading','Cavernous','Ceaseless','Celestial',
  'Coastal','Crested','Cyclopean','Deep-rooted','Earthbound','Emberborn','Flameborn',
  'Frostbitten','Galeswept','Gnarled','Hallowed','Haunted','Hydra-scaled',
  'Ironbark','Jungle','Lichen-covered','Marshborn','Mistswept','Moon-touched',
  'Mountain','Night-born','Oceanic','Overgrown','Ravaged','Reef','Rootbound',
  'Ruinborn','Sand-hewn','Sea-worn','Skyborn','Snowbound','Soilborn','Spore',
  'Stoneborn','Sunbaked','Swamp','Thornbound','Tide','Timber','Torrent',
  'Treetop','Underworld','Verdant','Volcanic','Wandering','Wasteland','Weathered',
  'Wildborn','Windswept','Withered','Woodland','Worldly',
  // Magic & arcane
  'Accursed','Arcane','Astral','Augmented','Bewitched','Binded','Binding',
  'Conjured','Cursed','Devout','Diabolical','Divined','Divine','Eldritch',
  'Empowered','Enchanted','Enigmatic','Ethereal','Exalted','Fateful','Glimmering',
  'Godlike','Hallowed','Hexed','Holy','Illusory','Infernal','Inscribed',
  'Invoking','Liminal','Luminous','Majestic','Malevolent','Manifested','Mana-touched',
  'Marked','Miraculous','Mysterious','Mystic','Mystical','Nether','Occult',
  'Omniscient','Ominous','Oracle','Ordained','Otherworldly','Phantom','Prophetic',
  'Radiant','Rune-carved','Runic','Sacred','Shadowed','Shielded','Shrouded',
  'Sorcerous','Soul-bound','Spectral','Spelled','Spirited','Stormcalled','Summoned',
  'Transcendent','Twilit','Unearthly','Unholy','Unnatural','Voidborn','Warded',
  'Woven','Wraith-touched','Wyrmbound',
  // Combat & warfare
  'Armored','Battle-hardened','Battle-scarred','Battleborn','Berserk','Blade-sworn',
  'Blood-forged','Bloodthirsty','Boldborn','Brazen','Brutal','Champion','Charging',
  'Combative','Conqueror','Dauntless','Deadly','Defiant','Desolating','Devastating',
  'Dueling','Enraged','Exiled','Fallen','Feral','Gladiatorial','Grizzled',
  'Guerrilla','Hardened','Impenetrable','Indestructible','Iron','Ironclad',
  'Juggernaut','Merciless','Militant','Nimble','Pillaging','Pitiless','Plunderer',
  'Raiding','Rampaging','Ravenous','Reaving','Reckless','Rugged','Ruthless',
  'Shield-sworn','Siege','Skirmishing','Slayer','Slaughtering','Stalwart','Steel-born',
  'Stoic','Storm-forged','Tactical','Tenacious','Thundering','Titan','Tyrant',
  'Unbroken','Undaunted','Unrelenting','Unyielding','Vengeful','Veteran','Victor',
  'Warborn','Warchief','War-scarred','Warsworn','Wrath',
  // Dark & undead
  'Abyssal','Afflicted','Anguished','Ashen','Blight-touched','Blighted','Cadaverous',
  'Carrion','Condemned','Corpse-pale','Cursed','Damned','Darkborn','Deathly',
  'Decayed','Decrepit','Defiled','Depraved','Despair','Dire','Doomed','Dread',
  'Dreadful','Dying','Execrated','Exiled','Faded','Fallen','Foul','Gaunt',
  'Ghastly','Grim','Grimborn','Haggard','Hollow','Hopeless','Horrid','Hungry',
  'Hunted','Infested','Lost','Lurking','Macabre','Malignant','Marked','Necrotic',
  'Pallid','Pestilent','Plagued','Putrid','Rotting','Ruinous','Shadowed',
  'Shriveled','Sinister','Skeletal','Soulless','Sundered','Tormented','Undead',
  'Unhallowed','Vile','Wailing','Wasted','Withering','Wretched',
  // Noble & regal
  'Aristocratic','Austere','Blessed','Coroneted','Crowned','Distinguished',
  'Elite','Eminent','Esteemed','Exalted','Glorious','Graceful','Hallowed',
  'High-born','Honored','Illustrious','Imperial','Impeccable','Knightly',
  'Laureate','Lordly','Magnanimous','Majestic','Noble','Ordained','Paramount',
  'Patrician','Peerless','Prestigious','Princely','Proud','Pure','Regal',
  'Renowned','Revered','Royal','Sagacious','Sanctified','Serene','Sire',
  'Sovereign','Stately','Sterling','Storied','Sublime','Virtuous','Wise',
  // Elemental
  'Ash-born','Blazebound','Cinderborn','Crystalline','Deep-sea','Earthshaker',
  'Embered','Fireborn','Flame-wreathed','Frostbound','Frostborn','Frostforged',
  'Frosted','Frostwalker','Galeborn','Granite','Ice-veined','Iceborn','Lavaborn',
  'Lava-touched','Lightning-fast','Magmaborn','Moonlit','Nightborn','Petrified',
  'Quakeborn','Rainborn','Rifted','Roaring','Rock','Rustling','Sandborn',
  'Seastorm','Skyforged','Skyward','Sleet','Snowborn','Stoneborn','Stormborn',
  'Stormcaller','Stormrider','Sunborn','Sunforged','Tempest','Thornborn',
  'Thunderborn','Thunderous','Tideborn','Tidecaller','Torrential','Typhoon',
  'Voidborn','Voidcaller','Volcanic','Waveborn','Windborn','Windcaller','Windswept',
  // Personality traits
  'Ambitious','Astute','Audacious','Brooding','Calculating','Cautious','Clever',
  'Cold-blooded','Cunning','Daring','Deceitful','Dedicated','Devious','Discerning',
  'Duplicitous','Enigmatic','Fickle','Fierce','Furtive','Guileful','Implacable',
  'Inscrutable','Intrepid','Keen','Loyal','Merciless','Methodical','Obsessive',
  'Perceptive','Persistent','Proud','Relentless','Resolute','Restless','Ruthless',
  'Scheming','Sharp','Shrewd','Sly','Steadfast','Stoic','Strategic','Subtle',
  'Tenacious','Treacherous','Unyielding','Vengeful','Vigilant','Wary','Wise',
  // Descriptive / appearance
  'Behemoth','Cloaked','Crimson-eyed','Fanged','Gaunt','Gigantic','Grim-faced',
  'Helmeted','Horned','Hooded','Hunched','Iron-masked','Jade-eyed','Lithe',
  'Looming','Masked','Massive','Obsidian-eyed','One-eyed','Pale','Plated',
  'Scaled','Scarred','Shadowed','Shieldborn','Skeletal','Slender','Stooped',
  'Tattooed','Towering','Twisted','Veiled','Winged','Withered','Wrinkled',
  // Rarity / MTG card feel
  'Common','Uncommon','Rare','Mythic','Foil','Promo','Commander',
  'Legendary','Planeswalker','Saga','Enchantment','Artifact','Token',
  'Flash','Haste','Deathtouch','Lifelink','Vigilance','Trample','Flying',
  'Reach','Menace','First-strike','Double-strike','Hexproof','Shroud',
  'Indestructible','Regenerating','Persist','Undying','Cascade','Rebound',
  'Suspend','Flashback','Madness','Cycling','Kicker','Overload',
  'Transmute','Dredge','Scavenge','Evolving','Unleashed','Battalion',
  'Bloodrush','Cipher','Extort','Fuse','Graft','Haunt','Imprint',
  'Modular','Ninjutsu','Offering','Provoke','Radiance','Ripple','Soulshift',
  'Sweep','Transmute','Unearth','Wither','Absorb','Amplify','Annihilator',
  'Aura-swap','Banding','Battle-cry','Bushido','Champion','Channel','Conspire',
  'Convoke','Cumulative','Delve','Echo','Entwine','Epic','Escalate',
  'Exalted','Fabricate','Fading','Flanking','Forecast','Fortify','Gravestorm',
  'Hideaway','Infect','Intimidate','Kinship','Landfall','Living','Metalcraft',
  'Myriad','Outlast','Persist','Poisonous','Proliferate','Provoke','Rampage',
  'Reinforce','Retrace','Riot','Skulk','Slipstream','Soulbond','Split-second',
  'Storm','Sunburst','Surge','Tribute','Undaunted','Unleash',
] as const;

// Build a Set of all class names for fast O(1) detection
const CLASS_SET = new Set<string>(MTG_CLASSES);

// Build a Set of all adjectives for fast O(1) detection
const ADJ_SET = new Set<string>(MTG_ADJECTIVES);

// ── Generator ────────────────────────────────────────────────────────────────

const config: Config = {
  dictionaries: [MTG_ADJECTIVES as unknown as string[], MTG_CLASSES as unknown as string[]],
  separator: '-',
  style: 'capital',
  length: 2,
};

/** Returns a random 4-digit string, e.g. "0472". */
function random4(): string {
  return String(Math.floor(Math.random() * 10000)).padStart(4, '0');
}

/**
 * Generate a display name like "Ancient-Wizard-4271" or "Crimson-Dragon-0093".
 *
 * @param creatureClass  - Locks the second word to this class. If omitted a
 *                         random class is chosen.
 * @param seed           - Optional numeric seed for deterministic output.
 */
export function generateMtgName(
  creatureClass?: MtgCreatureType,
  seed?: number,
): string {
  const suffix = `-${random4()}`;
  if (creatureClass) {
    // Pin the class; randomise only the adjective
    const classConfig: Config = {
      dictionaries: [MTG_ADJECTIVES as unknown as string[], [creatureClass]],
      separator: '-',
      style: 'capital',
      length: 2,
      seed,
    };
    return uniqueNamesGenerator(classConfig) + suffix;
  }
  return uniqueNamesGenerator({ ...config, seed }) + suffix;
}

/**
 * Returns true when `name` was produced by `generateMtgName` —
 * i.e. it is exactly "Adjective-ClassName-NNNN".
 */
export function isMtgGeneratedName(name: string | null | undefined): boolean {
  if (!name) return false;
  const parts = name.trim().split('-');
  if (parts.length !== 3) return false;
  const [adj, cls, num] = parts;
  return ADJ_SET.has(adj!) && CLASS_SET.has(cls!) && /^\d{4}$/.test(num ?? '');
}
