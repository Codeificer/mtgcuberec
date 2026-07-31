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
  // ARCHETYPE STRATEGY PACKAGES
  // ════════════════════════════════════════════════════════════════════════

  {
    key: 'pkg-strategy-aggro',
    name: 'Aggro Package',
    description: 'Low-curve aggressive creatures and pump spells that support the Aggro draft strategy. 1–2 CMC threats, haste, evasion, and pump.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Goblin Guide', 'Monastery Swiftspear', 'Isamaru, Hound of Konda', 'Savannah Lions',
      'Kytheon, Hero of Akros // Gideon, Battle-Forged', 'Zurgo Bellstriker',
      'Bloodsoaked Champion', 'Gravecrawler',
      'Champion of the Parish', 'Thalia, Guardian of Thraben', 'Fleecemane Lion',
      'Eidolon of the Great Revel', 'Goblin Rabblemaster', 'Earthshaker Khenra',
      'Adanto Vanguard', 'Worthy Knight',
      'Honor of the Pure', 'Glorious Anthem', 'Gideon, Ally of Zendikar',
      'Intangible Virtue', 'Toolcraft Exemplar', 'Experiment One',
    ],
  },
  {
    key: 'pkg-strategy-burn',
    name: 'Burn Package',
    description: 'Direct-damage spells and hasty red threats that support the Burn draft strategy. Deal 20 as fast as possible.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Lightning Bolt', 'Chain Lightning', 'Lava Spike', 'Rift Bolt', 'Shard Volley',
      'Light Up the Stage', 'Skullcrack', 'Searing Blaze', 'Searing Blood',
      'Exquisite Firecraft', 'Flames of the Blood Hand',
      'Goblin Guide', 'Monastery Swiftspear', 'Eidolon of the Great Revel',
      'Hellspark Elemental', 'Ball Lightning', 'Hellrider', 'Vexing Devil',
      'Fireblast', 'Skewer the Critics', 'Wizard\'s Lightning',
    ],
  },
  {
    key: 'pkg-strategy-control',
    name: 'Control Package',
    description: 'Counterspells, removal, card draw, and late-game finishers for the Control draft strategy.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Counterspell', 'Mana Drain', 'Force of Will', 'Force of Negation',
      'Cryptic Command', 'Archmage\'s Charm', 'Absorb', 'Render Silent',
      'Swords to Plowshares', 'Path to Exile', 'Vindicate', 'Damn',
      'Wrath of God', 'Supreme Verdict', 'Toxic Deluge',
      'Brainstorm', 'Ponder', 'Preordain', 'Fact or Fiction', 'Dig Through Time',
      'Jace, the Mind Sculptor', 'Teferi, Hero of Dominaria', 'Shark Typhoon', 'Torrential Gearhulk',
    ],
  },
  {
    key: 'pkg-strategy-combo',
    name: 'Combo Package',
    description: 'Tutors, draw engines, and mana accelerants for the Combo draft strategy. Includes classic two-card win conditions.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Demonic Tutor', 'Vampiric Tutor', 'Imperial Seal', 'Mystical Tutor',
      'Enlightened Tutor', 'Worldly Tutor',
      'Necropotence', 'Rhystic Study', 'Mystic Remora', 'Ad Nauseam',
      'Dark Ritual', 'Cabal Ritual', 'Rite of Flame', 'Seething Song',
      'Lion\'s Eye Diamond', 'Mana Vault', 'Grim Monolith',
      'Splinter Twin', 'Deceiver Exarch', 'Pestermite',
      'Isochron Scepter', 'Dramatic Reversal', 'Thassa\'s Oracle', 'Tainted Pact',
    ],
  },
  {
    key: 'pkg-strategy-midrange',
    name: 'Midrange Package',
    description: 'Efficient 3–4 CMC threats backed by removal and card advantage for the Midrange draft strategy.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Tarmogoyf', 'Tireless Tracker', 'Knight of the Reliquary', 'Siege Rhino',
      'Questing Beast', 'Brushfire Elemental', 'Glorybringer', 'Hazoret the Fervent',
      'Fatal Push', 'Lightning Bolt', 'Abrupt Decay', 'Assassin\'s Trophy',
      'Kolaghan\'s Command', 'Thoughtseize', 'Inquisition of Kozilek',
      'Bloodbraid Elf', 'Collected Company', 'Seasoned Dungeoneer',
      'Liliana of the Veil', 'Wrenn and Six',
      'Birds of Paradise', 'Noble Hierarch',
    ],
  },
  {
    key: 'pkg-strategy-tempo',
    name: 'Tempo Package',
    description: '2–3 CMC threats with counterspells and bounce to support the Tempo draft strategy. Stay one step ahead.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Delver of Secrets // Insectile Aberration', 'Snapcaster Mage', 'Vendilion Clique',
      'Sprite Dragon', 'Young Pyromancer', 'Monastery Swiftspear', 'Stormchaser Mage',
      'Counterspell', 'Spell Pierce', 'Mana Leak', 'Remand', 'Daze', 'Flusterstorm',
      'Vapor Snag', 'Unsummon', 'Izzet Charm', 'Fire // Ice',
      'Brainstorm', 'Ponder', 'Gitaxian Probe',
    ],
  },
  {
    key: 'pkg-strategy-ramp',
    name: 'Ramp Package',
    description: 'Land-search spells and mana accelerants that enable the Ramp draft strategy. Build to massive finishers.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Cultivate', 'Kodama\'s Reach', 'Farseek', 'Nature\'s Lore', 'Three Visits',
      'Rampant Growth', 'Explore', 'Search for Tomorrow',
      'Birds of Paradise', 'Noble Hierarch', 'Selvala, Heart of the Wilds',
      'Llanowar Elves', 'Elvish Mystic', 'Fyndhorn Elves', 'Arbor Elf',
      'Primeval Titan', 'Avenger of Zendikar', 'Craterhoof Behemoth',
      'Ulamog, the Ceaseless Hunger', 'Emrakul, the Promised End',
      'Oracle of Mul Daya', 'Azusa, Lost but Seeking',
    ],
  },
  {
    key: 'pkg-strategy-reanimator',
    name: 'Reanimator Package',
    description: 'Discard outlets, self-mill, and reanimation spells for the Reanimator draft strategy. Put fatties directly into play.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Reanimate', 'Animate Dead', 'Dance of the Dead', 'Necromancy',
      'Exhume', 'Unburial Rites', 'Persist', 'Resurrection',
      'Entomb', 'Faithless Looting', 'Thrill of Possibility', 'Buried Alive',
      'Fauna Shaman', 'Survival of the Fittest',
      'Griselbrand', 'Careful Study', 'Frantic Search',
      'Elesh Norn, Grand Cenobite', 'Iona, Shield of Emeria',
      'Jin-Gitaxias, Core Augur', 'Tidespout Tyrant', 'Sundering Titan',
    ],
  },
  {
    key: 'pkg-strategy-stompy',
    name: 'Stompy Package',
    description: 'Cheap oversized green creatures and pump for the Stompy draft strategy. Curve tops at 3, wins by turn 4.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Llanowar Elves', 'Elvish Mystic', 'Experiment One', 'Pelt Collector',
      'Strangleroot Geist', 'Avatar of the Resolute', 'Vinelasher Kudzu',
      'Steel Leaf Champion', 'Kalonian Tusker',
      'Leatherback Baloth', 'Predator Ooze', 'Dungrove Elder', 'Territorial Allosaurus',
      'Aspect of Hydra', 'Vines of Vastwood', 'Rancor', 'Groundswell', 'Mutagenic Growth',
      'Skarrgan Pit-Skulk', 'Treetop Village',
    ],
  },
  {
    key: 'pkg-strategy-tribal',
    name: 'Tribal Package',
    description: 'Lords, anthems, and tribal synergy pieces for the Tribal draft strategy. Works across any dominant creature type.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Shared Animosity', 'Door of Destinies', 'Coat of Arms', 'Vanquisher\'s Banner',
      'Kindred Discovery', 'Herald\'s Horn',
      'Cavern of Souls', 'Unclaimed Territory', 'Secluded Courtyard', 'Path of Ancestry',
      'Mothdust Changeling', 'Turtleshell Changeling', 'Changeling Outcast',
      'Mirror Entity', 'Shapesharer',
      'Lord of Atlantis', 'Master of the Pearl Trident', 'Goblin King',
      'Cemetery Gatekeeper', 'Elvish Archdruid', 'Zombie Master', 'Knight Exemplar',
    ],
  },
  {
    key: 'pkg-strategy-voltron',
    name: 'Voltron Package',
    description: 'Auras, Equipment, and evasive creatures for the Voltron draft strategy. Suit up one creature and go to town.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Sword of Fire and Ice', 'Sword of Feast and Famine', 'Sword of Light and Shadow',
      'Umezawa\'s Jitte', 'Batterskull', 'Skullclamp', 'Lightning Greaves', 'Swiftfoot Boots',
      'Ethereal Armor', 'All That Glitters', 'Rancor', 'Armadillo Cloak',
      'Daybreak Coronet', 'Eldrazi Conscription',
      'Invisible Stalker', 'Slippery Bogle', 'Kor Spiritdancer', 'Sram, Senior Edificer',
      'Valduk, Keeper of the Flame',
      'Stoneforge Mystic', 'Steelshaper\'s Gift',
    ],
  },
  {
    key: 'pkg-strategy-aristocrats',
    name: 'Aristocrats Package',
    description: 'Sacrifice outlets, death triggers, and recursive creatures for the Aristocrats draft strategy.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Viscera Seer', 'Carrion Feeder', 'Altar of Dementia', 'Phyrexian Altar',
      'Ashnod\'s Altar', 'Skullclamp',
      'Zulaport Cutthroat', 'Blood Artist', 'Falkenrath Noble', 'Poison-Tip Archer',
      'Cruel Celebrant',
      'Lingering Souls', 'Bitterblossom', 'Ophiomancer', 'Nether Traitor',
      'Gravecrawler', 'Bloodghast', 'Reassembling Skeleton', 'Relentless Dead',
      'Midnight Reaper', 'Mayhem Devil',
    ],
  },
  {
    key: 'pkg-strategy-pillow-fort',
    name: 'Pillow Fort Package',
    description: 'Tax effects, deterrents, and prison enchantments for the Pillow Fort draft strategy. Make attacking into you impossible.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Ghostly Prison', 'Propaganda', 'Sphere of Safety', 'Collective Restraint',
      'Crawlspace', 'Silent Arbiter',
      'Rhystic Study', 'Thalia, Guardian of Thraben', 'Thorn of Amethyst',
      'Lodestone Golem', 'Trinisphere',
      'Ensnaring Bridge', 'Meekstone', 'Glacial Chasm', 'Maze of Ith', 'Teferi\'s Moat',
      'Oloro, Ageless Ascetic', 'Aetherflux Reservoir', 'Exquisite Blood',
      'Approach of the Second Sun', 'Felidar Sovereign', 'Platinum Angel',
    ],
  },
  {
    key: 'pkg-strategy-superfriends',
    name: 'Superfriends Package',
    description: 'Planeswalkers, proliferate effects, and protection spells for the Superfriends draft strategy.',
    folder: 'packages/strategies',
    group: 'Strategies',
    tags: ['strategies'],
    cards: [
      'Jace, the Mind Sculptor', 'Liliana of the Veil', 'Teferi, Hero of Dominaria',
      'Elspeth, Knight-Errant', 'Garruk Wildspeaker', 'Nicol Bolas, Planeswalker',
      'Karn Liberated', 'Ugin, the Spirit Dragon', 'Vraska, Golgari Queen', 'Ajani Vengeant',
      'Atraxa, Praetors\' Voice', 'Inexorable Tide', 'Contagion Engine',
      'Thrummingbird', 'Tezzeret\'s Gambit', 'Flux Channeler',
      'Ghostly Prison', 'Crawlspace', 'Fog Bank',
      'Doubling Season', 'The Elderspell',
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
