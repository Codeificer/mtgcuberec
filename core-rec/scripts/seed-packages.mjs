#!/usr/bin/env node
/**
 * scripts/seed-packages.mjs
 *
 * Upserts all built-in card packages (listType = 'package') into the database.
 * Each package is a named CardList whose cards come from the local CardCache.
 *
 * Cards are resolved by canonical name — the newest cached printing is used.
 * Any card whose name is not yet in CardCache is skipped with a warning.
 *
 * Tags are used to group packages on the browse page.
 * Common tags:
 *   lands        — land cycles
 *   strategies   — archetype draft strategy packages
 *   size         — size-tier packages (small / medium / large)
 *   creatures    — creature-focused packages
 *   instants     — instant-focused packages
 *   sorceries    — sorcery-focused packages
 *   enchantments — enchantment-focused packages
 *   artifacts    — artifact-focused packages
 *   planeswalkers — planeswalker-focused packages
 *
 * Usage:
 *   node scripts/seed-packages.mjs
 *
 * Safe to re-run: existing packages are updated in-place; cards are replaced.
 */

import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

// ---------------------------------------------------------------------------
// Package definitions
// ---------------------------------------------------------------------------

const PACKAGES = [

  // ════════════════════════════════════════════════════════════════════════
  // LAND CYCLES
  // ════════════════════════════════════════════════════════════════════════

  {
    key: 'pkg-shocklands',
    name: 'Shocklands',
    description: 'The 10 Ravnica shock dual lands — each enters tapped or you pay 2 life.',
    folder: 'packages/lands',
    group: 'Lands',
    tags: ['lands'],
    cards: [
      'Blood Crypt', 'Breeding Pool', 'Godless Shrine', 'Hallowed Fountain',
      'Overgrown Tomb', 'Sacred Foundry', 'Steam Vents', 'Stomping Ground',
      'Temple Garden', 'Watery Grave',
    ],
  },
  {
    key: 'pkg-fetchlands',
    name: 'Fetchlands',
    description: 'The 10 fetch lands from Onslaught and Zendikar — sacrifice to search for a basic (or shock) land.',
    folder: 'packages/lands',
    group: 'Lands',
    tags: ['lands'],
    cards: [
      'Arid Mesa', 'Bloodstained Mire', 'Flooded Strand', 'Marsh Flats',
      'Misty Rainforest', 'Polluted Delta', 'Scalding Tarn', 'Verdant Catacombs',
      'Windswept Heath', 'Wooded Foothills',
    ],
  },
  {
    key: 'pkg-fastlands',
    name: 'Fastlands',
    description: 'The 10 Scars of Mirrodin fast lands — enter untapped if you control two or fewer other lands.',
    folder: 'packages/lands',
    group: 'Lands',
    tags: ['lands'],
    cards: [
      'Blackcleave Cliffs', 'Blooming Marsh', 'Botanical Sanctum', 'Concealed Courtyard',
      'Copperline Gorge', 'Darkslick Shores', 'Inspiring Vantage', 'Razorverge Thicket',
      'Seachrome Coast', 'Spirebluff Canal',
    ],
  },
  {
    key: 'pkg-checklands',
    name: 'Checklands',
    description: 'The 10 Innistrad check lands — enter untapped if you control a matching basic land type.',
    folder: 'packages/lands',
    group: 'Lands',
    tags: ['lands'],
    cards: [
      'Clifftop Retreat', 'Dragonskull Summit', 'Drowned Catacomb', 'Glacial Fortress',
      'Hinterland Harbor', 'Isolated Chapel', 'Rootbound Crag', 'Sulfur Falls',
      'Sunpetal Grove', 'Woodland Cemetery',
    ],
  },
  {
    key: 'pkg-bicycle-lands',
    name: 'Bicycle Lands',
    description: 'The 10 Amonkhet cycling dual lands — enter tapped and cycle for {1}{C}.',
    folder: 'packages/lands',
    group: 'Lands',
    tags: ['lands'],
    cards: [
      'Canyon Slough', 'Fetid Pools', 'Irrigated Farmland', 'Scattered Groves',
      'Sheltered Thicket', 'Cinder Glade', 'Prairie Stream', 'Smoldering Marsh',
      'Sunken Hollow', 'Canopy Vista',
    ],
  },
  {
    key: 'pkg-painlands',
    name: 'Painlands',
    description: 'The 10 classic painlands from Ice Age and Apocalypse — tap for colorless or pay 1 life for color.',
    folder: 'packages/lands',
    group: 'Lands',
    tags: ['lands'],
    cards: [
      'Adarkar Wastes', 'Battlefield Forge', 'Brushland', 'Caves of Koilos',
      'Karplusan Forest', 'Llanowar Wastes', 'Shivan Reef', 'Sulfurous Springs',
      'Underground River', 'Yavimaya Coast',
    ],
  },
  {
    key: 'pkg-filterlands',
    name: 'Filterlands',
    description: 'The 10 Shadowmoor/Eventide filter lands — pay one mana to produce two of any combination.',
    folder: 'packages/lands',
    group: 'Lands',
    tags: ['lands'],
    cards: [
      'Cascade Bluffs', 'Fetid Heath', 'Fire-Lit Thicket', 'Flooded Grove',
      'Graven Cairns', 'Mystic Gate', 'Rugged Prairie', 'Sunken Ruins',
      'Twilight Mire', 'Wooded Bastion',
    ],
  },
  {
    key: 'pkg-temples',
    name: 'Scry Temples',
    description: 'The 10 Theros temples — enter tapped and scry 1 on arrival.',
    folder: 'packages/lands',
    group: 'Lands',
    tags: ['lands'],
    cards: [
      'Temple of Abandon', 'Temple of Deceit', 'Temple of Enlightenment', 'Temple of Epiphany',
      'Temple of Malady', 'Temple of Malice', 'Temple of Mystery', 'Temple of Plenty',
      'Temple of Silence', 'Temple of Triumph',
    ],
  },
  {
    key: 'pkg-manlands',
    name: 'Manlands',
    description: 'Creature lands — tap for mana, or pay mana to animate them as a creature for combat.',
    folder: 'packages/lands',
    group: 'Lands',
    tags: ['lands'],
    cards: [
      'Celestial Colonnade', 'Creeping Tar Pit', 'Lavaclaw Reaches', 'Raging Ravine',
      'Stirring Wildwood', 'Treetop Village', 'Faerie Conclave', 'Forbidding Watchtower',
      'Ghitu Encampment', 'Mishra\'s Factory',
    ],
  },
  {
    key: 'pkg-utility-lands',
    name: 'Utility Lands',
    description: 'The most powerful non-basic lands for cube — Wasteland, Strip Mine, Mox Diamond, and other staple utility lands.',
    folder: 'packages/lands',
    group: 'Lands',
    tags: ['lands'],
    cards: [
      'Wasteland', 'Strip Mine', 'Ancient Tomb', 'City of Traitors',
      'Karakas', 'Library of Alexandria', 'Maze of Ith', 'Glacial Chasm',
      'Rishadan Port', 'Mishra\'s Workshop',
    ],
  },

  // ════════════════════════════════════════════════════════════════════════
  // SIZE PACKAGES — small (10), medium (20), large (30)
  // These give a quick-start bundle regardless of archetype.
  // ════════════════════════════════════════════════════════════════════════

  {
    key: 'pkg-size-small',
    name: 'Small Cube Starter (10 cards)',
    description: 'A compact 10-card bundle of all-time cube staples. A great starting point or a quick addition to any cube.',
    folder: 'packages/size',
    group: 'Size',
    tags: ['size'],
    cards: [
      'Lightning Bolt', 'Swords to Plowshares', 'Counterspell',
      'Brainstorm', 'Demonic Tutor', 'Birds of Paradise',
      'Tarmogoyf', 'Snapcaster Mage', 'Jace, the Mind Sculptor', 'Force of Will',
    ],
  },
  {
    key: 'pkg-size-medium',
    name: 'Medium Cube Bundle (20 cards)',
    description: 'Twenty of the most iconic cube cards across all colors — removal, counters, card draw, threats, and mana.',
    folder: 'packages/size',
    group: 'Size',
    tags: ['size'],
    cards: [
      // White
      'Swords to Plowshares', 'Path to Exile', 'Wrath of God',
      // Blue
      'Brainstorm', 'Counterspell', 'Jace, the Mind Sculptor', 'Force of Will',
      // Black
      'Demonic Tutor', 'Thoughtseize', 'Fatal Push',
      // Red
      'Lightning Bolt', 'Goblin Guide', 'Seasoned Pyromancer',
      // Green
      'Birds of Paradise', 'Tarmogoyf', 'Craterhoof Behemoth',
      // Multi / artifact
      'Snapcaster Mage', 'Bloodbraid Elf', 'Mana Crypt', 'Sol Ring',
    ],
  },
  {
    key: 'pkg-size-large',
    name: 'Large Cube Bundle (30 cards)',
    description: 'Thirty essential cube cards — a deep cross-format collection covering every archetype and color.',
    folder: 'packages/size',
    group: 'Size',
    tags: ['size'],
    cards: [
      // White
      'Swords to Plowshares', 'Path to Exile', 'Wrath of God', 'Elspeth, Knight-Errant', 'Stoneforge Mystic',
      // Blue
      'Brainstorm', 'Counterspell', 'Jace, the Mind Sculptor', 'Force of Will', 'Ponder',
      'Snapcaster Mage', 'Dig Through Time',
      // Black
      'Demonic Tutor', 'Thoughtseize', 'Fatal Push', 'Liliana of the Veil', 'Reanimate',
      // Red
      'Lightning Bolt', 'Goblin Guide', 'Seasoned Pyromancer', 'Hazoret the Fervent',
      // Green
      'Birds of Paradise', 'Tarmogoyf', 'Craterhoof Behemoth', 'Wrenn and Six',
      // Artifact / multi
      'Mana Crypt', 'Sol Ring', 'Mox Diamond', 'Bloodbraid Elf', 'Siege Rhino',
    ],
  },

  // ════════════════════════════════════════════════════════════════════════
  // CREATURE PACKAGES
  // ════════════════════════════════════════════════════════════════════════

  {
    key: 'pkg-creatures-white',
    name: 'White Creatures',
    description: 'The best white creatures in cube — hatebears, threats, and value bodies.',
    folder: 'packages/creatures',
    group: 'Creatures',
    tags: ['creatures'],
    cards: [
      'Thalia, Guardian of Thraben', 'Stoneforge Mystic', 'Recruiter of the Guard',
      'Leonin Arbiter', 'Esper Sentinel', 'Palace Jailer', 'Brimaz, King of Oreskos',
      'Luminarch Aspirant', 'Adanto Vanguard', 'Selfless Spirit', 'Seasoned Dungeoneer',
      'Monastery Mentor', 'Solitude',
    ],
  },
  {
    key: 'pkg-creatures-blue',
    name: 'Blue Creatures',
    description: 'Top blue creatures for cube — tempo threats, flash value, and combo enablers.',
    folder: 'packages/creatures',
    group: 'Creatures',
    tags: ['creatures'],
    cards: [
      'Snapcaster Mage', 'Vendilion Clique', 'Subtlety', 'Spellseeker',
      'Delver of Secrets // Insectile Aberration', 'Harbinger of the Seas',
      'Murktide Regent', 'Teferi, Time Raveler', 'Emry, Lurker of the Loch',
      'Talion, the Kindly Lord', 'Leovold, Emissary of Trest',
    ],
  },
  {
    key: 'pkg-creatures-black',
    name: 'Black Creatures',
    description: 'Elite black creatures — discard threats, value engines, and reanimation targets.',
    folder: 'packages/creatures',
    group: 'Creatures',
    tags: ['creatures'],
    cards: [
      'Griselbrand', 'Sheoldred, the Apocalypse', 'Archon of Cruelty', 'Massacre Wurm',
      'Phyrexian Obliterator', 'Bloodghast', 'Gravecrawler', 'Hymn to Tourach',
      'Dark Confidant', 'Thoughtseize', 'Reanimate', 'Entomb', 'Bolas\'s Citadel',
    ],
  },
  {
    key: 'pkg-creatures-red',
    name: 'Red Creatures',
    description: 'The best red creatures for cube — aggressive threats, haste, and burn riders.',
    folder: 'packages/creatures',
    group: 'Creatures',
    tags: ['creatures'],
    cards: [
      'Goblin Guide', 'Monastery Swiftspear', 'Eidolon of the Great Revel',
      'Hellrider', 'Hazoret the Fervent', 'Hellspark Elemental', 'Robber of the Rich',
      'Ragavan, Nimble Pilferer', 'Dragon\'s Rage Channeler', 'Seasoned Pyromancer',
      'Goldspan Dragon', 'Kiki-Jiki, Mirror Breaker',
    ],
  },
  {
    key: 'pkg-creatures-green',
    name: 'Green Creatures',
    description: 'Premium green creatures — mana dorks, fatties, and powerful threats.',
    folder: 'packages/creatures',
    group: 'Creatures',
    tags: ['creatures'],
    cards: [
      'Birds of Paradise', 'Noble Hierarch', 'Llanowar Elves', 'Elvish Mystic',
      'Tarmogoyf', 'Tireless Tracker', 'Questing Beast', 'Craterhoof Behemoth',
      'Selvala, Heart of the Wilds', 'Primeval Titan', 'Sylvan Library', 'Collected Company',
    ],
  },
  {
    key: 'pkg-hatebears',
    name: 'Hatebears',
    description: 'Low-cost creatures that tax or hose specific strategies — Thalia, Leonin Arbiter, and friends.',
    folder: 'packages/creatures',
    group: 'Creatures',
    tags: ['creatures'],
    cards: [
      'Thalia, Guardian of Thraben', 'Leonin Arbiter', 'Esper Sentinel',
      'Hushbringer', 'Drannith Magistrate', 'Phyrexian Revoker', 'Spelltithe Enforcer',
      'Archon of Emeria', 'Grand Abolisher', 'Aven Mindcensor', 'Vryn Wingmare',
      'Spirit of the Labyrinth', 'Imposing Sovereign',
    ],
  },
  {
    key: 'pkg-mana-dorks',
    name: 'Mana Dorks',
    description: 'One-mana mana creatures — the backbone of green ramp and tempo strategies.',
    folder: 'packages/creatures',
    group: 'Creatures',
    tags: ['creatures'],
    cards: [
      'Birds of Paradise', 'Noble Hierarch', 'Llanowar Elves', 'Elvish Mystic',
      'Fyndhorn Elves', 'Arbor Elf', 'Avacyn\'s Pilgrim', 'Priest of Titania',
      'Joraga Treespeaker', 'Wild Growth', 'Utopia Sprawl',
    ],
  },

  // ════════════════════════════════════════════════════════════════════════
  // INSTANT PACKAGES
  // ════════════════════════════════════════════════════════════════════════

  {
    key: 'pkg-instants-removal',
    name: 'Removal Instants',
    description: 'The best instant-speed removal spells in cube — exile, destroy, bounce.',
    folder: 'packages/instants',
    group: 'Instants',
    tags: ['instants'],
    cards: [
      'Swords to Plowshares', 'Path to Exile', 'Fatal Push', 'Lightning Bolt',
      'Dismember', 'Vindicate', 'Abrupt Decay', 'Assassin\'s Trophy',
      'Prismatic Ending', 'March of Otherworldly Light', 'Generous Gift',
      'Rapid Hybridization', 'Reality Shift',
    ],
  },
  {
    key: 'pkg-instants-counterspells',
    name: 'Counterspells',
    description: 'The premier counterspells for cube — from Force of Will to Counterspell and everything in between.',
    folder: 'packages/instants',
    group: 'Instants',
    tags: ['instants'],
    cards: [
      'Force of Will', 'Force of Negation', 'Mana Drain', 'Counterspell',
      'Archmage\'s Charm', 'Cryptic Command', 'Flusterstorm', 'Spell Pierce',
      'Mana Leak', 'Daze', 'Remand', 'Mental Misstep', 'Subtlety',
    ],
  },
  {
    key: 'pkg-instants-draw',
    name: 'Draw Instants',
    description: 'Cantrips and flash card draw — Brainstorm, Impulse, and their kin.',
    folder: 'packages/instants',
    group: 'Instants',
    tags: ['instants'],
    cards: [
      'Brainstorm', 'Opt', 'Consider', 'Impulse', 'Fact or Fiction',
      'Dig Through Time', 'Frantic Search', 'Thirst for Knowledge',
      'Archmage\'s Charm', 'Gitaxian Probe', 'Preordain',
    ],
  },
  {
    key: 'pkg-instants-protection',
    name: 'Protection Instants',
    description: 'Spells that save your creatures or planeswalkers at instant speed.',
    folder: 'packages/instants',
    group: 'Instants',
    tags: ['instants'],
    cards: [
      'Vines of Vastwood', 'Blossoming Defense', 'Snakeskin Veil', 'Mutagenic Growth',
      'Groundswell', 'Heroic Intervention', 'Make a Stand', 'Deflecting Swat',
      'Bolt Bend', 'Fierce Guardianship',
    ],
  },

  // ════════════════════════════════════════════════════════════════════════
  // SORCERY PACKAGES
  // ════════════════════════════════════════════════════════════════════════

  {
    key: 'pkg-sorceries-wraths',
    name: 'Wraths',
    description: 'Board-sweeping sorceries — destroy, exile, or -X/-X all creatures.',
    folder: 'packages/sorceries',
    group: 'Sorceries',
    tags: ['sorceries'],
    cards: [
      'Wrath of God', 'Day of Judgment', 'Supreme Verdict', 'Damnation',
      'Toxic Deluge', 'Damn', 'Bontu\'s Last Reckoning', 'Living Death',
      'Blasphemous Act', 'Anger of the Gods', 'Suncleanser',
    ],
  },
  {
    key: 'pkg-sorceries-ramp',
    name: 'Ramp Sorceries',
    description: 'Land-fetching and mana-producing sorceries that accelerate your game plan.',
    folder: 'packages/sorceries',
    group: 'Sorceries',
    tags: ['sorceries'],
    cards: [
      'Cultivate', 'Kodama\'s Reach', 'Rampant Growth', 'Farseek', 'Nature\'s Lore',
      'Three Visits', 'Explore', 'Search for Tomorrow', 'Skyshroud Claim',
      'Explosive Vegetation', 'Hour of Promise',
    ],
  },
  {
    key: 'pkg-sorceries-discard',
    name: 'Discard Sorceries',
    description: 'Hand-disruption sorceries — the best discard spells in cube.',
    folder: 'packages/sorceries',
    group: 'Sorceries',
    tags: ['sorceries'],
    cards: [
      'Thoughtseize', 'Inquisition of Kozilek', 'Hymn to Tourach',
      'Mind Twist', 'Cabal Therapy', 'Collective Brutality', 'Grief',
      'Duress', 'Blackmail', 'Raven\'s Crime',
    ],
  },
  {
    key: 'pkg-sorceries-tutors',
    name: 'Tutors',
    description: 'The best tutor sorceries in cube — find any card from your library.',
    folder: 'packages/sorceries',
    group: 'Sorceries',
    tags: ['sorceries'],
    cards: [
      'Demonic Tutor', 'Vampiric Tutor', 'Imperial Seal', 'Diabolic Intent',
      'Enlightened Tutor', 'Mystical Tutor', 'Worldly Tutor', 'Survival of the Fittest',
      'Fauna Shaman', 'Fierce Guardianship', 'Personal Tutor',
    ],
  },
  {
    key: 'pkg-sorceries-draw',
    name: 'Draw Sorceries',
    description: 'Sorcery-speed card draw — cantrips, wheels, and big draw spells.',
    folder: 'packages/sorceries',
    group: 'Sorceries',
    tags: ['sorceries'],
    cards: [
      'Ponder', 'Preordain', 'Gitaxian Probe', 'Treasure Cruise', 'Ancestral Vision',
      'Wheel of Fortune', 'Timetwister', 'Time Spiral', 'Chart a Course',
      'Night\'s Whisper', 'Sign in Blood',
    ],
  },

  // ════════════════════════════════════════════════════════════════════════
  // ENCHANTMENT PACKAGES
  // ════════════════════════════════════════════════════════════════════════

  {
    key: 'pkg-enchantments-draw',
    name: 'Enchantment Draw Engines',
    description: 'Enchantments that generate card advantage every turn — Rhystic Study, Necropotence, and more.',
    folder: 'packages/enchantments',
    group: 'Enchantments',
    tags: ['enchantments'],
    cards: [
      'Rhystic Study', 'Mystic Remora', 'Necropotence', 'Phyrexian Arena',
      'Sylvan Library', 'Bitterblossom', 'Honden of Seeing Winds', 'Curious Obsession',
      'Alms Collector', 'Tombstone Stairwell',
    ],
  },
  {
    key: 'pkg-enchantments-removal',
    name: 'Enchantment Removal',
    description: 'Enchantments that answer permanents — Oblivion Ring, Banishing Light, and their cycle.',
    folder: 'packages/enchantments',
    group: 'Enchantments',
    tags: ['enchantments'],
    cards: [
      'Oblivion Ring', 'Banishing Light', 'Cast Out', 'Imprisoned in the Moon',
      'Darksteel Mutation', 'Grasp of Fate', 'Parallax Wave', 'Act of Authority',
      'Reality Acid', 'Detention Sphere',
    ],
  },
  {
    key: 'pkg-enchantments-prison',
    name: 'Prison Enchantments',
    description: 'Enchantments that lock opponents out — Ensnaring Bridge, Ghostly Prison, and tax effects.',
    folder: 'packages/enchantments',
    group: 'Enchantments',
    tags: ['enchantments'],
    cards: [
      'Ensnaring Bridge', 'Ghostly Prison', 'Propaganda', 'Sphere of Safety',
      'Stasis', 'Winter Orb', 'Static Orb', 'Meekstone', 'Trinisphere',
      'Teferi\'s Moat', 'Collective Restraint',
    ],
  },
  {
    key: 'pkg-enchantments-auras',
    name: 'Auras',
    description: 'The best auras for voltron and enchantress builds.',
    folder: 'packages/enchantments',
    group: 'Enchantments',
    tags: ['enchantments'],
    cards: [
      'Ethereal Armor', 'All That Glitters', 'Rancor', 'Armadillo Cloak',
      'Daybreak Coronet', 'Eldrazi Conscription', 'Spirit Mantle', 'Angelic Destiny',
      'Aqueous Form', 'Curiosity', 'Ophidian Eye',
    ],
  },

  // ════════════════════════════════════════════════════════════════════════
  // ARTIFACT PACKAGES
  // ════════════════════════════════════════════════════════════════════════

  {
    key: 'pkg-artifacts-moxen',
    name: 'Power Nine Accelerants',
    description: 'The most powerful mana artifacts — Black Lotus, Moxen, and their peers.',
    folder: 'packages/artifacts',
    group: 'Artifacts',
    tags: ['artifacts'],
    cards: [
      'Black Lotus', 'Mox Pearl', 'Mox Sapphire', 'Mox Jet', 'Mox Ruby', 'Mox Emerald',
      'Mox Diamond', 'Chrome Mox', 'Mana Crypt', 'Sol Ring', 'Mana Vault', 'Grim Monolith',
    ],
  },
  {
    key: 'pkg-artifacts-equipment',
    name: 'Equipment',
    description: 'The best Equipment for cube — Swords, Jitte, Batterskull, and more.',
    folder: 'packages/artifacts',
    group: 'Artifacts',
    tags: ['artifacts'],
    cards: [
      'Sword of Fire and Ice', 'Sword of Feast and Famine', 'Sword of Light and Shadow',
      'Umezawa\'s Jitte', 'Batterskull', 'Skullclamp', 'Lightning Greaves', 'Swiftfoot Boots',
      'Shadowspear', 'Kaldra Compleat', 'Colossus Hammer',
    ],
  },
  {
    key: 'pkg-artifacts-rocks',
    name: 'Mana Rocks',
    description: 'Two- and three-mana artifact ramp — Signets, Talismans, and Arcane Signet.',
    folder: 'packages/artifacts',
    group: 'Artifacts',
    tags: ['artifacts'],
    cards: [
      'Arcane Signet', 'Dimir Signet', 'Izzet Signet', 'Golgari Signet', 'Orzhov Signet',
      'Boros Signet', 'Simic Signet', 'Gruul Signet', 'Rakdos Signet', 'Azorius Signet',
      'Selesnya Signet', 'Mind Stone', 'Worn Powerstone', 'Hedron Archive',
    ],
  },
  {
    key: 'pkg-artifacts-utility',
    name: 'Utility Artifacts',
    description: 'Versatile artifact staples that go in almost any cube — Sensei\'s Top, Aether Vial, and more.',
    folder: 'packages/artifacts',
    group: 'Artifacts',
    tags: ['artifacts'],
    cards: [
      'Sensei\'s Divining Top', 'Aether Vial', 'Smuggler\'s Copter', 'Grafted Wargear',
      'Sundering Titan', 'Wurmcoil Engine', 'Solemn Simulacrum', 'Duplicant',
      'Memory Jar', 'Isochron Scepter', 'Crucible of Worlds',
    ],
  },

  // ════════════════════════════════════════════════════════════════════════
  // PLANESWALKER PACKAGES
  // ════════════════════════════════════════════════════════════════════════

  {
    key: 'pkg-planeswalkers-top',
    name: 'Top Planeswalkers',
    description: 'The most powerful and format-defining planeswalkers in cube history.',
    folder: 'packages/planeswalkers',
    group: 'Planeswalkers',
    tags: ['planeswalkers'],
    cards: [
      'Jace, the Mind Sculptor', 'Liliana of the Veil', 'Teferi, Hero of Dominaria',
      'Karn Liberated', 'Ugin, the Spirit Dragon', 'Nicol Bolas, Planeswalker',
      'Wrenn and Six', 'Oko, Thief of Crowns', 'Gideon, Ally of Zendikar',
      'Elspeth, Knight-Errant',
    ],
  },
  {
    key: 'pkg-planeswalkers-white',
    name: 'White Planeswalkers',
    description: 'The best white planeswalkers for cube — token makers, board control, and finishers.',
    folder: 'packages/planeswalkers',
    group: 'Planeswalkers',
    tags: ['planeswalkers'],
    cards: [
      'Elspeth, Knight-Errant', 'Gideon, Ally of Zendikar', 'Elspeth Conquers Death',
      'Kytheon, Hero of Akros // Gideon, Battle-Forged', 'Elspeth, Sun\'s Champion',
      'Ajani Steadfast', 'Heliod, Sun-Crowned',
    ],
  },
  {
    key: 'pkg-planeswalkers-blue',
    name: 'Blue Planeswalkers',
    description: 'The best blue planeswalkers for cube — card selection, bounce, and control.',
    folder: 'packages/planeswalkers',
    group: 'Planeswalkers',
    tags: ['planeswalkers'],
    cards: [
      'Jace, the Mind Sculptor', 'Teferi, Hero of Dominaria', 'Teferi, Time Raveler',
      'Narset, Parter of Veils', 'Jace, Vryn\'s Prodigy // Jace, Telepath Unbound',
      'Tamiyo, the Moon Sage', 'Kaito Shizuki',
    ],
  },
  {
    key: 'pkg-planeswalkers-black',
    name: 'Black Planeswalkers',
    description: 'The best black planeswalkers for cube — discard, removal, and reanimation.',
    folder: 'packages/planeswalkers',
    group: 'Planeswalkers',
    tags: ['planeswalkers'],
    cards: [
      'Liliana of the Veil', 'Liliana, the Last Hope', 'Sorin Markov', 'Sorin, Imperious Bloodlord',
      'Ob Nixilis Reignited', 'Vraska, Golgari Queen',
    ],
  },
  {
    key: 'pkg-planeswalkers-red',
    name: 'Red Planeswalkers',
    description: 'The best red planeswalkers for cube — burn, haste threats, and impulse draw.',
    folder: 'packages/planeswalkers',
    group: 'Planeswalkers',
    tags: ['planeswalkers'],
    cards: [
      'Chandra, Torch of Defiance', 'Ajani Vengeant', 'Koth of the Hammer',
      'Lukka, Coppercoat Outcast', 'Chandra, Acolyte of Flame',
    ],
  },
  {
    key: 'pkg-planeswalkers-green',
    name: 'Green Planeswalkers',
    description: 'The best green planeswalkers for cube — ramp, threats, and value.',
    folder: 'packages/planeswalkers',
    group: 'Planeswalkers',
    tags: ['planeswalkers'],
    cards: [
      'Garruk Wildspeaker', 'Garruk Relentless // Garruk, the Veil-Cursed', 'Nissa, Who Shakes the World',
      'Vivien Reid', 'Wrenn and Six', 'Nissa, Vital Force',
    ],
  },

  // ════════════════════════════════════════════════════════════════════════
  // 20 CORE ARCHETYPE & STRATEGY PACKAGES
  // ════════════════════════════════════════════════════════════════════════

  // 1. Core Artifacts
  {
    key: 'pkg-core-artifacts',
    name: 'Core Artifacts',
    description: 'Mana rocks, utility artifacts, artifact tutors/payoffs, and recursion.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'artifacts'],
    cards: [
      'Sol Ring', 'Mana Vault', 'Grim Monolith', 'Arcane Signet', 'Mind Stone',
      'Talisman of Progress', 'Talisman of Dominance', 'Talisman of Indulgence', 'Talisman of Impulse', 'Talisman of Unity',
      'Sensei\'s Divining Top', 'Skullclamp', 'Lightning Greaves', 'Swiftfoot Boots', 'Shadowspear', 'Crucible of Worlds', 'Smuggler\'s Copter',
      'Tinker', 'Goblin Welder', 'Goblin Engineer', 'Emry, Lurker of the Loch', 'Urza, Lord High Artificer', 'Karn, the Great Creator', 'Tezzeret the Seeker', 'Oswald Fiddlebender',
      'Academy Ruins', 'Daretti, Scrap Savant', 'Mishra\'s Bauble', 'Urza\'s Saga', 'Portal to Phyrexia', 'Wurmcoil Engine', 'Kappa Cannoneer',
    ],
  },

  // 2. Burn Package
  {
    key: 'pkg-burn',
    name: 'Burn Package',
    description: 'Efficient direct damage, damage multipliers, and spell recursion.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'burn'],
    cards: [
      'Lightning Bolt', 'Chain Lightning', 'Lava Spike', 'Rift Bolt', 'Fireblast', 'Price of Progress', 'Roiling Vortex',
      'Searing Blaze', 'Skullcrack', 'Torbran, Thane of Red Fell', 'Fiery Emancipation', 'Solphim, Mayhem Dominus', 'Mechanized Warfare',
      'Chandra, Torch of Defiance', 'Underworld Breach', 'Past in Flames', 'Dreadhorde Arcanist', 'Bloodthirsty Adversary', 'Light Up the Stage',
      'Monastery Swiftspear', 'Eidolon of the Great Revel', 'Slickshot Show-Off', 'Ghitu Lavarunner', 'Vexing Devil',
      'Kumano Faces Kakkazan // Etching of Kumano', 'Skewer the Critics',
    ],
  },

  // 3. Lands Package
  {
    key: 'pkg-lands-matter',
    name: 'Lands Package',
    description: 'Landfall, extra land drops, land recursion, utility lands, and land tutors.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'lands'],
    cards: [
      'Lotus Cobra', 'Tireless Tracker', 'Tireless Provisioner', 'Scute Swarm', 'Omnath, Locus of Creation', 'Omnath, Locus of Rage',
      'Tatyova, Benthic Druid', 'Aesi, Tyrant of Gyre Strait', 'Azusa, Lost but Seeking', 'Dryad of the Ilysian Grove', 'Oracle of Mul Daya',
      'Exploration', 'Wayward Swordtooth', 'Mina and Denn, Wildborn', 'Ramunap Excavator', 'Crucible of Worlds', 'Conduit of Worlds',
      'Life from the Loam', 'Wrenn and Six', 'Titania, Protector of Argoth', 'Strip Mine', 'Wasteland', 'Dark Depths', 'Thespian\'s Stage',
      'Field of the Dead', 'Urza\'s Saga', 'Boseiju, Who Endures', 'Gaea\'s Cradle', 'Valakut, the Molten Pinnacle', 'Ancient Tomb',
      'Crop Rotation', 'Scapeshift', 'Elvish Reclaimer', 'Knight of the Reliquary', 'Sylvan Safekeeper', 'Primeval Titan',
    ],
  },

  // 4. Superfriends
  {
    key: 'pkg-superfriends',
    name: 'Superfriends',
    description: 'Planeswalkers plus proliferate, protection, and loyalty synergies.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'planeswalkers'],
    cards: [
      'Teferi, Time Raveler', 'Teferi, Hero of Dominaria', 'Jace, the Mind Sculptor', 'Liliana of the Veil', 'Liliana, the Last Hope',
      'Chandra, Torch of Defiance', 'Garruk Wildspeaker', 'Wrenn and Six', 'Oko, Thief of Crowns', 'Karn Liberated', 'Ugin, the Spirit Dragon',
      'Elspeth, Sun\'s Champion', 'The Wandering Emperor', 'Narset, Parter of Veils', 'Kaito Shizuki', 'Minsc & Boo, Timeless Heroes', 'Dack Fayden',
      'Gideon, Ally of Zendikar', 'Atraxa, Praetors\' Voice', 'Flux Channeler', 'Evolution Sage', 'Inexorable Tide', 'Contagion Engine',
      'Tezzeret\'s Gambit', 'Doubling Season', 'Deepglow Skate', 'Oath of Teferi', 'Oath of Nissa', 'The Elderspell', 'Urza\'s Ruinous Blast',
      'Ghostly Prison', 'Silent Arbiter',
    ],
  },

  // 5. Aristocrats
  {
    key: 'pkg-aristocrats',
    name: 'Aristocrats',
    description: 'Sacrifice outlets + disposable creatures + death/drain payoffs.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'aristocrats'],
    cards: [
      'Viscera Seer', 'Carrion Feeder', 'Yawgmoth, Thran Physician', 'Goblin Bombardment', 'Phyrexian Altar', 'Ashnod\'s Altar', 'Altar of Dementia', 'Bartolomé del Presidio',
      'Gravecrawler', 'Bloodghast', 'Nether Traitor', 'Reassembling Skeleton', 'Forsaken Miner', 'Bitterblossom', 'Ophiomancer', 'Jadar, Ghoulcaller of Nephalia', 'Doomed Traveler', 'Hunted Witness',
      'Blood Artist', 'Zulaport Cutthroat', 'Cruel Celebrant', 'Elas il-Kor, Sadistic Pilgrim', 'Mayhem Devil', 'Mirkwood Bats', 'Marionette Apprentice', 'Bastion of Remembrance', 'The Meathook Massacre',
      'Skullclamp', 'Midnight Reaper', 'Grim Haruspex', 'Morbid Opportunist', 'Village Rites', 'Deadly Dispute', 'Corrupted Conviction', 'Plumb the Forbidden',
    ],
  },

  // 6. Reanimator
  {
    key: 'pkg-reanimator',
    name: 'Reanimator',
    description: 'Graveyard setup + large creatures + cheap reanimation spells.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'reanimator'],
    cards: [
      'Entomb', 'Buried Alive', 'Faithless Looting', 'Careful Study', 'Frantic Search', 'Collective Brutality', 'Tainted Indulgence', 'Unmarked Grave',
      'Griselbrand', 'Archon of Cruelty', 'Atraxa, Grand Unifier', 'Elesh Norn, Grand Cenobite', 'Iona, Shield of Emeria', 'Jin-Gitaxias, Core Augur', 'Serra\'s Emissary', 'Tidespout Tyrant', 'Troll of Khazad-dûm', 'Sundering Titan',
      'Reanimate', 'Animate Dead', 'Dance of the Dead', 'Necromancy', 'Exhume', 'Persist', 'Life // Death', 'Shallow Grave', 'Corpse Dance', 'Unburial Rites', 'Goryo\'s Vengeance',
    ],
  },

  // 7. Blink/Flicker
  {
    key: 'pkg-blink-flicker',
    name: 'Blink/Flicker',
    description: 'ETB creatures plus repeatable exile-and-return effects.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'blink'],
    cards: [
      'Solitude', 'Skyclave Apparition', 'Wall of Omens', 'Reflector Mage', 'Coiling Oracle', 'Eternal Witness', 'Mulldrifter', 'Aether Channeler', 'Grief', 'Ravenous Chupacabra', 'Palace Jailer', 'Sun Titan',
      'Ephemerate', 'Cloudshift', 'Flickerwisp', 'Restoration Angel', 'Charming Prince', 'Yorion, Sky Nomad', 'Soulherder', 'Thassa, Deep-Dwelling', 'Teleportation Circle', 'Displacer Kitten', 'Eldrazi Displacer', 'Brago, King Eternal',
      'Panharmonicon', 'Elesh Norn, Mother of Machines', 'Touch the Spirit Realm', 'Ghostly Flicker',
    ],
  },

  // 8. Tokens
  {
    key: 'pkg-tokens',
    name: 'Tokens',
    description: 'Token generators + anthem effects + go-wide payoffs.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'tokens'],
    cards: [
      'Adeline, Resplendent Cathar', 'Hero of Bladehold', 'Young Pyromancer', 'Third Path Iconoclast', 'Monastery Mentor', 'Bitterblossom', 'Secure the Wastes', 'Lingering Souls', 'Dragon Fodder', 'Hordeling Outburst', 'Chatterfang, Squirrel General', 'Scute Swarm',
      'Intangible Virtue', 'Honor of the Pure', 'Force of Virtue', 'Wedding Announcement // Wedding Festivity', 'Flowering of the White Tree', 'Jeskai Ascendancy',
      'Craterhoof Behemoth', 'Moonshaker Cavalry', 'Purphoros, God of the Forge', 'Impact Tremors', 'Mirkwood Bats', 'Skullclamp', 'Careful Cultivation', 'Anointed Procession', 'Mondrak, Glory Dominus',
    ],
  },

  // 9. Counters
  {
    key: 'pkg-counters',
    name: 'Counters',
    description: '+1/+1 counters, counter doublers, proliferate, and modified-creature payoffs.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'counters'],
    cards: [
      'Luminarch Aspirant', 'Mikaeus, the Lunarch', 'Hardy Outlander', 'Quirion Beastcaller', 'Kalonian Hydra', 'Managorger Hydra', 'Walking Ballista', 'Hangarback Walker', 'Enduring Scalelord',
      'Hardened Scales', 'Branching Evolution', 'Doubling Season', 'Primal Vigor', 'Kami of Whispered Hopes', 'Conclave Mentor', 'Ozolith, the Shattered Spire', 'The Ozolith',
      'Evolution Sage', 'Flux Channeler', 'Thrummingbird', 'Karn\'s Bastion', 'Contagion Clasp',
      'Kodama of the West Tree', 'Krenko, Tin Street Kingpin', 'Shalai, Voice of Plenty', 'Halana and Alena, Partners', 'Renata, Called to the Hunt', 'Grumgully, the Generous',
    ],
  },

  // 10. Spellslinger
  {
    key: 'pkg-spellslinger',
    name: 'Spellslinger',
    description: 'Instants/sorceries plus prowess, Magecraft, copying, and recursion.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'spellslinger'],
    cards: [
      'Monastery Swiftspear', 'Soul-Scar Mage', 'Sprite Dragon', 'Slickshot Show-Off', 'Stormchaser Mage', 'Balmor, Battlemage Captain', 'Young Pyromancer', 'Third Path Iconoclast', 'Monastery Mentor', 'Murktide Regent',
      'Archmage Emeritus', 'Veyran, Voice of Duality', 'Storm-Kiln Artist', 'Birgi, God of Storytelling // Harnfel, Horn of Bounty', 'Professor Onyx', 'Sedgemoor Witch',
      'Twincast', 'Expansion // Explosion', 'Dualcaster Mage', 'Fork', 'Reverberate', 'Galvanic Iteration', 'Thousand-Year Storm',
      'Snapcaster Mage', 'Dreadhorde Arcanist', 'Underworld Breach', 'Past in Flames', 'Mission Briefing', 'Brainstorm', 'Ponder', 'Preordain', 'Gitaxian Probe', 'Lightning Bolt', 'Opt', 'Consider',
    ],
  },

  // 11. Enchantress
  {
    key: 'pkg-enchantress',
    name: 'Enchantress',
    description: 'Enchantments + card draw from casting/playing enchantments + constellation effects.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'enchantments'],
    cards: [
      'Sythis, Harvest\'s Hand', 'Argothian Enchantress', 'Enchantress\'s Presence', 'Mesa Enchantress', 'Verduran Enchantress', 'Satyr Enchanter', 'Eidolon of Blossoms',
      'Destiny Spinner', 'Sterling Grove', 'Jukai Naturalist', 'Herald of the Pantheon', 'Starfield Mystic', 'Sanctum Weaver',
      'Setessan Champion', 'Archon of Sun\'s Grace', 'Doomwake Giant', 'Grim Guardian', 'Ajani\'s Chosen',
      'Utopia Sprawl', 'Wild Growth', 'Fertile Ground', 'Mirari\'s Wake', 'Sigil of the Empty Throne', 'Shark Typhoon', 'Smothering Tithe', 'Rhystic Study', 'Oubliette', 'Grasp of Fate', 'Seal of Cleansing', 'Seal of Primordium',
    ],
  },

  // 12. Equipment/Voltron
  {
    key: 'pkg-equipment-voltron',
    name: 'Equipment/Voltron',
    description: 'Equipment, Auras, protection, evasion, and combat-damage payoffs.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'equipment', 'voltron'],
    cards: [
      'Stoneforge Mystic', 'Steelshaper\'s Gift', 'Open the Armory', 'Puresteel Paladin', 'Sram, Senior Edificer', 'Danitha Capashen, Paragon', 'Fighter Class',
      'Sword of Fire and Ice', 'Sword of Feast and Famine', 'Sword of Light and Shadow', 'Sword of Forge and Frontier', 'Umezawa\'s Jitte', 'Batterskull', 'Kaldra Compleat', 'Shadowspear', 'Skullclamp', 'Lightning Greaves', 'Swiftfoot Boots', 'Colossus Hammer', 'Commander\'s Plate', 'Hammer of Nazahn',
      'Rancor', 'Ethereal Armor', 'All That Glitters', 'Daybreak Coronet', 'Spirit Mantle', 'Shield of the Oversoul',
      'Invisible Stalker', 'Slippery Bogle', 'Geist of Saint Traft', 'Sigarda, Host of Herons', 'Light-Paws, Emperor\'s Voice', 'Halvar, God of Battle // Sword of the Realms',
    ],
  },

  // 13. Treasure
  {
    key: 'pkg-treasure',
    name: 'Treasure',
    description: 'Treasure generation + artifact/sacrifice payoffs + big mana.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'treasure', 'artifacts'],
    cards: [
      'Ragavan, Nimble Pilferer', 'Dockside Extortionist', 'Smothering Tithe', 'Old Gnawbone', 'Ancient Copper Dragon', 'Tireless Provisioner', 'Prosper, Tome-Bound', 'Professional Face-Breaker', 'Lotho, Corrupt Shirriff', 'Fable of the Mirror-Breaker // Reflection of Kiki-Jiki', 'Deadly Dispute', 'Big Score', 'Unexpected Windfall', 'Strike It Rich',
      'Mayhem Devil', 'Mirkwood Bats', 'Marionette Master', 'Marionette Apprentice', 'Disciple of the Vault', 'Nadier\'s Nightblade', 'Reckless Fireweaver', 'Agent of the Iron Throne', 'Cyberdrive Awakener',
      'Korvold, Fae-Cursed King', 'Magda, Brazen Outlaw', 'Jolene, the Plunder Queen', 'Revel in Riches', 'Goldspan Dragon', 'Brass\'s Bounty', 'Bootleggers\' Stash', 'Academy Manufactor',
    ],
  },

  // 14. Graveyard Value
  {
    key: 'pkg-graveyard-value',
    name: 'Graveyard Value',
    description: 'Self-mill, surveil, recursion, flashback, escape, delirium-style payoffs.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'graveyard'],
    cards: [
      'Stitcher\'s Supplier', 'Hedron Crab', 'Satyr Wayfinder', 'Grisly Salvage', 'Otherworldly Gaze', 'Consider', 'Curate',
      'Uro, Titan of Nature\'s Wrath', 'Kroxa, Titan of Death\'s Hunger', 'Underworld Breach', 'Dreadhorde Arcanist', 'Six', 'Life from the Loam', 'Unburial Rites', 'Deep Analysis', 'Lingering Souls', 'Faithless Looting', 'Echo of Eons',
      'Dragon\'s Rage Channeler', 'Unholy Heat', 'Tarmogoyf', 'Traverse the Ulvenwald', 'Grim Flayer', 'Nethergoyf', 'Murktide Regent', 'Hogaak, Arisen Necropolis', 'Nemesis Phoenix', 'Tombstalker', 'Dig Through Time', 'Treasure Cruise',
    ],
  },

  // 15. Stax/Taxes
  {
    key: 'pkg-stax-taxes',
    name: 'Stax/Taxes',
    description: 'Effects that restrict actions, increase costs, or slow opponents while your deck breaks parity.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'stax'],
    cards: [
      'Thalia, Guardian of Thraben', 'Thalia, Heretic Cathar', 'Grand Arbiter Augustin IV', 'Dovin, Hand of Control', 'Vryn Wingmare', 'Glowrider', 'Archon of Emeria', 'Deafening Silence', 'Eidolon of Rhetoric', 'Rule of Law',
      'Smokestack', 'Tangle Wire', 'Winter Orb', 'Static Orb', 'Trinisphere', 'Sphere of Resistance', 'Thorn of Amethyst', 'Lodestone Golem', 'Chalice of the Void', 'Null Rod', 'Collector Ouphe', 'Cursed Totem', 'Torpor Orb', 'Hushbringer',
      'Braids, Cabal Minion', 'Opposition', 'Kismet', 'Stasis', 'Armageddon', 'Ravages of War', 'Cataclysm',
    ],
  },

  // 16. Counters/Permission
  {
    key: 'pkg-counters-permission',
    name: 'Counters/Permission',
    description: 'Counterspells, protection, bounce, and instant-speed interaction.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'control', 'permission'],
    cards: [
      'Counterspell', 'Mana Drain', 'Force of Will', 'Force of Negation', 'Fierce Guardianship', 'Pact of Negation', 'Swan Song', 'An Offer You Can\'t Refuse', 'Flusterstorm', 'Spell Pierce', 'Mana Leak', 'Remand', 'Cryptic Command', 'Archmage\'s Charm', 'Memory Deluge',
      'Teferi\'s Protection', 'Heroic Intervention', 'Flawless Maneuver', 'Deflecting Swat', 'Boros Charm', 'Clever Concealment',
      'Cyclonic Rift', 'Brazen Borrower // Petty Theft', 'Snap', 'Unsubstantiate', 'Aether Channeler', 'Vapor Snag', 'Into the Roil',
    ],
  },

  // 17. Discard
  {
    key: 'pkg-discard',
    name: 'Discard',
    description: 'Hand attack + repeatable discard + payoffs for opponents discarding or being empty-handed.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'discard'],
    cards: [
      'Thoughtseize', 'Inquisition of Kozilek', 'Duress', 'Cabal Therapy', 'Grief', 'Hypnotic Specter', 'Tourach, Dread Cantor', 'Pilfer', 'Dreams of Steel and Oil',
      'Liliana of the Veil', 'Liliana, Waker of the Dead', 'Rankle, Master of Pranks', 'Kroxa, Titan of Death\'s Hunger', 'Hopeless Nightmare', 'Bottomless Pit', 'Necrogen Mists', 'Oppression', 'Mind Rake',
      'Megrim', 'Liliana\'s Caress', 'Raiders\' Wake', 'Waste Not', 'The Rack', 'Shrieking Affliction', 'Tinybones, Trinket Thief', 'Geth\'s Grimoire', 'Tergrid, God of Fright // Tergrid\'s Lantern', 'Davriel, Rogue Shadowmage',
    ],
  },

  // 18. Tribal/Typal
  {
    key: 'pkg-tribal-typal',
    name: 'Tribal/Typal',
    description: 'Concentrated creature type plus lords, cost reducers, tutors, and type-specific payoffs.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'tribal'],
    cards: [
      'Cavern of Souls', 'Unclaimed Territory', 'Secluded Courtyard', 'Path of Ancestry', 'Mutavault',
      'Metallic Mimic', 'Adaptive Automaton', 'Roaming Throne', 'Realmwalker', 'Morophon, the Boundless', 'Mirror Entity', 'Taurean Mauler', 'Changeling Outcast',
      'Door of Destinies', 'Coat of Arms', 'Vanquisher\'s Banner', 'Herald\'s Horn', 'Urza\'s Incubator', 'Shared Animosity', 'Kindred Discovery', 'Pillar of Origins', 'Pyre of Heroes',
      'Elvish Archdruid', 'Lord of Atlantis', 'Goblin King', 'Master of the Pearl Trident', 'Cemetery Gatekeeper', 'Leaf-Crowned Visionary', 'Rundvelt Hordemaster', 'Vodalian Hexcatcher',
    ],
  },

  // 19. Big Mana/Ramp
  {
    key: 'pkg-big-mana-ramp',
    name: 'Big Mana/Ramp',
    description: 'Mana dorks, rocks, land ramp, doublers, and huge payoff spells.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'ramp'],
    cards: [
      'Birds of Paradise', 'Noble Hierarch', 'Ignoble Hierarch', 'Delighted Halfling', 'Llanowar Elves', 'Elvish Mystic', 'Fyndhorn Elves', 'Arbor Elf', 'Priest of Titania', 'Selvala, Heart of the Wilds', 'Bloom Tender',
      'Sol Ring', 'Mana Vault', 'Grim Monolith', 'Basalt Monolith', 'Thran Dynamo', 'Gilded Lotus', 'The Great Henge',
      'Cultivate', 'Kodama\'s Reach', 'Three Visits', 'Nature\'s Lore', 'Farseek', 'Skyshroud Claim', 'Hour of Promise',
      'Mana Reflection', 'Zendikar Resurgent', 'Nyxbloom Ancient', 'Wilderness Reclamation', 'Vorinclex, Voice of Hunger', 'Kinnan, Bonder Prodigy',
      'Craterhoof Behemoth', 'Emrakul, the Aeons Torn', 'Emrakul, the Promised End', 'Ulamog, the Ceaseless Hunger', 'Ulamog, the Infinite Gyre', 'Kozilek, Butcher of Truth', 'Apex Devastator', 'Portal to Phyrexia',
    ],
  },

  // 20. Combat/Extra Combats
  {
    key: 'pkg-combat-extra-combats',
    name: 'Combat/Extra Combats',
    description: 'Haste, attack triggers, combat-damage triggers, extra combat phases, and untapping attackers.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies', 'combat'],
    cards: [
      'Bloodthirster', 'Aurelia, the Warleader', 'Moraug, Fury of Akoum', 'Combat Celebrant', 'Karlach, Fury of Avernus', 'Port Razer', 'Scourge of the Throne', 'Gorgon Flail',
      'Relentless Assault', 'Aggravated Assault', 'World at War', 'Fury of the Horde', 'Savage Beating', 'Waves of Aggression', 'Seize the Day',
      'Fervor', 'Hammer of Purphoros', 'Mass Hysteria', 'Swiftfoot Boots', 'Lightning Greaves', 'Rhythm of the Wild', 'Samut, Voice of Dissent',
      'Ragavan, Nimble Pilferer', 'Laelia, the Blade Reforged', 'Professional Face-Breaker', 'Krenko, Tin Street Kingpin', 'Geist of Saint Traft', 'Hero of Bladehold', 'Adeline, Resplendent Cathar', 'Ilharg, the Raze-Boar', 'Etali, Primal Storm', 'Gisela, Blade of Goldnight',
    ],
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Return one scryfallId per canonical name (newest cached printing). */
async function resolveCards(names) {
  const rows = await db.cardCache.findMany({
    where: { name: { in: names } },
    select: { scryfallId: true, name: true },
    orderBy: { updatedAt: 'desc' },
  });

  const seen = new Set();
  const map = new Map();
  for (const row of rows) {
    if (!seen.has(row.name)) {
      seen.add(row.name);
      map.set(row.name, row.scryfallId);
    }
  }
  return map;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

console.log('Seeding packages…\n');

for (const pkg of PACKAGES) {
  process.stdout.write(`  ${pkg.name} — `);

  const cardMap = await resolveCards(pkg.cards);

  const missing = pkg.cards.filter(n => !cardMap.has(n));
  if (missing.length) {
    process.stdout.write(`⚠  missing: ${missing.join(', ')}  `);
  }

  const resolved = pkg.cards
    .filter(n => cardMap.has(n))
    .map((name, idx) => ({ name, scryfallId: cardMap.get(name), position: idx }));

  // Find or create the CardList keyed by generatorKey
  let list = await db.cardList.findFirst({ where: { generatorKey: pkg.key } });
  if (!list) {
    list = await db.cardList.create({
      data: {
        name:         pkg.name,
        description:  pkg.description,
        folder:       pkg.folder,
        group:        pkg.group ?? null,
        tags:         pkg.tags ?? [],
        source:       'manual',
        generatorKey: pkg.key,
        listType:     'package',
        visibility:   'PUBLIC',
      },
    });
  } else {
    list = await db.cardList.update({
      where: { id: list.id },
      data: {
        name:        pkg.name,
        description: pkg.description,
        folder:      pkg.folder,
        group:       pkg.group ?? null,
        tags:        pkg.tags ?? [],
        listType:    'package',
        visibility:  'PUBLIC',
        updatedAt:   new Date(),
      },
    });
  }

  // Replace cards
  await db.cardListItem.deleteMany({ where: { listId: list.id } });
  if (resolved.length > 0) {
    await db.cardListItem.createMany({
      data: resolved.map(c => ({
        listId:     list.id,
        scryfallId: c.scryfallId,
        name:       c.name,
        position:   c.position,
      })),
    });
  }

  console.log(`${resolved.length}/${pkg.cards.length} cards`);
}

console.log('\n✓ Done.');
await db.$disconnect();
