#!/usr/bin/env node
/**
 * scripts/seed-cubes.mjs
 *
 * Seeds 20 complete, fully-constructed Cubes and CubeTemplates into the database
 * based on the 20 distinct design archetypes:
 *
 *  1. Classic Powered Cube (360 cards)
 *  2. Unpowered Legacy Cube (360 cards)
 *  3. Modern Cube (360 cards)
 *  4. Peasant Cube (360 cards)
 *  5. Pauper Cube (360 cards)
 *  6. Artifact Cube (360 cards)
 *  7. Graveyard Cube (360 cards)
 *  8. Lands Cube (360 cards)
 *  9. Spellslinger Cube (360 cards)
 * 10. Creature-Type Cube (360 cards)
 * 11. Token Cube (360 cards)
 * 12. +1/+1 Counter Cube (360 cards)
 * 13. Multicolor Cube (360 cards)
 * 14. Mono-Color Matters Cube (360 cards)
 * 15. Commander Cube (540 cards)
 * 16. Planeswalker / Superfriends Cube (360 cards)
 * 17. Sacrifice / Aristocrats Cube (360 cards)
 * 18. Combat Cube (360 cards)
 * 19. Low-Power Synergy Cube (360 cards)
 * 20. Chaos / Kitchen-Sink Cube (540 cards)
 *
 * Also registers them as:
 *  - `Cube` records (ready to draft, view, and analyze immediately)
 *  - `CubeTemplate` records (ready to clone as starting blueprints)
 *  - `CardList` packages (listType = 'package', group = 'Full Cubes')
 *
 * Usage:
 *   node scripts/seed-cubes.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';
import { seedUsers } from './seed-users.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

// Bootstrap .env
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

const db = new PrismaClient();

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

// ---------------------------------------------------------------------------
// Cube Archetype Specifications
// ---------------------------------------------------------------------------
const CUBE_SPECS = [
  {
    key: 'cube-classic-powered',
    slug: 'classic-powered-cube',
    name: 'Classic Powered Cube',
    description: 'Generate a 360-card powered Vintage Cube supporting aggro, midrange, control, reanimator, artifacts, storm, and other high-power strategies. Include Power Nine and fast mana.',
    size: 360,
    format: 'VINTAGE',
    powerLevel: 'POWERED',
    featured: true,
    categories: [
      { name: 'Power & Fast Mana', color: '#eab308' },
      { name: 'White', color: '#fef08a' },
      { name: 'Blue', color: '#60a5fa' },
      { name: 'Black', color: '#a855f7' },
      { name: 'Red', color: '#f87171' },
      { name: 'Green', color: '#4ade80' },
      { name: 'Multicolor', color: '#f59e0b' },
      { name: 'Colorless & Artifacts', color: '#94a3b8' },
      { name: 'Lands', color: '#ca8a04' },
    ],
    filter: (c) => c.legalities?.vintage === 'legal' || c.rarity === 'special',
    priorityCards: [
      // P9 & Fast Mana
      'Black Lotus', 'Mox Pearl', 'Mox Sapphire', 'Mox Jet', 'Mox Ruby', 'Mox Emerald',
      'Ancestral Recall', 'Time Walk', 'Timetwister', 'Sol Ring', 'Mana Crypt', 'Mana Vault',
      'Grim Monolith', 'Mox Diamond', 'Chrome Mox', 'Lotus Petal', 'Lion\'s Eye Diamond',
      // Reanimator & Cheat
      'Griselbrand', 'Archon of Cruelty', 'Atraxa, Grand Unifier', 'Emrakul, the Aeons Torn',
      'Reanimate', 'Animate Dead', 'Exhume', 'Entomb', 'Necromancy', 'Sneak Attack', 'Show and Tell', 'Eureka', 'Flash',
      // Storm & Combo
      'Brain Freeze', 'Tendrils of Agony', 'Dark Ritual', 'Cabal Ritual', 'Yawgmoth\'s Will', 'Underworld Breach',
      'Channel', 'Splinter Twin', 'Kiki-Jiki, Mirror Breaker', 'Deceiver Exarch', 'Pestermite', 'Thassa\'s Oracle', 'Demonic Consultation',
      // Power Planeswalkers & Staples
      'Oko, Thief of Crowns', 'Wrenn and Six', 'Jace, the Mind Sculptor', 'Liliana of the Veil', 'Teferi, Time Raveler', 'Minsc & Boo, Timeless Heroes', 'Dack Fayden', 'Ragavan, Nimble Pilferer',
      'Force of Will', 'Mana Drain', 'Demonic Tutor', 'Vampiric Tutor', 'Imperial Seal', 'Mystical Tutor', 'Enlightened Tutor', 'Worldly Tutor',
      'Tinker', 'Bolas\'s Citadel', 'Portal to Phyrexia', 'Blightsteel Colossus', 'Urza, Lord High Artificer',
    ],
  },
  {
    key: 'cube-unpowered-legacy',
    slug: 'unpowered-legacy-cube',
    name: 'Unpowered Legacy Cube',
    description: 'Generate a 360-card high-power Legacy-style Cube with no Power Nine. Support interactive aggro, tempo, midrange, control, graveyard, artifact, and combo strategies.',
    size: 360,
    format: 'LEGACY',
    powerLevel: 'UNPOWERED',
    featured: true,
    categories: [
      { name: 'White', color: '#fef08a' },
      { name: 'Blue', color: '#60a5fa' },
      { name: 'Black', color: '#a855f7' },
      { name: 'Red', color: '#f87171' },
      { name: 'Green', color: '#4ade80' },
      { name: 'Multicolor', color: '#f59e0b' },
      { name: 'Artifacts', color: '#94a3b8' },
      { name: 'Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const banned = ['Black Lotus', 'Mox Pearl', 'Mox Sapphire', 'Mox Jet', 'Mox Ruby', 'Mox Emerald', 'Ancestral Recall', 'Time Walk', 'Mana Crypt', 'Sol Ring'];
      return !banned.includes(c.name) && (c.legalities?.legacy === 'legal' || c.legalities?.vintage === 'legal');
    },
    priorityCards: [
      'Force of Will', 'Force of Negation', 'Brainstorm', 'Ponder', 'Preordain', 'Swords to Plowshares', 'Lightning Bolt', 'Fatal Push', 'Thoughtseize',
      'Uro, Titan of Nature\'s Wrath', 'Kroxa, Titan of Death\'s Hunger', 'Murktide Regent', 'Dragon\'s Rage Channeler', 'Ragavan, Nimble Pilferer',
      'Stoneforge Mystic', 'Umezawa\'s Jitte', 'Batterskull', 'Kaldra Compleat', 'Snapcaster Mage', 'Tarmogoyf', 'Knight of the Reliquary',
      'Reanimate', 'Animate Dead', 'Entomb', 'Griselbrand', 'Archon of Cruelty', 'Atraxa, Grand Unifier', 'Sneak Attack', 'Through the Breach',
      'Wrenn and Six', 'Teferi, Hero of Dominaria', 'The Wandering Emperor', 'Liliana of the Veil', 'Chandra, Torch of Defiance',
      'Wasteland', 'Strip Mine', 'Ancient Tomb', 'Karakas', 'Mishra\'s Factory', 'Rishadan Port',
    ],
  },
  {
    key: 'cube-modern',
    slug: 'modern-cube',
    name: 'Modern Cube',
    description: 'Generate a 360-card Cube using only cards legal in Modern. Build overlapping archetypes across all five colors and maintain a healthy aggro/midrange/control balance.',
    size: 360,
    format: 'MODERN',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Aggro', color: '#ef4444' },
      { name: 'Midrange', color: '#10b981' },
      { name: 'Control', color: '#3b82f6' },
      { name: 'Synergy & Combo', color: '#8b5cf6' },
      { name: 'Fixing Lands', color: '#f59e0b' },
    ],
    filter: (c) => c.legalities?.modern === 'legal',
    priorityCards: [
      'Ragavan, Nimble Pilferer', 'Dragon\'s Rage Channeler', 'Unholy Heat', 'Lightning Bolt', 'Solitude', 'Subtlety', 'Grief', 'Fury', 'Endurance',
      'Orcish Bowmasters', 'The One Ring', 'Fatal Push', 'Thoughtseize', 'Inquisition of Kozilek', 'Counterspell', 'Archmage\'s Charm', 'Cryptic Command',
      'Tarmogoyf', 'Murktide Regent', 'Primeval Titan', 'Scapeshift', 'Omnath, Locus of Creation', 'Teferi, Time Raveler', 'Wrenn and Six',
      'Urza, Lord High Artificer', 'Yawgmoth, Thran Physician', 'Hardened Scales', 'Walking Ballista', 'Living End', 'Crashing Footfalls',
      'Blood Moon', 'Chalice of the Void', 'Engineered Explosives', 'Urza\'s Saga',
    ],
  },
  {
    key: 'cube-peasant',
    slug: 'peasant-cube',
    name: 'Peasant Cube',
    description: 'Generate a 360-card Cube containing only cards that have been printed at common or uncommon. Prioritize synergy, interaction, and interesting draft decisions.',
    size: 360,
    format: 'PEASANT',
    powerLevel: 'CASUAL',
    categories: [
      { name: 'Commons', color: '#64748b' },
      { name: 'Uncommons', color: '#94a3b8' },
      { name: 'Guild Signposts', color: '#f59e0b' },
      { name: 'Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => ['common', 'uncommon'].includes(c.rarity),
    priorityCards: [
      'Lightning Bolt', 'Counterspell', 'Swords to Plowshares', 'Path to Exile', 'Fatal Push', 'Blood Artist', 'Zulaport Cutthroat',
      'Young Pyromancer', 'Third Path Iconoclast', 'Monastery Swiftspear', 'Sprite Dragon', 'Balmor, Battlemage Captain',
      'Eternal Witness', 'Kitchen Finks', 'Mother of Runes', 'Mulldrifter', 'Flametongue Kavu', 'Fact or Fiction', 'Demonic Tutor',
      'Loxodon Warhammer', 'Skullclamp', 'Bonesplitter', 'Pelakka Wurm', 'Harmonize', 'Lingering Souls', 'Grumgully, the Generous',
      'Mayhem Devil', 'Soulherder', 'Corpse Knight', 'Enigma Drake', 'Rise from the Tides',
    ],
  },
  {
    key: 'cube-pauper',
    slug: 'pauper-cube',
    name: 'Pauper Cube',
    description: 'Generate a 360-card Cube containing only cards that have been printed at common. Support ten distinct two-color archetypes with significant mechanical overlap.',
    size: 360,
    format: 'PAUPER',
    powerLevel: 'CASUAL',
    categories: [
      { name: 'WU Blink & Flyers', color: '#93c5fd' },
      { name: 'UB Control & Ninjas', color: '#3b82f6' },
      { name: 'BR Sacrifice & Madness', color: '#ef4444' },
      { name: 'RG Stompy & Ramp', color: '#84cc16' },
      { name: 'GW Tokens & +1/+1', color: '#22c55e' },
      { name: 'WB Aristocrats & Drain', color: '#a855f7' },
      { name: 'UR Spellslinger & Tempo', color: '#06b6d4' },
      { name: 'BG Graveyard Value', color: '#15803d' },
      { name: 'WR Heroic & Aggro', color: '#f97316' },
      { name: 'UG Ramp & Counters', color: '#14b8a6' },
    ],
    filter: (c) => c.rarity === 'common' || c.legalities?.pauper === 'legal',
    priorityCards: [
      'Lightning Bolt', 'Counterspell', 'Brainstorm', 'Ponder', 'Preordain', 'Delver of Secrets // Insectile Aberration',
      'Ninja of the Deep Hours', 'Mulldrifter', 'Ephemerate', 'Kor Skyfisher', 'Thraben Inspector', 'Novice Inspector',
      'Cast Down', 'Snuff Out', 'Gurmag Angler', 'Chittering Rats', 'Crypt Rats', 'Carrion Feeder', 'Mortician Beetle',
      'Monastery Swiftspear', 'Kessig Flamebreather', 'Thermo-Alchemist', 'Chain Lightning', 'Fireblast', 'Galvanic Blast',
      'Llanowar Elves', 'Elvish Mystic', 'Arbor Elf', 'Avacyn\'s Pilgrim', 'Rancor', 'Elephant Guide', 'Nest Invader',
      'Basking Rootwalla', 'Wild Mongrel', 'Faithless Looting', 'Thoughtcast', 'Myr Enforcer', 'Frogmite', 'Bonesplitter',
    ],
  },
  {
    key: 'cube-artifact',
    slug: 'artifact-cube',
    name: 'Artifact Cube',
    description: 'Generate a 360-card artifact-focused Cube where artifacts are a major component of every color. Support artifact aggro, sacrifice, tokens, affinity, Equipment, artifact control, and artifact recursion.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Artifact Aggro & Affinity', color: '#ef4444' },
      { name: 'Artifact Sacrifice & Aristocrats', color: '#a855f7' },
      { name: 'Equipment & Voltron', color: '#eab308' },
      { name: 'Artifact Ramp & Big Mana', color: '#22c55e' },
      { name: 'Artifact Control & Tutors', color: '#3b82f6' },
      { name: 'Artifact Lands & Fixing', color: '#ca8a04' },
    ],
    filter: (c) => {
      const type = (c.type || '').toLowerCase();
      const oracle = (c.oracleText || '').toLowerCase();
      return type.includes('artifact') || oracle.includes('artifact') || oracle.includes('treasure') || oracle.includes('equipment') || oracle.includes('metalcraft') || oracle.includes('affinity');
    },
    priorityCards: [
      'Urza, Lord High Artificer', 'Urza\'s Saga', 'Tinker', 'Goblin Welder', 'Goblin Engineer', 'Daretti, Scrap Savant',
      'Emry, Lurker of the Loch', 'Sai, Master Thopterist', 'Kappa Cannoneer', 'Cyberdrive Awakener', 'Thoughtcast', 'Thought Monitor',
      'Skullclamp', 'Smuggler\'s Copter', 'Shadowspear', 'Umezawa\'s Jitte', 'Sword of Fire and Ice', 'Sword of Feast and Famine', 'Batterskull', 'Kaldra Compleat',
      'Mishra\'s Bauble', 'Sensei\'s Divining Top', 'Wurmcoil Engine', 'Sundering Titan', 'Portal to Phyrexia', 'Phyrexian Metamorph',
      'Academy Ruins', 'Inventor\'s Fair', 'Seat of the Synod', 'Vault of Whispers', 'Great Furnace', 'Ancient Den', 'Tree of Tales',
      'Hardened Scales', 'Walking Ballista', 'Hangarback Walker', 'Arcbound Ravager', 'Steel Overseer', 'Stoneforge Mystic',
    ],
  },
  {
    key: 'cube-graveyard',
    slug: 'graveyard-cube',
    name: 'Graveyard Cube',
    description: 'Generate a 360-card graveyard-focused Cube. Support reanimator, self-mill, sacrifice, flashback, discard, recursive creatures, delirium, and lands-from-graveyard strategies.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Reanimator', color: '#a855f7' },
      { name: 'Self-Mill & Delirium', color: '#3b82f6' },
      { name: 'Flashback & Spells', color: '#ef4444' },
      { name: 'Sacrifice & Recursion', color: '#10b981' },
      { name: 'Graveyard Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      const type = (c.type || '').toLowerCase();
      return text.includes('graveyard') || text.includes('flashback') || text.includes('escape') || text.includes('delirium') || text.includes('dredge') || text.includes('unearth') || text.includes('surveil') || text.includes('mill') || text.includes('reanimate') || text.includes('threshold') || type.includes('incarnation');
    },
    priorityCards: [
      'Entomb', 'Buried Alive', 'Reanimate', 'Animate Dead', 'Dance of the Dead', 'Necromancy', 'Exhume', 'Persist', 'Unburial Rites',
      'Griselbrand', 'Archon of Cruelty', 'Atraxa, Grand Unifier', 'Uro, Titan of Nature\'s Wrath', 'Kroxa, Titan of Death\'s Hunger', 'Life from the Loam',
      'Underworld Breach', 'Past in Flames', 'Dreadhorde Arcanist', 'Faithless Looting', 'Careful Study', 'Frantic Search', 'Stitcher\'s Supplier',
      'Hedron Crab', 'Satyr Wayfinder', 'Grisly Salvage', 'Dragon\'s Rage Channeler', 'Tarmogoyf', 'Grim Flayer', 'Murktide Regent', 'Hogaak, Arisen Necropolis',
      'Gravecrawler', 'Bloodghast', 'Nether Traitor', 'Vengevine', 'Prized Amalgam', 'Six', 'Crucible of Worlds', 'Ramunap Excavator',
    ],
  },
  {
    key: 'cube-lands',
    slug: 'lands-cube',
    name: 'Lands Cube',
    description: 'Generate a 360-card Cube built around lands. Support landfall, land recursion, utility lands, extra land drops, graveyard lands, ramp, tokens, and lands-matter strategies.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Landfall Payoffs', color: '#22c55e' },
      { name: 'Extra Land Drops & Exploration', color: '#15803d' },
      { name: 'Land Recursion & Graveyard', color: '#a855f7' },
      { name: 'Utility & Creature Lands', color: '#eab308' },
      { name: 'Land Destruction & Taxes', color: '#ef4444' },
      { name: 'Dual & Fetch Fixing', color: '#3b82f6' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      const type = (c.type || '').toLowerCase();
      return type.includes('land') || text.includes('landfall') || text.includes('additional land') || text.includes('search your library for a land') || text.includes('land card from your graveyard') || text.includes('lands you control');
    },
    priorityCards: [
      'Lotus Cobra', 'Tireless Tracker', 'Tireless Provisioner', 'Scute Swarm', 'Omnath, Locus of Creation', 'Omnath, Locus of Rage', 'Tatyova, Benthic Druid', 'Aesi, Tyrant of Gyre Strait',
      'Azusa, Lost but Seeking', 'Dryad of the Ilysian Grove', 'Oracle of Mul Daya', 'Exploration', 'Wayward Swordtooth', 'Mina and Denn, Wildborn',
      'Ramunap Excavator', 'Crucible of Worlds', 'Conduit of Worlds', 'Life from the Loam', 'Wrenn and Six', 'Titania, Protector of Argoth', 'Six',
      'Crop Rotation', 'Scapeshift', 'Elvish Reclaimer', 'Knight of the Reliquary', 'Sylvan Safekeeper', 'Primeval Titan', 'Cultivate', 'Kodama\'s Reach',
      'Strip Mine', 'Wasteland', 'Dark Depths', 'Thespian\'s Stage', 'Field of the Dead', 'Urza\'s Saga', 'Boseiju, Who Endures', 'Gaea\'s Cradle', 'Valakut, the Molten Pinnacle', 'Ancient Tomb',
    ],
  },
  {
    key: 'cube-spellslinger',
    slug: 'spellslinger-cube',
    name: 'Spellslinger Cube',
    description: 'Generate a 360-card Cube emphasizing instants and sorceries. Support prowess, spells-matter, flashback, storm, burn, control, copying spells, and graveyard recursion.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Prowess & Magecraft', color: '#ef4444' },
      { name: 'Cantrips & Velocity', color: '#3b82f6' },
      { name: 'Spell Copy & Multipliers', color: '#f59e0b' },
      { name: 'Control & Counterspells', color: '#60a5fa' },
      { name: 'Burn & Finisher Spells', color: '#dc2626' },
    ],
    filter: (c) => {
      const type = (c.type || '').toLowerCase();
      const text = (c.oracleText || '').toLowerCase();
      return type.includes('instant') || type.includes('sorcery') || text.includes('prowess') || text.includes('magecraft') || text.includes('instant or sorcery') || text.includes('copy target instant') || text.includes('flashback') || text.includes('storm');
    },
    priorityCards: [
      'Monastery Swiftspear', 'Soul-Scar Mage', 'Sprite Dragon', 'Slickshot Show-Off', 'Stormchaser Mage', 'Balmor, Battlemage Captain', 'Young Pyromancer', 'Third Path Iconoclast', 'Monastery Mentor', 'Murktide Regent',
      'Archmage Emeritus', 'Veyran, Voice of Duality', 'Storm-Kiln Artist', 'Birgi, God of Storytelling // Harnfel, Horn of Bounty', 'Professor Onyx', 'Sedgemoor Witch',
      'Twincast', 'Expansion // Explosion', 'Dualcaster Mage', 'Fork', 'Reverberate', 'Galvanic Iteration', 'Thousand-Year Storm',
      'Snapcaster Mage', 'Dreadhorde Arcanist', 'Underworld Breach', 'Past in Flames', 'Mission Briefing', 'Brainstorm', 'Ponder', 'Preordain', 'Gitaxian Probe', 'Lightning Bolt', 'Counterspell', 'Mana Drain', 'Force of Will',
    ],
  },
  {
    key: 'cube-creature-type',
    slug: 'creature-type-cube',
    name: 'Creature-Type Cube',
    description: 'Generate a 360-card typal Cube using several overlapping creature types. Make individual cards useful in multiple decks rather than creating isolated tribal lanes.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Humans & Soldiers', color: '#fef08a' },
      { name: 'Wizards & Rogues', color: '#3b82f6' },
      { name: 'Zombies & Vampires', color: '#a855f7' },
      { name: 'Goblins & Warriors', color: '#ef4444' },
      { name: 'Elves & Druids', color: '#22c55e' },
      { name: 'Changelings & Universal Lords', color: '#eab308' },
    ],
    filter: (c) => {
      const type = (c.type || '').toLowerCase();
      const text = (c.oracleText || '').toLowerCase();
      return type.includes('creature') || text.includes('creature type') || text.includes('changeling') || text.includes('choose a creature type');
    },
    priorityCards: [
      'Cavern of Souls', 'Unclaimed Territory', 'Secluded Courtyard', 'Path of Ancestry', 'Mutavault',
      'Metallic Mimic', 'Adaptive Automaton', 'Roaming Throne', 'Realmwalker', 'Morophon, the Boundless', 'Mirror Entity', 'Taurean Mauler', 'Changeling Outcast',
      'Door of Destinies', 'Coat of Arms', 'Vanquisher\'s Banner', 'Herald\'s Horn', 'Urza\'s Incubator', 'Shared Animosity', 'Kindred Discovery', 'Pyre of Heroes',
      'Champion of the Parish', 'Thalia\'s Lieutenant', 'General Kudro of Drannith', 'Lord of Atlantis', 'Master of the Pearl Trident', 'Vodalian Hexcatcher',
      'Gravecrawler', 'Cryptbreaker', 'Lord of the Accursed', 'Goblin King', 'Goblin Chieftain', 'Rundvelt Hordemaster', 'Goblin Rabblemaster',
      'Elvish Archdruid', 'Leaf-Crowned Visionary', 'Priest of Titania', 'Heritage Druid', 'Elvish Mystic', 'Llanowar Elves',
    ],
  },
  {
    key: 'cube-token',
    slug: 'token-cube',
    name: 'Token Cube',
    description: 'Generate a 360-card Cube centered on creature tokens. Include go-wide aggro, aristocrats, populate, artifact tokens, sacrifice, anthem effects, and token-based control strategies.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Token Generators', color: '#fef08a' },
      { name: 'Anthems & Multipliers', color: '#eab308' },
      { name: 'Aristocrats & Sac Payoffs', color: '#a855f7' },
      { name: 'Artifact & Treasure Tokens', color: '#ef4444' },
      { name: 'Go-Wide Finishers', color: '#22c55e' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      return text.includes('create') && (text.includes('token') || text.includes('populate') || text.includes('creatures you control get +'));
    },
    priorityCards: [
      'Adeline, Resplendent Cathar', 'Hero of Bladehold', 'Young Pyromancer', 'Third Path Iconoclast', 'Monastery Mentor', 'Bitterblossom', 'Secure the Wastes', 'Lingering Souls', 'Dragon Fodder', 'Hordeling Outburst', 'Chatterfang, Squirrel General', 'Scute Swarm',
      'Intangible Virtue', 'Honor of the Pure', 'Force of Virtue', 'Wedding Announcement // Wedding Festivity', 'Flowering of the White Tree', 'Jeskai Ascendancy',
      'Anointed Procession', 'Mondrak, Glory Dominus', 'Doubling Season', 'Parallel Lives', 'Primal Vigor', 'Academy Manufactor',
      'Craterhoof Behemoth', 'Moonshaker Cavalry', 'Purphoros, God of the Forge', 'Impact Tremors', 'Mirkwood Bats', 'Skullclamp', 'Goblin Bombardment', 'Bastion of Remembrance',
    ],
  },
  {
    key: 'cube-counters',
    slug: 'counters-cube',
    name: '+1/+1 Counter Cube',
    description: 'Generate a 360-card Cube focused on +1/+1 counters. Include proliferate, evolve, adapt, modified creatures, counter movement, sacrifice interactions, and counter-based aggro and midrange decks.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Counter Distributors', color: '#fef08a' },
      { name: 'Doublers & Enhancers', color: '#22c55e' },
      { name: 'Proliferate Engines', color: '#3b82f6' },
      { name: 'Modified & Scale Payoffs', color: '#ef4444' },
      { name: 'Counters Interaction', color: '#a855f7' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      return text.includes('+1/+1 counter') || text.includes('proliferate') || text.includes('modified') || text.includes('evolve') || text.includes('adapt') || text.includes('modular');
    },
    priorityCards: [
      'Luminarch Aspirant', 'Mikaeus, the Lunarch', 'Hardy Outlander', 'Quirion Beastcaller', 'Kalonian Hydra', 'Managorger Hydra', 'Walking Ballista', 'Hangarback Walker', 'Enduring Scalelord',
      'Hardened Scales', 'Branching Evolution', 'Doubling Season', 'Primal Vigor', 'Kami of Whispered Hopes', 'Conclave Mentor', 'Ozolith, the Shattered Spire', 'The Ozolith',
      'Evolution Sage', 'Flux Channeler', 'Thrummingbird', 'Karn\'s Bastion', 'Contagion Clasp', 'Contagion Engine', 'Tezzeret\'s Gambit',
      'Kodama of the West Tree', 'Krenko, Tin Street Kingpin', 'Shalai, Voice of Plenty', 'Halana and Alena, Partners', 'Renata, Called to the Hunt', 'Grumgully, the Generous', 'Lae\'zel, Vlaakith\'s Champion',
    ],
  },
  {
    key: 'cube-multicolor',
    slug: 'multicolor-cube',
    name: 'Multicolor Cube',
    description: 'Generate a 360-card Cube with unusually strong multicolor support. Give each guild a clear identity while ensuring cards and mechanics overlap between neighboring archetypes. Include appropriate fixing.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Azorius (WU)', color: '#93c5fd' },
      { name: 'Dimir (UB)', color: '#3b82f6' },
      { name: 'Rakdos (BR)', color: '#ef4444' },
      { name: 'Gruul (RG)', color: '#84cc16' },
      { name: 'Selesnya (GW)', color: '#22c55e' },
      { name: 'Orzhov (WB)', color: '#a855f7' },
      { name: 'Izzet (UR)', color: '#06b6d4' },
      { name: 'Golgari (BG)', color: '#15803d' },
      { name: 'Boros (WR)', color: '#f97316' },
      { name: 'Simic (UG)', color: '#14b8a6' },
      { name: '3+ Color & Gold Fixers', color: '#f59e0b' },
    ],
    filter: (c) => (c.colors && c.colors.length >= 2) || (c.type || '').toLowerCase().includes('land') || (c.oracleText || '').toLowerCase().includes('mana of any color'),
    priorityCards: [
      'Teferi, Hero of Dominaria', 'Teferi, Time Raveler', 'Omnath, Locus of Creation', 'Atraxa, Grand Unifier', 'Niv-Mizzet Reborn', 'Nicol Bolas, the Ravager // Nicol Bolas, the Arisen',
      'Wrenn and Six', 'Oko, Thief of Crowns', 'Minsc & Boo, Timeless Heroes', 'Dack Fayden', 'Kolaghan\'s Command', 'Kroxa, Titan of Death\'s Hunger', 'Uro, Titan of Nature\'s Wrath',
      'Expressive Iteration', 'Balmor, Battlemage Captain', 'Sprite Dragon', 'Mayhem Devil', 'Bloodbraid Elf', 'Siege Rhino', 'Lightning Helix', 'Assemble the Legion',
      'Birds of Paradise', 'Noble Hierarch', 'Ignoble Hierarch', 'Bloom Tender', 'Chromatic Lantern', 'Arcane Signet', 'Fellwar Stone',
      'Flooded Strand', 'Polluted Delta', 'Bloodstained Mire', 'Wooded Foothills', 'Windswept Heath', 'Marsh Flats', 'Scalding Tarn', 'Verdant Catacombs', 'Arid Mesa', 'Misty Rainforest',
      'Hallowed Fountain', 'Watery Grave', 'Blood Crypt', 'Stomping Ground', 'Temple Garden', 'Godless Shrine', 'Steam Vents', 'Overgrown Tomb', 'Sacred Foundry', 'Breeding Pool',
    ],
  },
  {
    key: 'cube-mono-color-matters',
    slug: 'mono-color-matters-cube',
    name: 'Mono-Color Matters Cube',
    description: 'Generate a 360-card Cube that strongly rewards drafting mono-color decks. Include devotion, basic-land-counting effects, heavy colored mana costs, and incentives for staying in one color.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Mono-White (Devotion & Weenie)', color: '#fef08a' },
      { name: 'Mono-Blue (Devotion & Tempo)', color: '#3b82f6' },
      { name: 'Mono-Black (Devotion & Discard)', color: '#a855f7' },
      { name: 'Mono-Red (Devotion & Burn)', color: '#ef4444' },
      { name: 'Mono-Green (Devotion & Stompy)', color: '#22c55e' },
      { name: 'Colorless & Utility', color: '#94a3b8' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      const mana = c.manaCost || '';
      return text.includes('devotion') || text.includes('basic land') || text.includes('swamp') || text.includes('mountain') || text.includes('forest') || text.includes('island') || text.includes('plains') || /\{[WUBRG]\}\{[WUBRG]\}/.test(mana);
    },
    priorityCards: [
      'Heliod, Sun-Crowned', 'Daxos, Sun-Crowned', 'Linden, the Steadfast Queen', 'Benalish Marshal', 'White Orchid Phantom', 'Emeria, the Sky Ruin',
      'Master of Waves', 'Thassa, God of the Sea', 'Archmage\'s Charm', 'Cryptic Command', 'Vedalken Shackles', 'High Tide', 'Tempest Djinn',
      'Gray Merchant of Asphodel', 'Erebos, God of the Dead', 'Phyrexian Obliterator', 'Ayara, First of Locthwain', 'Dread Presence', 'Cabal Coffers', 'Corrupt',
      'Torbran, Thane of Red Fell', 'Purphoros, God of the Forge', 'Krenko, Mob Boss', 'Goblin Chainwhirler', 'Anax, Hardened in the Forge', 'Valakut, the Molten Pinnacle', 'Blood Moon',
      'Kalonian Twingrove', 'Primalcrux', 'Nylea, God of the Hunt', 'Steel Leaf Champion', 'Aspect of Hydra', 'Dungrove Elder', 'Nykthos, Shrine of Nyx',
    ],
  },
  {
    key: 'cube-commander',
    slug: 'commander-cube',
    name: 'Commander Cube',
    description: 'Generate a 540-card multiplayer Commander Cube designed for four-player drafts. Include legendary creatures as build-around commanders, strong fixing, political cards, ramp, interaction, and multiplayer mechanics.',
    size: 540,
    format: 'CUSTOM',
    powerLevel: 'CASUAL',
    featured: true,
    packSize: 20,
    numPacks: 3,
    categories: [
      { name: 'Legendary Commanders', color: '#eab308' },
      { name: 'Multiplayer & Politics', color: '#f59e0b' },
      { name: 'Ramp & Mana Rocks', color: '#22c55e' },
      { name: 'Sweepers & Removal', color: '#ef4444' },
      { name: 'Card Draw & Tutors', color: '#3b82f6' },
      { name: 'Fixing & Lands', color: '#ca8a04' },
    ],
    filter: (c) => c.legalities?.commander === 'legal',
    priorityCards: [
      'Sol Ring', 'Arcane Signet', 'Commander\'s Sphere', 'Fellwar Stone', 'Chromatic Lantern', 'Thought Vessel', 'Lightning Greaves', 'Swiftfoot Boots',
      'Command Tower', 'Exotic Orchard', 'Reflecting Pool', 'Path of Ancestry', 'City of Brass', 'Mana Confluence',
      'Atraxa, Praetors\' Voice', 'Korvold, Fae-Cursed King', 'Chulane, Teller of Tales', 'Yuriko, the Tiger\'s Shadow', 'Krenko, Mob Boss', 'Lathril, Blade of the Elves',
      'Kenrith, the Returned King', 'Golos, Tireless Pilgrim', 'Prosper, Tome-Bound', 'Omnath, Locus of Creation', 'Urza, Lord High Artificer', 'Miirym, Sentinel Wyrm',
      'Smothering Tithe', 'Rhystic Study', 'Mystic Remora', 'Necropotence', 'Sylvan Library', 'Dockside Extortionist', 'Ragavan, Nimble Pilferer',
      'Cyclonic Rift', 'Toxic Deluge', 'Blasphemous Act', 'Farewell', 'Supreme Verdict', 'Chaos Warp', 'Beast Within', 'Generous Gift',
      'Teferi\'s Protection', 'Heroic Intervention', 'Deflecting Swat', 'Fierce Guardianship', 'Flawless Maneuver', 'Jeska\'s Will',
    ],
  },
  {
    key: 'cube-superfriends',
    slug: 'planeswalker-superfriends-cube',
    name: 'Planeswalker / Superfriends Cube',
    description: 'Generate a 360-card Cube with planeswalkers as a central theme. Support Superfriends, proliferate, planeswalker removal, aggressive strategies that punish planeswalkers, and control decks built around them.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'White Walkers & Defense', color: '#fef08a' },
      { name: 'Blue Walkers & Tutors', color: '#3b82f6' },
      { name: 'Black Walkers & Removal', color: '#a855f7' },
      { name: 'Red Walkers & Direct Damage', color: '#ef4444' },
      { name: 'Green Walkers & Proliferate', color: '#22c55e' },
      { name: 'Multicolor Walkers & Payoffs', color: '#f59e0b' },
    ],
    filter: (c) => {
      const type = (c.type || '').toLowerCase();
      const text = (c.oracleText || '').toLowerCase();
      return type.includes('planeswalker') || text.includes('planeswalker') || text.includes('proliferate') || text.includes('loyalty counter');
    },
    priorityCards: [
      'Jace, the Mind Sculptor', 'Liliana of the Veil', 'Teferi, Hero of Dominaria', 'Teferi, Time Raveler', 'Wrenn and Six', 'Oko, Thief of Crowns',
      'Chandra, Torch of Defiance', 'Garruk Wildspeaker', 'Karn Liberated', 'Ugin, the Spirit Dragon', 'Elspeth, Sun\'s Champion', 'The Wandering Emperor',
      'Narset, Parter of Veils', 'Kaito Shizuki', 'Minsc & Boo, Timeless Heroes', 'Dack Fayden', 'Gideon, Ally of Zendikar', 'Atraxa, Praetors\' Voice',
      'Flux Channeler', 'Evolution Sage', 'Inexorable Tide', 'Contagion Engine', 'Tezzeret\'s Gambit', 'Doubling Season', 'Deepglow Skate',
      'Oath of Teferi', 'Oath of Nissa', 'The Elderspell', 'Urza\'s Ruinous Blast', 'Ghostly Prison', 'Crawlspace', 'Silent Arbiter',
    ],
  },
  {
    key: 'cube-sacrifice',
    slug: 'sacrifice-aristocrats-cube',
    name: 'Sacrifice / Aristocrats Cube',
    description: 'Generate a 360-card Cube where sacrificing permanents is the central mechanical theme. Include sacrifice outlets, death triggers, recursive creatures, Treasure/Food/Clue tokens, reanimation, and sacrifice-based control.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Sacrifice Outlets', color: '#ef4444' },
      { name: 'Fodder & Recursive Creatures', color: '#a855f7' },
      { name: 'Drain & Death Triggers', color: '#7c3aed' },
      { name: 'Artifact Tokens (Treasure/Food/Clues)', color: '#eab308' },
      { name: 'Sacrifice Control & Steal', color: '#dc2626' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      return text.includes('sacrifice') || text.includes('whenever a creature dies') || text.includes('whenever a permanent is put into a graveyard') || text.includes('exploit') || text.includes('casualty');
    },
    priorityCards: [
      'Viscera Seer', 'Carrion Feeder', 'Yawgmoth, Thran Physician', 'Goblin Bombardment', 'Phyrexian Altar', 'Ashnod\'s Altar', 'Altar of Dementia', 'Bartolomé del Presidio',
      'Gravecrawler', 'Bloodghast', 'Nether Traitor', 'Reassembling Skeleton', 'Forsaken Miner', 'Bitterblossom', 'Ophiomancer', 'Jadar, Ghoulcaller of Nephalia', 'Doomed Traveler',
      'Blood Artist', 'Zulaport Cutthroat', 'Cruel Celebrant', 'Elas il-Kor, Sadistic Pilgrim', 'Mayhem Devil', 'Mirkwood Bats', 'Marionette Apprentice', 'Bastion of Remembrance', 'The Meathook Massacre',
      'Skullclamp', 'Midnight Reaper', 'Grim Haruspex', 'Morbid Opportunist', 'Village Rites', 'Deadly Dispute', 'Corrupted Conviction', 'Plumb the Forbidden', 'Braids, Cabal Minion', 'Smokestack',
    ],
  },
  {
    key: 'cube-combat',
    slug: 'combat-cube',
    name: 'Combat Cube',
    description: 'Generate a 360-card creature-heavy Cube centered around combat decisions. Emphasize attack triggers, combat tricks, Equipment, counters, tokens, ninjutsu, double strike, and extra-combat effects while minimizing noninteractive combo.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'CASUAL',
    categories: [
      { name: 'Attack & Damage Triggers', color: '#ef4444' },
      { name: 'Extra Combat & Haste', color: '#dc2626' },
      { name: 'Equipment & Combat Tricks', color: '#eab308' },
      { name: 'Evasion & Ninjutsu', color: '#3b82f6' },
      { name: 'Combat Anthems & Finishers', color: '#22c55e' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      const type = (c.type || '').toLowerCase();
      return text.includes('attacks') || text.includes('combat damage') || text.includes('additional combat') || text.includes('double strike') || text.includes('first strike') || text.includes('haste') || text.includes('ninjutsu') || type.includes('equipment');
    },
    priorityCards: [
      'Bloodthirster', 'Aurelia, the Warleader', 'Moraug, Fury of Akoum', 'Combat Celebrant', 'Karlach, Fury of Avernus', 'Port Razer', 'Scourge of the Throne',
      'Relentless Assault', 'Aggravated Assault', 'World at War', 'Fury of the Horde', 'Savage Beating', 'Waves of Aggression', 'Seize the Day',
      'Fervor', 'Hammer of Purphoros', 'Mass Hysteria', 'Swiftfoot Boots', 'Lightning Greaves', 'Rhythm of the Wild', 'Samut, Voice of Dissent',
      'Ragavan, Nimble Pilferer', 'Laelia, the Blade Reforged', 'Professional Face-Breaker', 'Krenko, Tin Street Kingpin', 'Geist of Saint Traft', 'Hero of Bladehold', 'Adeline, Resplendent Cathar',
      'Umezawa\'s Jitte', 'Sword of Fire and Ice', 'Sword of Feast and Famine', 'Shadowspear', 'Embercleave', 'Gisela, Blade of Goldnight',
    ],
  },
  {
    key: 'cube-low-power-synergy',
    slug: 'low-power-synergy-cube',
    name: 'Low-Power Synergy Cube',
    description: 'Generate a 360-card intentionally low-power Cube where synergy matters substantially more than individual card strength. Avoid obvious bombs and efficient staples. Reward discovering unusual interactions between cards.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'BUDGET',
    categories: [
      { name: 'Enablers', color: '#60a5fa' },
      { name: 'Payoffs & Engines', color: '#34d399' },
      { name: 'Synergy Removal', color: '#f87171' },
      { name: 'Utility Fixers', color: '#ca8a04' },
    ],
    filter: (c) => {
      const bannedStaples = ['Sol Ring', 'Black Lotus', 'Force of Will', 'Lightning Bolt', 'Counterspell', 'Swords to Plowshares', 'Oko, Thief of Crowns', 'Ragavan, Nimble Pilferer'];
      return !bannedStaples.includes(c.name) && ['common', 'uncommon', 'rare'].includes(c.rarity);
    },
    priorityCards: [
      'Hardened Scales', 'Conclave Mentor', 'Inspiring Overseer', 'Spirited Companion', 'Cloudblazer', 'Coiling Oracle', 'Elvish Visionary',
      'Witch\'s Oven', 'Cauldron Familiar', 'Mayhem Devil', 'Reassembling Skeleton', 'Midnight Reaper', 'Zulaport Cutthroat',
      'Young Pyromancer', 'Guttersnipe', 'Electrostatic Field', 'Third Path Iconoclast', 'Murmuring Mystic',
      'Syr Konrad, the Grim', 'Ayara, First of Locthwain', 'Corpse Knight', 'Cruel Celebrant', 'Shanna, Sisay\'s Legacy',
      'Evolution Sage', 'Pollenbright Druid', 'Bloom Hulk', 'Thrummingbird', 'Festering Mummy', 'Nest of Scarabs',
    ],
  },
  {
    key: 'cube-chaos-kitchen-sink',
    slug: 'chaos-kitchen-sink-cube',
    name: 'Chaos / Kitchen-Sink Cube',
    description: 'Generate a 540-card Cube containing artifacts, lands, graveyard, tokens, spellslinger, blink, aristocrats, Superfriends, counters, Equipment, reanimator, ramp, burn, and typal packages. Design the packages to overlap so drafters can discover unexpected hybrid decks.',
    size: 540,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    categories: [
      { name: 'Artifacts & Equipment', color: '#94a3b8' },
      { name: 'Graveyard & Reanimator', color: '#a855f7' },
      { name: 'Spellslinger & Burn', color: '#ef4444' },
      { name: 'Lands & Ramp', color: '#22c55e' },
      { name: 'Tokens & Aristocrats', color: '#f59e0b' },
      { name: 'Superfriends & Counters', color: '#3b82f6' },
      { name: 'Fixing & Lands', color: '#ca8a04' },
    ],
    filter: () => true,
    priorityCards: [
      'Sol Ring', 'Arcane Signet', 'Skullclamp', 'Smuggler\'s Copter', 'Lightning Greaves', 'Sword of Fire and Ice', 'Sword of Feast and Famine',
      'Snapcaster Mage', 'Young Pyromancer', 'Monastery Mentor', 'Sprite Dragon', 'Brainstorm', 'Ponder', 'Preordain', 'Lightning Bolt', 'Counterspell',
      'Reanimate', 'Animate Dead', 'Entomb', 'Griselbrand', 'Archon of Cruelty', 'Atraxa, Grand Unifier', 'Uro, Titan of Nature\'s Wrath', 'Kroxa, Titan of Death\'s Hunger',
      'Viscera Seer', 'Blood Artist', 'Zulaport Cutthroat', 'Mayhem Devil', 'Bitterblossom', 'Lingering Souls',
      'Lotus Cobra', 'Tireless Tracker', 'Azusa, Lost but Seeking', 'Crucible of Worlds', 'Life from the Loam', 'Wrenn and Six', 'Primeval Titan',
      'Jace, the Mind Sculptor', 'Liliana of the Veil', 'Teferi, Hero of Dominaria', 'Oko, Thief of Crowns', 'Minsc & Boo, Timeless Heroes', 'The Wandering Emperor',
      'Hardened Scales', 'Walking Ballista', 'Hangarback Walker', 'Evolution Sage', 'Doubling Season', 'Craterhoof Behemoth',
    ],
  },

  // ════════════════════════════════════════════════════════════════════════
  // 14 ADDITIONAL ARCHETYPE & THEME CUBES (Owned by Joseph Hughes)
  // ════════════════════════════════════════════════════════════════════════

  // 21. Combo Cube
  {
    key: 'cube-combo',
    slug: 'combo-cube',
    name: 'Combo Cube',
    description: 'Generate a 360-card Cube centered around assembling named 2–4 card combos. Include tutors, interaction, redundancy, and overlapping combo pieces so players can pivot between strategies.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'POWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Creature Combos & Loops', color: '#ef4444' },
      { name: 'Spell & Storm Combos', color: '#3b82f6' },
      { name: 'Artifact & Mana Engines', color: '#94a3b8' },
      { name: 'Tutors & Cantrips', color: '#a855f7' },
      { name: 'Interaction & Fast Mana', color: '#eab308' },
      { name: 'Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      const type = (c.type || '').toLowerCase();
      return (
        text.includes('search your library') ||
        text.includes('additional mana') ||
        text.includes('untap') ||
        text.includes('infinite') ||
        text.includes('draw a card') ||
        text.includes('counter target') ||
        text.includes('persist') ||
        text.includes('undying') ||
        text.includes('storm') ||
        type.includes('instant') ||
        type.includes('sorcery') ||
        type.includes('artifact')
      );
    },
    priorityCards: [
      'Splinter Twin', 'Kiki-Jiki, Mirror Breaker', 'Deceiver Exarch', 'Pestermite', 'Restoration Angel', 'Zealous Conscripts',
      'Heliod, Sun-Crowned', 'Walking Ballista', 'Thopter Foundry', 'Sword of the Meek', 'Devoted Druid', 'Vizier of Remedies',
      'Melira, Sylvok Outcast', 'Murderous Redcap', 'Kitchen Finks', 'Viscera Seer', 'Carrion Feeder', 'Saheeli Rai', 'Felidar Guardian',
      'Painter\'s Servant', 'Grindstone', 'Rest in Peace', 'Helm of Obedience', 'Dark Depths', 'Thespian\'s Stage', 'Vampire Hexmage',
      'Show and Tell', 'Sneak Attack', 'Emrakul, the Aeons Torn', 'Griselbrand', 'Entomb', 'Reanimate', 'Animate Dead', 'Worldgorger Dragon',
      'Exquisite Blood', 'Sanguine Bond', 'Vito, Thorn of the Dusk Rose', 'Bloodchief Ascension', 'Mindcrank', 'Duskmantle Guildmage',
      'Niv-Mizzet, Parun', 'Curiosity', 'Basalt Monolith', 'Rings of Brighthearth', 'Power Artifact', 'Grim Monolith',
      'Isochron Scepter', 'Dramatic Reversal', 'Deadeye Navigator', 'Peregrine Drake', 'Palinchron', 'High Tide',
      'Food Chain', 'Misthollow Griffin', 'Eternal Scourge', 'Squee, the Immortal', 'Aluren', 'Cavern Harpy', 'Acererak the Archlich',
      'Underworld Breach', 'Lion\'s Eye Diamond', 'Brain Freeze', 'Grinding Station', 'Mox Amber', 'Yawgmoth, Thran Physician', 'Young Wolf',
      'Demonic Tutor', 'Vampiric Tutor', 'Mystical Tutor', 'Enlightened Tutor', 'Worldly Tutor', 'Gamble', 'Imperial Seal',
      'Force of Will', 'Force of Negation', 'Mana Drain', 'Pact of Negation', 'Swan Song', 'Flusterstorm',
    ],
  },

  // 22. Blink / ETB Cube
  {
    key: 'cube-blink-etb',
    slug: 'blink-etb-cube',
    name: 'Blink / ETB Cube',
    description: 'Generate a 360-card Cube centered around enters-the-battlefield abilities and blinking creatures. Support value blink, tempo, control, token generation, and combo finishes.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Blink Enablers & Flickers', color: '#60a5fa' },
      { name: 'Card Advantage ETBs', color: '#3b82f6' },
      { name: 'Removal & Bounce ETBs', color: '#f87171' },
      { name: 'Token & Mana ETBs', color: '#4ade80' },
      { name: 'ETB Finishers & Combo', color: '#f59e0b' },
      { name: 'Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      return (
        text.includes('enters the battlefield') ||
        text.includes('exile') && text.includes('return') ||
        text.includes('blink') ||
        text.includes('flicker') ||
        text.includes('ephemerate')
      );
    },
    priorityCards: [
      'Ephemerate', 'Soulherder', 'Restoration Angel', 'Flickerwisp', 'Yorion, Sky Nomad', 'Brago, King Eternal', 'Thassa, Deep-Dwelling', 'Deadeye Navigator',
      'Teleportation Circle', 'Displacer Kitten', 'Eldrazi Displacer', 'Emiel the Blessed', 'Cloudshift', 'Ghostly Flicker', 'Momentary Blink', 'Touch the Spirit Realm',
      'Charming Prince', 'Skyclave Apparition', 'Solitude', 'Palace Jailer', 'Sun Titan', 'Karmic Guide', 'Reveillark', 'Reflector Mage',
      'Coiling Oracle', 'Ice-Fang Coatl', 'Baleful Strix', 'Mulldrifter', 'Watcher for the Tomorrow', 'Spirited Companion', 'Wall of Omens', 'Wall of Blossoms',
      'Grief', 'Ravenous Chupacabra', 'Fury', 'FTK', 'Flametongue Kavu', 'Eternal Witness', 'Wood Elves', 'Avenger of Zendikar', 'Craterhoof Behemoth',
      'Peregrine Drake', 'Archaeomancer', 'Aether Channeler', 'Knight of Autumn', 'Hostage Taker', 'Agent of Treachery', 'Panharmonicon', 'Elesh Norn, Mother of Machines',
    ],
  },

  // 23. Enchantments Cube
  {
    key: 'cube-enchantments',
    slug: 'enchantments-cube',
    name: 'Enchantments Cube',
    description: 'Generate a 360-card enchantment-heavy Cube. Support Enchantress, Auras, enchantment creatures, constellation, enchantment sacrifice, recursion, and enchantment-based control.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Enchantresses & Constellation', color: '#4ade80' },
      { name: 'Auras & Bogles / Voltron', color: '#fef08a' },
      { name: 'Enchantment Removal & Prison', color: '#f87171' },
      { name: 'Sagas & Value Enchantments', color: '#3b82f6' },
      { name: 'Enchantment Recursion & Finishers', color: '#a855f7' },
      { name: 'Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const type = (c.type || '').toLowerCase();
      const text = (c.oracleText || '').toLowerCase();
      return type.includes('enchantment') || text.includes('enchantment') || text.includes('constellation') || text.includes('aura');
    },
    priorityCards: [
      'Argothian Enchantress', 'Enchantress\'s Presence', 'Sythis, Harvest\'s Hand', 'Setessan Champion', 'Eidolon of Blossoms', 'Mesa Enchantress', 'Satyr Enchanter',
      'Utopia Sprawl', 'Wild Growth', 'Fertile Ground', 'Overgrowth', 'Sanctum Weaver', 'Destiny Spinner', 'Sterling Grove',
      'All That Glitters', 'Ethereal Armor', 'Daybreak Coronet', 'Ancestral Mask', 'Rancor', 'Kenrith\'s Transformation', 'Song of the Dryads', 'Lignify',
      'Oblivion Ring', 'Banishing Light', 'Grasp of Fate', 'Leyline Binding', 'Ossification', 'Shark Typhoon', 'Rhystic Study', 'Mystic Remora',
      'Necropotence', 'Animate Dead', 'Bitterblossom', 'Phyrexian Arena', 'Dress Down', 'Treacherous Blessing', 'Doomwake Giant',
      'Smothering Tithe', 'Sigil of the Empty Throne', 'Starfield of Nyx', 'Replenish', 'Hallowed Haunting', 'Courser of Kruphix', 'Dryad of the Ilysian Grove',
      'Urza\'s Saga', 'Enchanted Evening', 'Cleansing Meditation', 'Solemnity', 'Decree of Silence', 'Karametra, God of Harvests', 'Heliod, Sun-Crowned',
    ],
  },

  // 24. Equipment / Voltron Cube
  {
    key: 'cube-equipment-voltron',
    slug: 'equipment-voltron-cube',
    name: 'Equipment / Voltron Cube',
    description: 'Generate a 360-card Cube centered around Equipment, Auras, and building individual creatures into major threats. Include Equipment-matters creatures, protection, double strike, evasion, and ways to punish Voltron strategies.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Swords & Legendary Equipment', color: '#94a3b8' },
      { name: 'Equipment Tutors & Cheats', color: '#fef08a' },
      { name: 'Double Strike & Voltron Threats', color: '#f87171' },
      { name: 'Protection & Hexproof Carriers', color: '#4ade80' },
      { name: 'Equipment Removal & Shatters', color: '#ef4444' },
      { name: 'Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const type = (c.type || '').toLowerCase();
      const text = (c.oracleText || '').toLowerCase();
      return (
        type.includes('equipment') ||
        text.includes('equipped') ||
        text.includes('equipment') ||
        text.includes('attach') ||
        text.includes('double strike') ||
        text.includes('hexproof') ||
        text.includes('ward') ||
        text.includes('artifact')
      );
    },
    priorityCards: [
      'Stoneforge Mystic', 'Steelshaper\'s Gift', 'Open the Armory', 'Fighter Class', 'Puresteel Paladin', 'Halvar, God of Battle // Sword of the Realms', 'Sram, Senior Edificer',
      'Umezawa\'s Jitte', 'Sword of Fire and Ice', 'Sword of Feast and Famine', 'Sword of Light and Shadow', 'Sword of Body and Mind', 'Sword of War and Peace', 'Sword of Sinew and Steel', 'Sword of Truth and Justice', 'Sword of Hearth and Home', 'Sword of Forge and Frontier', 'Sword of Once and Future',
      'Batterskull', 'Kaldra Compleat', 'Shadowspear', 'Skullclamp', 'Lightning Greaves', 'Swiftfoot Boots', 'Commander\'s Plate', 'Embercleave', 'Colossus Hammer', 'Loxodon Warhammer', 'Bonesplitter',
      'Danitha Capashen, Paragon', 'Ardenn, Intrepid Archaeologist', 'Godo, Bandit Warlord', 'Helm of the Host', 'Akiri, Fearless Voyager', 'Wyleth, Soul of Steel', 'Bruenor Battlehammer',
      'Mirran Crusader', 'Swiftblade Vindicator', 'Fervent Champion', 'Kor Duelist', 'Invisible Stalker', 'Geist of Saint Traft', 'Slippery Bogle', 'Gladecover Scout',
      'Leonin Shikari', 'Sigarda\'s Aid', 'Forge Anew', 'Hammer of Nazahn', 'Urza\'s Saga',
    ],
  },

  // 25. Burn Cube
  {
    key: 'cube-burn',
    slug: 'burn-cube',
    name: 'Burn Cube',
    description: 'Generate a 360-card Cube where direct damage is a major resource. Support traditional burn, prowess, damage multipliers, pingers, sacrifice-for-damage, creature-based burn, and slower control decks using burn as removal.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Direct Burn Spells', color: '#ef4444' },
      { name: 'Prowess & Hasty Attackers', color: '#f87171' },
      { name: 'Damage Multipliers & Enablers', color: '#dc2626' },
      { name: 'Pingers & Static Drain', color: '#a855f7' },
      { name: 'Burn Removal & Sweepers', color: '#f59e0b' },
      { name: 'Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      const colors = c.colors || [];
      return (
        text.includes('deals') && text.includes('damage') ||
        text.includes('prowess') ||
        text.includes('haste') ||
        colors.includes('R') ||
        text.includes('damage can\'t be prevented')
      );
    },
    priorityCards: [
      'Lightning Bolt', 'Chain Lightning', 'Lava Spike', 'Rift Bolt', 'Searing Blaze', 'Fireblast', 'Price of Progress', 'Poppin\' Off', 'Roil Eruption', 'Skullcrack', 'Atarka\'s Command', 'Boros Charm', 'Lightning Helix',
      'Monastery Swiftspear', 'Soul-Scar Mage', 'Eidolon of the Great Revel', 'Goblin Guide', 'Vexing Devil', 'Bomat Courier', 'Dragon\'s Rage Channeler', 'Ragavan, Nimble Pilferer', 'Slickshot Show-Off',
      'Young Pyromancer', 'Guttersnipe', 'Electrostatic Field', 'Thermo-Alchemist', 'Erebos\'s Titan', 'Kessig Flamebreather', 'Chandra, Torch of Defiance', 'Chandra, Dressed to Kill',
      'Torbran, Thane of Red Fell', 'Fiery Emancipation', 'City on Fire', 'Mechanized Warfare', 'Solphim, Mayhem Dominus', 'Searing Blood', 'Flame Rift', 'Sulfuric Vortex', 'Roiling Vortex',
      'Blasphemous Act', 'Anger of the Gods', 'Pyroclasm', 'Sweltering Suns', 'Chandra\'s Incinerator', 'Bonecrusher Giant',
    ],
  },

  // 26. Prison / Stax Cube
  {
    key: 'cube-prison-stax',
    slug: 'prison-stax-cube',
    name: 'Prison / Stax Cube',
    description: 'Generate a 360-card Cube centered around resource denial and symmetrical restrictions. Include taxing effects, artifact prison pieces, mana denial, sacrifice effects, and strategies designed to break parity.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'POWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Tax & Hatebears', color: '#fef08a' },
      { name: 'Artifact Prison & Locks', color: '#94a3b8' },
      { name: 'Mana Denial & Land Stax', color: '#ef4444' },
      { name: 'Sacrifice Engines & Attrition', color: '#a855f7' },
      { name: 'Parity Breakers & Walkers', color: '#3b82f6' },
      { name: 'Fixing & Stax Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      const type = (c.type || '').toLowerCase();
      return (
        text.includes('tax') ||
        text.includes('costs') && text.includes('more to cast') ||
        text.includes('can\'t cast') ||
        text.includes('players can\'t') ||
        text.includes('doesn\'t untap') ||
        text.includes('sacrifice a') ||
        type.includes('artifact') ||
        text.includes('destroy target land') ||
        text.includes('enters the battlefield tapped')
      );
    },
    priorityCards: [
      'Thalia, Guardian of Thraben', 'Thalia, Heretic Cathar', 'Archon of Emeria', 'Aven Mindcensor', 'Drannith Magistrate', 'Spirit of the Labyrinth', 'Containment Priest', 'Ethersworn Canonist', 'Grand Abolisher',
      'Trinisphere', 'Chalice of the Void', 'Tangle Wire', 'Smokestack', 'Winter Orb', 'Static Orb', 'Ensnaring Bridge', 'Sphere of Resistance', 'Lodestone Golem', 'Thorn of Amethyst', 'Damping Sphere', 'Torpor Orb', 'Cursed Totem',
      'Karn, the Great Creator', 'Mycosynth Lattice', 'Knowledge Pool', 'Teferi, Mage of Zhalfir', 'Possibility Storm', 'Blood Moon', 'Magus of the Moon', 'Back to Basics', 'Ruination', 'Armageddon', 'Ravages of War', 'Cataclysm',
      'Braids, Cabal Minion', 'Contamination', 'Nether Void', 'Oppression', 'The Abyss', 'Pox', 'Smallpox', 'Sinkhole', 'Wasteland', 'Strip Mine', 'Rishadan Port', 'Ghost Quarter',
      'Crucible of Worlds', 'Life from the Loam', 'Wrenn and Six', 'Ramunap Excavator', 'Teferi, Time Raveler', 'Narset, Parter of Veils', 'Hullbreacher', 'Notion Thief', 'Leovold, Emissary of Trest',
    ],
  },

  // 27. Discard / Hand-Matters Cube
  {
    key: 'cube-discard-hand-matters',
    slug: 'discard-hand-matters-cube',
    name: 'Discard / Hand-Matters Cube',
    description: 'Generate a 360-card Cube centered around manipulating players’ hands. Support discard, madness, wheels, hellbent, reanimation, graveyard synergies, and cards rewarding players for having many or few cards.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Targeted Discard & Hymns', color: '#a855f7' },
      { name: 'Wheels & Draw-7s', color: '#ef4444' },
      { name: 'Madness & Flashback', color: '#dc2626' },
      { name: 'Hellbent & Empty-Hand Payoffs', color: '#f87171' },
      { name: 'Reanimation & Graveyard Value', color: '#3b82f6' },
      { name: 'Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      return (
        text.includes('discard') ||
        text.includes('madness') ||
        text.includes('hellbent') ||
        text.includes('wheel of fortune') ||
        text.includes('cards in hand') ||
        text.includes('maximum hand size')
      );
    },
    priorityCards: [
      'Thoughtseize', 'Inquisition of Kozilek', 'Hymn to Tourach', 'Duress', 'Cabal Therapy', 'Collective Brutality', 'Grief', 'Mind Twist', 'Raven\'s Crime',
      'Wheel of Fortune', 'Windfall', 'Timetwister', 'Echo of Eons', 'Reforge the Soul', 'Time Spiral', 'Wheel of Misfortune', 'Memory Jar',
      'Waste Not', 'Tinybones, Trinket Thief', 'Tergrid, Goddess of Fright', 'Megrim', 'Liliana\'s Caress', 'Raiders\' Wake', 'Tourach, Dread Cantor',
      'Liliana of the Veil', 'Liliana, Waker of the Dead', 'Dack Fayden', 'Kroxa, Titan of Death\'s Hunger', 'Anje Falkenrath', 'Asylum Visitor', 'Bone Miser',
      'Basking Rootwalla', 'Blazing Rootwalla', 'Vengevine', 'Hollow One', 'Ox of Agonas', 'Faithless Looting', 'Seasoned Pyromancer', 'Fable of the Mirror-Breaker', 'Cathartic Reunion',
      'Sire of Insanity', 'Hazoret the Fervent', 'Gush', 'Psychatog', 'Tolarian Winds', 'Containment Construct', 'Currency Converter',
    ],
  },

  // 28. Pod / Toolbox Cube
  {
    key: 'cube-pod-toolbox',
    slug: 'pod-toolbox-cube',
    name: 'Pod / Toolbox Cube',
    description: 'Generate a 360-card Cube built around creature toolboxes. Include Birthing Pod-style effects, creature tutors, sacrifice, ETB creatures, recursion, and creatures that function as specialized answers.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'UNPOWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Pod & Evolution Engines', color: '#22c55e' },
      { name: 'Creature Tutors & Finders', color: '#15803d' },
      { name: 'Silver Bullets & Answers', color: '#fef08a' },
      { name: 'Value Curves & Chains (1-6 CMC)', color: '#3b82f6' },
      { name: 'Recursion & Persist Pieces', color: '#a855f7' },
      { name: 'Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const type = (c.type || '').toLowerCase();
      const text = (c.oracleText || '').toLowerCase();
      return (
        type.includes('creature') ||
        text.includes('search your library for a creature') ||
        text.includes('birthing pod') ||
        text.includes('evolution') ||
        text.includes('chord of calling') ||
        text.includes('green sun')
      );
    },
    priorityCards: [
      'Birthing Pod', 'Eldritch Evolution', 'Chord of Calling', 'Green Sun\'s Zenith', 'Fiend Artisan', 'Pyre of Heroes', 'Fauna Shaman', 'Survival of the Fittest', 'Prime Speaker Vannifar', 'Yisan, the Wanderer Bard', 'Invasion of Ikoria', 'Finale of Devastation',
      'Noble Hierarch', 'Birds of Paradise', 'Ignoble Hierarch', 'Llanowar Elves', 'Dryad Arbor',
      'Wall of Roots', 'Strangleroot Geist', 'Voice of Resurgence', 'Scavenging Ooze', 'Qasali Pridemage', 'Outland Liberator', 'Collector Ouphe', 'Melira, Sylvok Outcast', 'Devoted Druid', 'Vizier of Remedies',
      'Kitchen Finks', 'Knight of Autumn', 'Eternal Witness', 'Skyclave Apparition', 'Renegade Rallier', 'Recruiter of the Guard', 'Imperial Recruiter',
      'Murderous Redcap', 'Restoration Angel', 'Felidar Guardian', 'Linvala, Keeper of Silence', 'Glen Elendra Archmage', 'Hostage Taker',
      'Kiki-Jiki, Mirror Breaker', 'Zealous Conscripts', 'Reveillark', 'Karmic Guide', 'Thragtusk', 'Fury', 'Solitude', 'Grief',
      'Sun Titan', 'Primeval Titan', 'Woodfall Primus', 'Archon of Cruelty', 'Craterhoof Behemoth',
    ],
  },

  // 29. Cheat-Into-Play Cube
  {
    key: 'cube-cheat-into-play',
    slug: 'cheat-into-play-cube',
    name: 'Cheat-Into-Play Cube',
    description: 'Generate a 360-card Cube centered around putting expensive permanents into play without paying full price. Support Reanimator, Show and Tell effects, Sneak Attack effects, polymorph strategies, ramp, and artifact-based cheating.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'POWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Reanimator Enablers', color: '#a855f7' },
      { name: 'Hand & Library Cheats (Sneak/Show/Oath)', color: '#ef4444' },
      { name: 'Artifact & Tinker Cheats', color: '#3b82f6' },
      { name: 'Discard & Enablers', color: '#f87171' },
      { name: 'Massive Payoffs & Eldrazi', color: '#94a3b8' },
      { name: 'Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      return (
        text.includes('put') && text.includes('onto the battlefield') ||
        text.includes('return') && text.includes('from your graveyard to the battlefield') ||
        text.includes('reanimate') ||
        text.includes('sneak attack') ||
        text.includes('show and tell') ||
        text.includes('tinker') ||
        text.includes('polymorph') ||
        c.cmc >= 7
      );
    },
    priorityCards: [
      'Show and Tell', 'Sneak Attack', 'Through the Breach', 'Eureka', 'Channel', 'Flash', 'Oath of Druids', 'Tinker', 'Transmute Artifact', 'Master Transmuter', 'Goblin Welder', 'Goblin Engineer', 'Daretti, Scrap Savant',
      'Reanimate', 'Animate Dead', 'Necromancy', 'Exhume', 'Dance of the Dead', 'Life // Death', 'Goryo\'s Vengeance', 'Shallow Grave', 'Living Death', 'Persist',
      'Entomb', 'Buried Alive', 'Faithless Looting', 'Careful Study', 'Chart a Course', 'Frantic Search', 'Putrid Imp', 'Collective Brutality',
      'Emrakul, the Aeons Torn', 'Emrakul, the Promised End', 'Griselbrand', 'Archon of Cruelty', 'Atraxa, Grand Unifier', 'Blightsteel Colossus', 'Portal to Phyrexia', 'Sundering Titan', 'Wurmcoil Engine', 'Triplicate Titan', 'Sphinx of the Steel Wind', 'Platinum Angel', 'Iona, Shield of Emeria', 'Serra\'s Emissary', 'Woodfall Primus', 'Terastodon', 'Apex Devastator',
    ],
  },

  // 30. Wild Combo Engine Cube
  {
    key: 'cube-wild-combo-engine',
    slug: 'wild-combo-engine-cube',
    name: 'Wild Combo Engine Cube',
    description: 'Generate a 360-card Cube featuring cards such as Birthing Pod, Food Chain, Aluren, Underworld Breach, Storm engines, sacrifice loops, untap combos, and artifact combos. Prioritize interactions where individual cards can participate in multiple engines.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'POWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Engine Anchors (Pod/Breach/Aluren/Food Chain)', color: '#eab308' },
      { name: 'Recursive Artifacts & Sac Loops', color: '#94a3b8' },
      { name: 'Untap Loops & Mana Dorks', color: '#22c55e' },
      { name: 'Storm & Graveyard Catalysts', color: '#3b82f6' },
      { name: 'Overlapping Payoffs & Win-Cons', color: '#ef4444' },
      { name: 'Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      const type = (c.type || '').toLowerCase();
      return (
        text.includes('loop') ||
        text.includes('whenever') ||
        text.includes('escape') ||
        text.includes('return') ||
        text.includes('untap') ||
        text.includes('sacrifice') ||
        text.includes('cast') ||
        type.includes('artifact') ||
        type.includes('enchantment')
      );
    },
    priorityCards: [
      'Food Chain', 'Misthollow Griffin', 'Eternal Scourge', 'Squee, the Immortal',
      'Aluren', 'Cavern Harpy', 'Acererak the Archlich', 'Imperial Recruiter', 'Recruiter of the Guard',
      'Underworld Breach', 'Lion\'s Eye Diamond', 'Brain Freeze', 'Grinding Station', 'Mox Amber', 'Lotus Petal',
      'Birthing Pod', 'Karmic Guide', 'Reveillark', 'Felidar Guardian', 'Kiki-Jiki, Mirror Breaker', 'Restoration Angel',
      'Krark-Clan Ironworks', 'Scrap Trawler', 'Myr Retriever', 'Mishra\'s Bauble', 'Urza\'s Bauble', 'Phyrexian Altar', 'Ashnod\'s Altar',
      'Gravecrawler', 'Carrion Feeder', 'Warren Soultrader', 'Yawgmoth, Thran Physician', 'Blood Artist',
      'Ashaya, Soul of the Wild', 'Quirion Ranger', 'Argothian Elder', 'Priest of Titania', 'Staff of Domination', 'Umbral Mantle', 'Bloom Tender', 'Freed from the Real',
      'Basalt Monolith', 'Grim Monolith', 'Power Artifact', 'Rings of Brighthearth', 'Kinnan, Bonder Prodigy', 'Zirda, the Dawnwaker',
      'Sensei\'s Divining Top', 'Bolas\'s Citadel', 'Aetherflux Reservoir', 'Mystic Forge', 'Foundry Inspector',
    ],
  },

  // 31. Old-School Cube
  {
    key: 'cube-old-school',
    slug: 'old-school-cube',
    name: 'Old-School Cube',
    description: 'Generate a 360-card Cube using only cards originally printed from 1993 through 1999. Capture early Magic gameplay while creating viable aggro, control, artifact, graveyard, ramp, and combo strategies.',
    size: 360,
    format: 'VINTAGE',
    powerLevel: 'POWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Power Nine & Fast Mana', color: '#eab308' },
      { name: 'Old-School White & Blue', color: '#60a5fa' },
      { name: 'Old-School Black & Red', color: '#ef4444' },
      { name: 'Old-School Green & Big Mana', color: '#22c55e' },
      { name: 'Old Artifacts & Combos', color: '#94a3b8' },
      { name: 'Original Dual Lands & Strip Mine', color: '#ca8a04' },
    ],
    filter: (c) => {
      const oldSets = new Set([
        'lea', 'leb', '2ed', 'arn', 'atq', '3ed', 'leg', 'drk', 'fem', '4ed',
        'ice', 'chr', 'hml', 'all', 'mir', 'vis', '5ed', 'wth', 'tmp', 'sth',
        'exo', 'usg', 'ulg', '6ed', 'uds', 'mmq', 'brb', 'btd', 's99', 'p02', 'ptk'
      ]);
      return oldSets.has(c.set?.toLowerCase());
    },
    priorityCards: [
      'Black Lotus', 'Mox Pearl', 'Mox Sapphire', 'Mox Jet', 'Mox Ruby', 'Mox Emerald', 'Ancestral Recall', 'Time Walk', 'Timetwister',
      'Sol Ring', 'Mana Vault', 'Mana Crypt', 'Grim Monolith', 'Mox Diamond', 'Lotus Petal', 'Lion\'s Eye Diamond',
      'Lightning Bolt', 'Chain Lightning', 'Fireblast', 'Ball Lightning', 'Incinerate', 'Fork', 'Wheel of Fortune', 'Sneak Attack',
      'Swords to Plowshares', 'Balance', 'Armageddon', 'Wrath of God', 'Serra Angel', 'Savannah Lions', 'Land Tax', 'Disenchant',
      'Counterspell', 'Mana Drain', 'Force of Will', 'Brainstorm', 'Time Spiral', 'Morphling', 'Treachery', 'Tinker', 'Stroke of Genius',
      'Dark Ritual', 'Hypnotic Specter', 'Demonic Tutor', 'Vampiric Tutor', 'Necropotence', 'Yawgmoth\'s Will', 'Yawgmoth\'s Bargain', 'Reanimate', 'Animate Dead', 'Recurring Nightmare', 'Living Death',
      'Birds of Paradise', 'Llanowar Elves', 'Fyndhorn Elves', 'Sylvan Library', 'Regrowth', 'Survival of the Fittest', 'Deranged Hermit', 'Fastbond', 'Channel',
      'Strip Mine', 'Wasteland', 'Mishra\'s Factory', 'City of Brass', 'Library of Alexandria', 'Volcanic Island', 'Underground Sea', 'Tropical Island', 'Tundra', 'Bayou', 'Badlands', 'Taiga', 'Savannah', 'Scrubland', 'Plateau',
    ],
  },

  // 32. One-Mana Cube
  {
    key: 'cube-one-mana',
    slug: 'one-mana-cube',
    name: 'One-Mana Cube',
    description: 'Generate a Cube where every nonland card has mana value 1. Find ways to create distinct aggro, tempo, graveyard, artifacts, spellslinger, sacrifice, and combo archetypes despite the restriction.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'POWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: '1-Drop White & Blue Spells', color: '#60a5fa' },
      { name: '1-Drop Black Discard & Removal', color: '#a855f7' },
      { name: '1-Drop Red Burn & Aggro', color: '#ef4444' },
      { name: '1-Drop Green Dorks & Spells', color: '#22c55e' },
      { name: '1-Drop Artifacts & Cantrips', color: '#94a3b8' },
      { name: 'Untapped Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const isLand = (c.type || '').toLowerCase().includes('land');
      return isLand || c.cmc === 1;
    },
    priorityCards: [
      'Lightning Bolt', 'Chain Lightning', 'Lava Spike', 'Burst Lightning', 'Unholy Heat', 'Dragon\'s Rage Channeler', 'Ragavan, Nimble Pilferer', 'Monastery Swiftspear', 'Goblin Guide', 'Soul-Scar Mage', 'Faithless Looting', 'Gamble',
      'Swords to Plowshares', 'Path to Exile', 'Giver of Runes', 'Mother of Runes', 'Esper Sentinel', 'Thraben Inspector', 'Novice Inspector', 'Kytheon, Hero of Akros', 'Enlightened Tutor', 'Ephemerate', 'All That Glitters',
      'Brainstorm', 'Ponder', 'Preordain', 'Opt', 'Consider', 'Ancestral Recall', 'Mystical Tutor', 'Spell Pierce', 'Swan Song', 'Flusterstorm', 'Delver of Secrets', 'Slight of Hand', 'Curiosity',
      'Thoughtseize', 'Inquisition of Kozilek', 'Fatal Push', 'Dark Ritual', 'Entomb', 'Reanimate', 'Vampiric Tutor', 'Imperial Seal', 'Gravecrawler', 'Carrion Feeder', 'Viscera Seer', 'Bloodchief Ascension', 'Village Rites',
      'Birds of Paradise', 'Noble Hierarch', 'Ignoble Hierarch', 'Llanowar Elves', 'Elvish Mystic', 'Fyndhorn Elves', 'Arbor Elf', 'Worldly Tutor', 'Green Sun\'s Zenith', 'Hardened Scales', 'Rancor', 'Quirion Ranger',
      'Sol Ring', 'Mana Vault', 'Sensei\'s Divining Top', 'Skullclamp', 'Shadowspear', 'Grindstone', 'Aether Vial', 'Springleaf Drum', 'Pithing Needle', 'Relic of Progenitus', 'Voltaic Key', 'Manifold Key',
    ],
  },

  // 33. High-Mana-Value Cube
  {
    key: 'cube-high-mana-value',
    slug: 'high-mana-value-cube',
    name: 'High-Mana-Value Cube',
    description: 'Generate a 360-card Cube where every nonland card has mana value 4 or greater. Include unusual acceleration and alternative casting-cost mechanics so games remain playable while emphasizing enormous spells and permanents.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'CASUAL',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: '4-Drop Accelerators & Threats', color: '#fef08a' },
      { name: '5-Drop Engine & Value Spells', color: '#3b82f6' },
      { name: '6+ Titans & Sweepers', color: '#ef4444' },
      { name: 'Alternative Cost & Free Spells', color: '#4ade80' },
      { name: 'Colossal Behemoths & Eldrazi', color: '#94a3b8' },
      { name: 'Ramp Lands & Ancient Tombs', color: '#ca8a04' },
    ],
    filter: (c) => {
      const isLand = (c.type || '').toLowerCase().includes('land');
      return isLand || c.cmc >= 4;
    },
    priorityCards: [
      'Force of Will', 'Force of Negation', 'Subtlety', 'Solitude', 'Fury', 'Grief', 'Endurance', 'Gush', 'Snuff Out', 'Fireblast', 'Dismember', 'Leyline Binding', 'Dig Through Time', 'Treasure Cruise', 'Murktide Regent',
      'Thran Dynamo', 'Gilded Lotus', 'Coveted Jewel', 'The Great Henge', 'Portal to Phyrexia', 'Bolas\'s Citadel', 'Wurmcoil Engine', 'Sundering Titan', 'Blightsteel Colossus', 'Karn Liberated', 'Ugin, the Spirit Dragon',
      'Primeval Titan', 'Sun Titan', 'Grave Titan', 'Inferno Titan', 'Frost Titan', 'Consecrated Sphinx', 'Craterhoof Behemoth', 'Apex Devastator', 'Avenger of Zendikar', 'Woodfall Primus', 'Hornet Queen',
      'Wrath of God', 'Damnation', 'Supreme Verdict', 'Toxic Deluge', 'Farewell', 'Blasphemous Act', 'Living Death', 'All Is Dust',
      'Sheoldred, the Apocalypse', 'The Wandering Emperor', 'Jace, the Mind Sculptor', 'Liliana, Dreadhorde General', 'Chandra, Torch of Defiance', 'Minsc & Boo, Timeless Heroes', 'Atraxa, Grand Unifier', 'Griselbrand', 'Archon of Cruelty', 'Emrakul, the Aeons Torn', 'Ulamog, the Ceaseless Hunger', 'Kozilek, Butcher of Truth',
      'Ancient Tomb', 'City of Traitors', 'Gaea\'s Cradle', 'Nykthos, Shrine of Nyx', 'Cabal Coffers', 'Urborg, Tomb of Yawgmoth', 'Yavimaya, Cradle of Growth', 'Urza\'s Tower', 'Urza\'s Power Plant', 'Urza\'s Mine',
    ],
  },

  // 34. Interaction-Web Cube
  {
    key: 'cube-interaction-web',
    slug: 'interaction-web-cube',
    name: 'Interaction-Web Cube',
    description: 'Generate a 360-card Cube where the primary design objective is card interconnectedness. Include at least 50 named or explainable two-or-more-card interactions, including combos, engines, locks, recursion loops, and strong synergies. Prefer cards that participate in several different interactions rather than isolated combo pieces.',
    size: 360,
    format: 'CUSTOM',
    powerLevel: 'POWERED',
    ownerEmail: 'joseph.andrew.hughes@gmail.com',
    categories: [
      { name: 'Multi-Engine Enablers', color: '#eab308' },
      { name: 'Creature Loops & Recursion', color: '#a855f7' },
      { name: 'Artifact & Untap Hubs', color: '#94a3b8' },
      { name: 'Spell Velocity & Storm Chains', color: '#3b82f6' },
      { name: 'Lock Pieces & Stax Intersections', color: '#ef4444' },
      { name: 'Fixing Lands', color: '#ca8a04' },
    ],
    filter: (c) => {
      const text = (c.oracleText || '').toLowerCase();
      const type = (c.type || '').toLowerCase();
      return (
        text.includes('untap') ||
        text.includes('counter') ||
        text.includes('sacrifice') ||
        text.includes('return') ||
        text.includes('search') ||
        text.includes('artifact') ||
        text.includes('draw') ||
        type.includes('creature') ||
        type.includes('artifact') ||
        type.includes('enchantment')
      );
    },
    priorityCards: [
      'Splinter Twin', 'Kiki-Jiki, Mirror Breaker', 'Deceiver Exarch', 'Restoration Angel', 'Zealous Conscripts', 'Felidar Guardian', 'Saheeli Rai',
      'Heliod, Sun-Crowned', 'Walking Ballista', 'Thopter Foundry', 'Sword of the Meek', 'Devoted Druid', 'Vizier of Remedies',
      'Melira, Sylvok Outcast', 'Murderous Redcap', 'Kitchen Finks', 'Viscera Seer', 'Carrion Feeder', 'Anafenza, Kin-Tree Spirit', 'Solemnity', 'Luminous Broodmoth', 'Decree of Silence',
      'Underworld Breach', 'Lion\'s Eye Diamond', 'Brain Freeze', 'Grinding Station', 'Mox Amber', 'Yawgmoth, Thran Physician', 'Young Wolf', 'Blood Artist', 'Mikaeus, the Unhallowed', 'Triskelion', 'Woodfall Primus',
      'Reveillark', 'Karmic Guide', 'Altar of Dementia', 'Sun Titan', 'Fiend Hunter', 'Leonin Relic-Warder', 'Animate Dead', 'Saffi Eriksdotter', 'Renegade Rallier',
      'Gravecrawler', 'Phyrexian Altar', 'Rooftop Storm', 'Warren Soultrader',
      'Sensei\'s Divining Top', 'Future Sight', 'Etherium Sculptor', 'Mystic Forge', 'Foundry Inspector', 'Bolas\'s Citadel', 'Aetherflux Reservoir', 'Paradox Engine', 'Krark-Clan Ironworks', 'Scrap Trawler', 'Myr Retriever', 'Salvaging Station', 'Flayer Husk', 'Lotus Petal',
      'Time Vault', 'Voltaic Key', 'Manifold Key', 'Tezzeret the Seeker', 'Knowledge Pool', 'Teferi, Mage of Zhalfir', 'Drannith Magistrate', 'Possibility Storm', 'Mycosynth Lattice', 'Karn, the Great Creator', 'Vandalblast', 'Enchanted Evening', 'Cleansing Meditation',
      'Dark Depths', 'Thespian\'s Stage', 'Vampire Hexmage', 'Sylvan Safekeeper', 'Show and Tell', 'Sneak Attack', 'Emrakul, the Aeons Torn', 'Griselbrand', 'Entomb', 'Reanimate', 'Worldgorger Dragon',
      'Exquisite Blood', 'Sanguine Bond', 'Vito, Thorn of the Dusk Rose', 'Bloodchief Ascension', 'Mindcrank', 'Duskmantle Guildmage', 'Niv-Mizzet, Parun', 'Curiosity', 'Basalt Monolith', 'Rings of Brighthearth', 'Power Artifact', 'Grim Monolith', 'Isochron Scepter', 'Dramatic Reversal',
      'Deadeye Navigator', 'Peregrine Drake', 'Palinchron', 'High Tide', 'Bloom Tender', 'Freed from the Real', 'Priest of Titania', 'Staff of Domination', 'Umbral Mantle', 'Ashaya, Soul of the Wild', 'Quirion Ranger', 'Argothian Elder', 'Kinnan, Bonder Prodigy', 'Zirda, the Dawnwaker', 'Food Chain', 'Misthollow Griffin', 'Aluren', 'Cavern Harpy', 'Acererak the Archlich', 'Cloudstone Curio', 'Temur Sabertooth', 'Dockside Extortionist', 'Emiel the Blessed',
    ],
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Score a card for picking high-quality representatives */
function scoreCard(card, prioritySet) {
  let score = 0;
  if (prioritySet.has(card.name)) score += 1000;
  if (card.rarity === 'mythic') score += 40;
  else if (card.rarity === 'rare') score += 30;
  else if (card.rarity === 'uncommon') score += 20;
  else score += 10;

  // Prefer reasonable CMC curve (2-4 mana)
  if (card.cmc >= 1 && card.cmc <= 5) score += 15;
  if (card.imageUrl) score += 5;
  return score;
}

// ---------------------------------------------------------------------------
// Main Seeder
// ---------------------------------------------------------------------------
async function main() {
  console.log(`=== Seeding ${CUBE_SPECS.length} Core Archetype & Theme Cubes & Templates ===\n`);

  // 1. Ensure all users exist
  const users = await seedUsers();
  if (!users || users.length === 0) {
    console.error('Error: Failed to seed or load users.');
    process.exit(1);
  }
  const adminUser = users.find((u) => u.email === 'joseph.andrew.hughes@gmail.com') || users.find((u) => u.role === 'ADMIN') || users[0];
  console.log(`Loaded ${users.length} users. Assigning cube owners.\n`);

  // Load all unique cards from CardCache
  console.log('Loading CardCache catalogue…');
  const allCards = await db.cardCache.findMany({
    distinct: ['name'],
    select: {
      scryfallId: true,
      name: true,
      manaCost: true,
      cmc: true,
      colors: true,
      colorIdentity: true,
      type: true,
      oracleText: true,
      rarity: true,
      set: true,
      collectorNumber: true,
      imageUrl: true,
      legalities: true,
    },
  });
  console.log(`Loaded ${allCards.length} unique cards.\n`);

  for (let i = 0; i < CUBE_SPECS.length; i++) {
    const spec = CUBE_SPECS[i];
    process.stdout.write(`[${i + 1}/${CUBE_SPECS.length}] ${spec.name} (${spec.size} cards) … `);

    const prioritySet = new Set(spec.priorityCards);

    // 1. Filter cards according to spec
    const pool = allCards.filter(spec.filter);

    // Sort by priority + score
    const sorted = [...pool].sort((a, b) => scoreCard(b, prioritySet) - scoreCard(a, prioritySet));

    // Ensure we take priority cards first, then fill up to spec.size with balanced color spread
    const selected = [];
    const chosenNames = new Set();

    // First: priority cards in the pool
    for (const c of sorted) {
      if (prioritySet.has(c.name) && !chosenNames.has(c.name)) {
        selected.push(c);
        chosenNames.add(c.name);
        if (selected.length >= spec.size) break;
      }
    }

    // Second: fill remaining slots with high-scoring cards from the pool
    for (const c of sorted) {
      if (!chosenNames.has(c.name)) {
        selected.push(c);
        chosenNames.add(c.name);
        if (selected.length >= spec.size) break;
      }
    }

    const scryfallIds = selected.map((c) => c.scryfallId);

    // 2. Assign owner to each cube (explicit owner or round-robin)
    let cubeOwner = users[i % users.length];
    if (spec.ownerEmail) {
      cubeOwner = users.find((u) => u.email === spec.ownerEmail) || adminUser;
    }

    // Upsert Cube record
    let cube = await db.cube.findFirst({
      where: { OR: [{ slug: spec.slug }, { name: spec.name }] },
    });

    if (!cube) {
      cube = await db.cube.create({
        data: {
          name: spec.name,
          slug: spec.slug,
          description: spec.description,
          size: spec.size,
          format: spec.format,
          powerLevel: spec.powerLevel,
          visibility: 'PUBLIC',
          singleton: true,
          packSize: spec.packSize ?? 15,
          numPacks: spec.numPacks ?? 3,
          ownerId: cubeOwner.id,
          featured: spec.featured ?? false,
          featuredAt: spec.featured ? new Date() : null,
        },
      });
    } else {
      cube = await db.cube.update({
        where: { id: cube.id },
        data: {
          name: spec.name,
          description: spec.description,
          size: spec.size,
          format: spec.format,
          powerLevel: spec.powerLevel,
          visibility: 'PUBLIC',
          packSize: spec.packSize ?? 15,
          numPacks: spec.numPacks ?? 3,
          ownerId: cubeOwner.id,
          featured: spec.featured ?? false,
          featuredAt: spec.featured ? (cube.featuredAt || new Date()) : null,
        },
      });
    }

    // 3. Upsert Cube Cards
    await db.cubeCard.deleteMany({ where: { cubeId: cube.id } });
    await db.cubeCard.createMany({
      data: selected.map((card, idx) => ({
        cubeId: cube.id,
        scryfallId: card.scryfallId,
        name: card.name,
        manaCost: card.manaCost ?? null,
        cmc: card.cmc,
        colors: card.colors ?? [],
        colorIdentity: card.colorIdentity ?? [],
        type: card.type,
        oracleText: card.oracleText ?? null,
        rarity: card.rarity,
        set: card.set,
        collectorNumber: card.collectorNumber,
        imageUrl: card.imageUrl ?? null,
        position: idx,
      })),
    });

    // 4. Upsert CubeTemplate
    let template = await db.cubeTemplate.findFirst({ where: { name: spec.name } });
    if (!template) {
      template = await db.cubeTemplate.create({
        data: {
          name: spec.name,
          description: spec.description,
          format: spec.format,
          powerLevel: spec.powerLevel,
          size: spec.size,
          singleton: true,
          packSize: spec.packSize ?? 15,
          numPacks: spec.numPacks ?? 3,
          cardList: scryfallIds,
          categories: spec.categories,
          createdById: cubeOwner.id,
        },
      });
    } else {
      template = await db.cubeTemplate.update({
        where: { id: template.id },
        data: {
          description: spec.description,
          format: spec.format,
          powerLevel: spec.powerLevel,
          size: spec.size,
          packSize: spec.packSize ?? 15,
          numPacks: spec.numPacks ?? 3,
          cardList: scryfallIds,
          categories: spec.categories,
          createdById: cubeOwner.id,
        },
      });
    }

    // 5. Upsert as CardList Package (for one-click bundle imports)
    let cardList = await db.cardList.findFirst({ where: { generatorKey: spec.key } });
    if (!cardList) {
      cardList = await db.cardList.create({
        data: {
          name: spec.name,
          description: spec.description,
          folder: 'cubes',
          group: 'Full Cubes',
          tags: ['cubes', spec.format.toLowerCase(), spec.powerLevel.toLowerCase()],
          source: 'manual',
          generatorKey: spec.key,
          listType: 'package',
          visibility: 'PUBLIC',
          ownerId: cubeOwner.id,
        },
      });
    } else {
      cardList = await db.cardList.update({
        where: { id: cardList.id },
        data: {
          name: spec.name,
          description: spec.description,
          folder: 'cubes',
          group: 'Full Cubes',
          tags: ['cubes', spec.format.toLowerCase(), spec.powerLevel.toLowerCase()],
          listType: 'package',
          visibility: 'PUBLIC',
          ownerId: cubeOwner.id,
        },
      });
    }

    await db.cardListItem.deleteMany({ where: { listId: cardList.id } });
    await db.cardListItem.createMany({
      data: selected.map((c, idx) => ({
        listId: cardList.id,
        scryfallId: c.scryfallId,
        name: c.name,
        position: idx,
      })),
    });

    console.log(`✓ seeded ${selected.length} cards (owned by ${cubeOwner.name})`);
  }

  // 6. Seed social engagement: Favorites, Follows, Ratings, and Reviews
  console.log('\n=== Seeding Cube Favorites, Follows, Ratings & Reviews ===\n');
  const allCubes = await db.cube.findMany();

  // Clean old social records to avoid stale state
  await db.favoriteCube.deleteMany({});
  await db.cubeFollow.deleteMany({});
  await db.cubeRating.deleteMany({});
  await db.cubeReview.deleteMany({});

  const sampleReviews = [
    { title: 'Incredible Draft Experience!', content: 'Drafted this with an 8-man pod last weekend. The archetype cross-pollination is super clean and games felt very interactive and skill-testing.', rating: 5 },
    { title: 'Super fun synergy package', content: 'Loved how deep the draft lanes are without forcing you into rigid on-rails decks. Great job curating the card choices.', rating: 5 },
    { title: 'Great balance and pacing', content: 'Aggro can punish greedy builds, but midrange and control have plenty of interaction to stabilize. Top tier cube list!', rating: 4 },
    { title: 'A blast to playtest', content: 'High replayability! We drafted 3 times in a row and every winning deck had a totally different strategy.', rating: 5 },
  ];

  for (let cIdx = 0; cIdx < allCubes.length; cIdx++) {
    const cube = allCubes[cIdx];

    // Pick 4-8 other users to like/favorite/follow this cube
    const numFans = 4 + (cIdx % 5);
    const fans = [];
    for (let f = 1; f <= numFans; f++) {
      const fan = users[(cIdx + f) % users.length];
      fans.push(fan);
    }

    for (let fanIdx = 0; fanIdx < fans.length; fanIdx++) {
      const fan = fans[fanIdx];

      // Favorite (Like)
      await db.favoriteCube.create({
        data: {
          userId: fan.id,
          cubeId: cube.id,
        },
      });

      // Follow
      await db.cubeFollow.create({
        data: {
          userId: fan.id,
          cubeId: cube.id,
        },
      });

      // Rating (4 or 5 stars)
      const score = (fanIdx + cIdx) % 2 === 0 ? 5 : 4;
      await db.cubeRating.create({
        data: {
          userId: fan.id,
          cubeId: cube.id,
          rating: score,
        },
      });
    }

    // Add 1-2 reviews per cube
    const reviewer1 = fans[0];
    const reviewData1 = sampleReviews[cIdx % sampleReviews.length];
    await db.cubeReview.create({
      data: {
        userId: reviewer1.id,
        cubeId: cube.id,
        title: reviewData1.title,
        content: reviewData1.content,
        rating: reviewData1.rating,
        likes: fans.length,
      },
    });

    if (fans.length > 2) {
      const reviewer2 = fans[1];
      const reviewData2 = sampleReviews[(cIdx + 1) % sampleReviews.length];
      await db.cubeReview.create({
        data: {
          userId: reviewer2.id,
          cubeId: cube.id,
          title: reviewData2.title,
          content: reviewData2.content,
          rating: reviewData2.rating,
          likes: Math.max(1, fans.length - 1),
        },
      });
    }
  }

  console.log(`✓ Seeded favorites, follows, star ratings, and community reviews for all ${allCubes.length} cubes.`);
  console.log(`\n=== All ${CUBE_SPECS.length} Cubes, Templates, and Packages Seeded Successfully! ===`);
}

main()
  .catch((err) => {
    console.error('Seeding error:', err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
