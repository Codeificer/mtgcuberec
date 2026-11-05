#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(scriptDirectory, "..");
const require = createRequire(import.meta.url);

function loadEnvironmentFile(filePath, override = false) {
  if (!fs.existsSync(filePath)) return;
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator < 1) continue;
    const key = line.slice(0, separator).trim();
    if (!override && process.env[key] !== undefined) continue;
    let value = line.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadEnvironmentFile(path.join(workspaceRoot, "apps/mtg-api/.env"), true);
loadEnvironmentFile(path.join(workspaceRoot, ".env"));

const { getMtgDb } = require("../packages/mtg-db/dist");
const db = getMtgDb();

const CORE_STRATEGY_KEY = "replacement-core-taxonomy-v1";
const DRY_RUN = process.argv.includes("--dry-run");
const QUEUE_PREPARATION = !process.argv.includes("--skip-prepare");

function typalSuiteDefinition({
  slug,
  type,
  label,
  deckName,
  deckCards,
  cases,
}) {
  return {
    slug: `typal-density-${slug}`,
    name: `Core Taxonomy v1 — Typal Density — ${label}`,
    modifierKey: "modifier-typal-density-v1",
    deckName,
    description: `Tests replacing off-type and weaker ${label} cards with stronger ${label} options.`,
    expectedChange: "improved",
    expectedChangeReason: `The candidate supports the ${label} typal plan and should gain rank while off-type cards are excluded.`,
    modifierConfig: {
      targetCreatureTypes: [type],
      minimumContextCount: 2,
      hardExcludeOffType: true,
    },
    deckCards,
    cases,
  };
}

function focusedModifierSuiteDefinition({
  family,
  slug,
  label,
  modifierKey,
  modifierConfig,
  deckName,
  description,
  deckCards,
  cases,
  expectedChange = "improved",
  expectedChangeReason,
}) {
  return {
    slug: `${family}-${slug}`,
    name: `Core Taxonomy v1 — ${label}`,
    modifierKey,
    modifierConfig,
    deckName,
    description,
    deckCards,
    cases,
    expectedChange,
    expectedChangeReason,
  };
}

function manaCurveSuiteDefinition({
  slug,
  label,
  deckName,
  deckCards,
  targetCurve,
  cases,
}) {
  return {
    slug: `mana-curve-fit-${slug}`,
    name: `Core Taxonomy v1 — Mana Curve Fit — ${label}`,
    modifierKey: "modifier-mana-curve-fit-v1",
    deckName,
    description: `Tests replacements against an explicit ${label.toLowerCase()} mana-curve target.`,
    expectedChange: "improved",
    expectedChangeReason: `The candidate fills an underrepresented ${label.toLowerCase()} curve slot and should gain rank.`,
    modifierConfig: {
      targetMode: "EXPLICIT",
      targetCurve,
      minimumBaseScoreForBonus: 0,
    },
    deckCards,
    cases,
  };
}

function budgetSuiteDefinition({
  slug,
  label,
  deckName,
  deckCards,
  priceOverridesUsd,
  cases,
}) {
  const pricedCases = cases.map(
    ([source, candidate, expectedLabel, expectedChange, expectedReason]) => {
      const sourcePrice = priceOverridesUsd[source];
      const candidatePrice = priceOverridesUsd[candidate];
      const savings = sourcePrice - candidatePrice;
      const inferredChange =
        savings > 0 ? "improved" : savings < 0 ? "regressed" : "unchanged";
      const direction = savings >= 0 ? "cheaper" : "more expensive";
      const reason = `${candidate} is $${Math.abs(savings).toFixed(2)} ${direction} than ${source} in this deterministic price fixture.`;
      return [
        source,
        candidate,
        expectedLabel,
        expectedChange ?? inferredChange,
        expectedReason ?? reason,
      ];
    },
  );
  return {
    slug: `budget-efficiency-${slug}`,
    name: `Core Taxonomy v1 — Budget Efficiency — ${label}`,
    modifierKey: "modifier-budget-efficiency-v1",
    deckName,
    description: `Tests deterministic budget replacements for ${label.toLowerCase()}.`,
    expectedChange: "improved",
    expectedChangeReason:
      "The candidate is the less expensive functional option and should gain rank.",
    modifierConfig: {
      savingsScaleUsd: 20,
      minimumBaseScoreForBonus: 0,
      maximumAdjustment: 15,
      missingPricePolicy: "NEUTRAL",
      priceOverridesUsd,
    },
    deckCards,
    cases: pricedCases,
  };
}

const COLOR_ORDER = ["W", "U", "B", "R", "G"];
const COLOR_NAMES = {
  W: "White",
  U: "Blue",
  B: "Black",
  R: "Red",
  G: "Green",
};
const COLOR_BASICS = {
  W: "Plains",
  U: "Island",
  B: "Swamp",
  R: "Mountain",
  G: "Forest",
};
const COLOR_ROLES = {
  W: [
    "Silvercoat Lion",
    "Swords to Plowshares",
    "Inspiring Overseer",
    "Disenchant",
  ],
  U: ["Coral Eel", "Pongify", "Divination", "Cancel"],
  B: ["Walking Corpse", "Murder", "Sign in Blood", "Doom Blade"],
  R: ["Goblin Piker", "Shock", "Faithless Looting", "Open Fire"],
  G: ["Runeclaw Bear", "Beast Within", "Harmonize", "Naturalize"],
};
const COLOR_SYNERGY_CARDS = {
  W: ["Soul Warden", "Raise the Alarm", "Banishing Light"],
  U: ["Merfolk Looter", "Thought Scour", "Counterspell"],
  B: ["Reanimate", "Raise Dead", "Blood Artist"],
  R: ["Lightning Bolt", "Goblin Bombardment", "Fling"],
  G: ["Cultivate", "Llanowar Elves", "Colossal Dreadmaw"],
};

const COLOR_ARCHETYPE_NAMES = {
  WU: "Flying Tempo",
  WB: "Lifegain Sacrifice",
  WR: "Token Aggro",
  WG: "Creature Counters",
  UB: "Mill Reanimation",
  UR: "Spells Tempo",
  UG: "Ramp and Draw",
  BR: "Sacrifice Burn",
  BG: "Graveyard Value",
  RG: "Ramp into Large Threats",
};

function colorCombinations(minimumSize = 2, maximumSize = 5) {
  const combinations = [];
  const visit = (start, selected, size) => {
    if (selected.length === size) {
      combinations.push([...selected]);
      return;
    }
    for (let index = start; index < COLOR_ORDER.length; index++) {
      selected.push(COLOR_ORDER[index]);
      visit(index + 1, selected, size);
      selected.pop();
    }
  };
  for (let size = minimumSize; size <= maximumSize; size++) {
    visit(0, [], size);
  }
  return combinations;
}

function colorArchetypeLabel(colors, alternateLabel) {
  if (alternateLabel) return alternateLabel;
  const key = colors.join("");
  if (COLOR_ARCHETYPE_NAMES[key]) return COLOR_ARCHETYPE_NAMES[key];
  const themes = colors.map(
    (color) =>
      ({
        W: "tokens and protection",
        U: "selection and tempo",
        B: "graveyard recursion",
        R: "damage and pressure",
        G: "ramp and large creatures",
      })[color],
  );
  return themes.join(" / ");
}

function colorBalanceSuiteDefinition(colors, options = {}) {
  const key = colors.join("");
  const dominantColor = options.dominantColor ?? colors[0];
  const partnerColors = colors.filter((color) => color !== dominantColor);
  const archetype = colorArchetypeLabel(colors, options.archetype);
  const suffix = options.suffix ? `-${options.suffix}` : "";
  const targetShares = Object.fromEntries(
    colors.map((color) => [color, Number((1 / colors.length).toFixed(4))]),
  );
  const cases = COLOR_ROLES[dominantColor].map((source, index) => {
    const targetColor = partnerColors[index % partnerColors.length];
    const candidate = COLOR_ROLES[targetColor][index];
    return [
      source,
      candidate,
      "strict_contextual",
      "improved",
      `${candidate} preserves the tested role while moving this ${key} ${archetype.toLowerCase()} deck from overrepresented ${COLOR_NAMES[dominantColor]} toward underrepresented ${COLOR_NAMES[targetColor]}.`,
    ];
  });
  const deckCards = [
    [COLOR_BASICS[dominantColor], 12],
    ...partnerColors.map((color) => [COLOR_BASICS[color], 4]),
    ...COLOR_ROLES[dominantColor].map((name) => [name, 3]),
    ...colors.flatMap((color) =>
      COLOR_SYNERGY_CARDS[color].map((name) => [
        name,
        color === dominantColor ? 2 : 1,
      ]),
    ),
  ];

  return {
    slug: `color-balance-${key.toLowerCase()}${suffix}`,
    name:
      key === "WUBRG" && !options.suffix
        ? "Core Taxonomy v1 — Color Balance"
        : `Core Taxonomy v1 — Color Balance — ${key} ${archetype}`,
    modifierKey: "modifier-color-balance-v1",
    deckName: `${key} ${archetype} — ${COLOR_NAMES[dominantColor]} Heavy`,
    description: `Tests an intentionally ${COLOR_NAMES[dominantColor].toLowerCase()}-heavy ${key} deck whose ${archetype.toLowerCase()} plan becomes stronger when its other colors receive role-preserving support.`,
    expectedChange: "improved",
    expectedChangeReason:
      "The candidate preserves the card's job while improving the intended multicolor balance and synergy plan.",
    modifierConfig: {
      targetShares,
      includeColorless: false,
      pointsPerBalanceImprovement: 8,
      minimumBaseScoreForBonus: 0,
      maximumAdjustment: 20,
    },
    deckCards,
    cases,
  };
}

const COLOR_BALANCE_ALTERNATES = [
  {
    colors: ["R", "G"],
    suffix: "land-ramp",
    archetype: "Land Ramp into Red Finishers",
    dominantColor: "R",
  },
  {
    colors: ["U", "B"],
    suffix: "mill-reanimate",
    archetype: "Mill then Black Reanimation",
    dominantColor: "U",
  },
  {
    colors: ["W", "U"],
    suffix: "blink",
    archetype: "Blink and Flying Value",
    dominantColor: "W",
  },
  {
    colors: ["B", "R"],
    suffix: "aristocrats",
    archetype: "Sacrifice and Death Triggers",
    dominantColor: "B",
  },
  {
    colors: ["W", "G"],
    suffix: "tokens",
    archetype: "Tokens and Creature Counters",
    dominantColor: "W",
  },
  {
    colors: ["U", "R"],
    suffix: "prowess",
    archetype: "Cheap Spells and Tempo",
    dominantColor: "U",
  },
];

const COLOR_BALANCE_SUITE_DEFINITIONS = [
  ...colorCombinations().map((colors) => colorBalanceSuiteDefinition(colors)),
  ...COLOR_BALANCE_ALTERNATES.map(({ colors, ...options }) =>
    colorBalanceSuiteDefinition(colors, options),
  ),
];

const UPGRADE_CATEGORY_SPECS = [
  {
    slug: "mana-rocks",
    label: "Mana Rocks",
    pairs: [
      ["Sol Ring", "Mana Crypt", "near_strict"],
      ["Arcane Signet", "Jeweled Lotus", "tradeoff"],
      ["Mind Stone", "Chrome Mox", "tradeoff"],
      ["Fellwar Stone", "Mox Diamond", "tradeoff"],
    ],
  },
  {
    slug: "tutors",
    label: "Tutors",
    pairs: [
      ["Diabolic Tutor", "Vampiric Tutor", "strict_contextual"],
      ["Diabolic Tutor", "Demonic Tutor", "strict_contextual"],
      ["Open the Armory", "Enlightened Tutor", "tradeoff"],
      ["Shared Summons", "Worldly Tutor", "tradeoff"],
    ],
  },
  {
    slug: "countermagic",
    label: "Countermagic",
    pairs: [
      ["Counterspell", "Force of Will", "near_strict"],
      ["Mana Leak", "Mana Drain", "near_strict"],
      ["Negate", "Fierce Guardianship", "tradeoff"],
      ["Cancel", "Pact of Negation", "tradeoff"],
    ],
  },
  {
    slug: "card-draw",
    label: "Card Draw",
    pairs: [
      ["Mystic Remora", "Rhystic Study", "near_strict"],
      ["Phyrexian Arena", "The One Ring", "tradeoff"],
      ["Windfall", "Wheel of Fortune", "near_strict"],
      ["Time Reversal", "Timetwister", "tradeoff"],
    ],
  },
  {
    slug: "board-wipes",
    label: "Board Wipes",
    pairs: [
      ["Damnation", "The Abyss", "tradeoff"],
      ["Languish", "Toxic Deluge", "tradeoff"],
      ["Evacuation", "Cyclonic Rift", "tradeoff"],
      ["Day of Judgment", "Wrath of God", "strict"],
    ],
  },
  {
    slug: "interaction",
    label: "Interaction",
    pairs: [
      ["Murder", "Deadly Rollick", "tradeoff"],
      ["Naturalize", "Force of Vigor", "tradeoff"],
      ["Go for the Throat", "Snuff Out", "tradeoff"],
      ["Bolt Bend", "Deflecting Swat", "near_strict"],
    ],
  },
  {
    slug: "ramp",
    label: "Ramp",
    pairs: [
      ["Rampant Growth", "Three Visits", "near_strict"],
      ["Worn Powerstone", "Mana Vault", "tradeoff"],
      ["Basalt Monolith", "Grim Monolith", "near_strict"],
      ["Thran Dynamo", "Gilded Lotus", "tradeoff"],
    ],
  },
  {
    slug: "lands",
    label: "Mana Base",
    pairs: [
      ["Watery Grave", "Underground Sea", "near_strict"],
      ["Shivan Reef", "Scalding Tarn", "tradeoff"],
      ["Temple of the False God", "Ancient Tomb", "tradeoff"],
      ["Exotic Orchard", "Reflecting Pool", "near_strict"],
    ],
  },
  {
    slug: "finishers",
    label: "Creature Finishers",
    pairs: [
      ["Professional Face-Breaker", "Dockside Extortionist", "tradeoff"],
      ["Sphinx of Uthuun", "Consecrated Sphinx", "tradeoff"],
      ["End-Raze Forerunners", "Craterhoof Behemoth", "near_strict"],
      ["Serra Angel", "Avacyn, Angel of Hope", "tradeoff"],
    ],
  },
  {
    slug: "staples",
    label: "Commander Staples",
    pairs: [
      ["Shock", "Play with Fire", "strict"],
      ["Murder", "Hero's Downfall", "strict"],
      ["Cancel", "Dissolve", "strict"],
      ["Naturalize", "Wilt", "strict"],
    ],
  },
];

const BLING_FIRST_RELEASE_YEARS = {
  "Mana Crypt": 1995,
  "Jeweled Lotus": 2020,
  "Chrome Mox": 2003,
  "Mox Diamond": 1998,
  "Vampiric Tutor": 1997,
  "Demonic Tutor": 1993,
  "Enlightened Tutor": 1996,
  "Worldly Tutor": 1997,
  "Force of Will": 1996,
  "Mana Drain": 1994,
  "Fierce Guardianship": 2020,
  "Pact of Negation": 2007,
  "Rhystic Study": 2000,
  "The One Ring": 2023,
  "Wheel of Fortune": 1993,
  Timetwister: 1993,
  "The Abyss": 1994,
  "Toxic Deluge": 2013,
  "Cyclonic Rift": 2012,
  "Wrath of God": 1993,
  "Deadly Rollick": 2020,
  "Force of Vigor": 2019,
  "Snuff Out": 1999,
  "Deflecting Swat": 2020,
  "Three Visits": 1999,
  "Mana Vault": 1993,
  "Grim Monolith": 1999,
  "Gilded Lotus": 2003,
  "Underground Sea": 1993,
  "Scalding Tarn": 2009,
  "Ancient Tomb": 1997,
  "Reflecting Pool": 1997,
  "Dockside Extortionist": 2019,
  "Consecrated Sphinx": 2011,
  "Craterhoof Behemoth": 2012,
  "Avacyn, Angel of Hope": 2012,
  "Play with Fire": 2021,
  "Hero's Downfall": 2013,
  Dissolve: 2013,
  Wilt: 2020,
};

function upgradeSuiteDefinition(spec, mode) {
  const isBling = mode === "bling";
  const priceOverridesUsd = {};
  const releaseYearOverrides = {};
  const availabilityOverrides = {};
  for (const [index, [source, candidate]] of spec.pairs.entries()) {
    priceOverridesUsd[source] ??= 2 + index;
    priceOverridesUsd[candidate] = isBling
      ? 100 + index * 125
      : priceOverridesUsd[source] + index + 1;
    if (isBling) {
      releaseYearOverrides[candidate] = BLING_FIRST_RELEASE_YEARS[candidate];
      availabilityOverrides[candidate] = 0.85 - index * 0.1;
    }
  }
  const cases = spec.pairs.map(([source, candidate, label], index) => {
    const qualityGuardNegativeControl =
      isBling && source === "Windfall" && candidate === "Wheel of Fortune";
    return [
      source,
      candidate,
      label,
      qualityGuardNegativeControl ? "unchanged" : "improved",
      qualityGuardNegativeControl
        ? "Wheel of Fortune has premium, age, and availability appeal, but its base replacement score is below the configured quality floor, so bling must not rescue it."
        : isBling
          ? `${candidate} is a quality-preserving premium option whose real release age and ${(availabilityOverrides[candidate] * 100).toFixed(0)}% fixture availability should add bling value without relying on unobtainable scarcity.`
          : `${candidate} is the stronger ${spec.label.toLowerCase()} option while costing only $${(priceOverridesUsd[candidate] - priceOverridesUsd[source]).toFixed(2)} more in this value fixture.`,
    ];
  });

  return {
    slug: `${mode}-upgrade-${spec.slug}`,
    name: `Core Taxonomy v1 — ${isBling ? "Bling Upgrade" : "Value Upgrade"} — ${spec.label}`,
    modifierKey: isBling
      ? "modifier-bling-upgrade-v1"
      : "modifier-value-upgrade-v1",
    deckName: `${spec.label} ${isBling ? "Collector Showcase" : "Value Upgrade"} Deck`,
    description: isBling
      ? `Tests premium and older ${spec.label.toLowerCase()} upgrades while keeping every fixture above the practical availability floor.`
      : `Tests higher-impact ${spec.label.toLowerCase()} upgrades whose small price premium stays inside a value ceiling.`,
    expectedChange: "improved",
    expectedChangeReason: isBling
      ? "The candidate preserves useful deck quality, adds attainable collector prestige, and should gain rank."
      : "The candidate improves deck quality without a disproportionate price increase and should gain rank.",
    modifierConfig: isBling
      ? {
          minimumBaseScoreForBonus: 40,
          minimumAvailability: 0.35,
          priceScaleUsd: 100,
          ageScaleYears: 15,
          referenceYear: 2026,
          maximumAdjustment: 18,
          scarceCardPenalty: 12,
          priceOverridesUsd,
          releaseYearOverrides,
          availabilityOverrides,
        }
      : {
          maximumPremiumUsd: 10,
          minimumBaseScoreForBonus: 40,
          qualityScale: 45,
          maximumAdjustment: 15,
          overBudgetPenalty: 10,
          priceOverridesUsd,
        },
    deckCards: [
      ...spec.pairs.flatMap(([source, candidate]) => [
        [source, 1],
        [candidate, 1],
      ]),
      ["Plains", 4],
      ["Island", 4],
      ["Swamp", 4],
      ["Mountain", 4],
      ["Forest", 4],
    ],
    cases,
  };
}

const VALUE_UPGRADE_SUITE_DEFINITIONS = UPGRADE_CATEGORY_SPECS.map((spec) =>
  upgradeSuiteDefinition(spec, "value"),
);
const BLING_UPGRADE_SUITE_DEFINITIONS = UPGRADE_CATEGORY_SPECS.map((spec) =>
  upgradeSuiteDefinition(spec, "bling"),
);

const SYNERGY_SUITE_DEFINITIONS = [
  {
    slug: "first-strike-deathtouch",
    label: "First Strike and Deathtouch",
    deckName: "Abzan First-Strike Deathtouch Deck",
    deckCards: [
      ["Plains", 10],
      ["Swamp", 10],
      ["Youthful Knight", 4],
      ["Gifted Aetherborn", 4],
      ["Vampire Nighthawk", 4],
      ["Glissa, the Traitor", 2],
    ],
    cases: [
      ["Youthful Knight", "Glissa, the Traitor", "strict_contextual"],
      ["Wind Drake", "Vampire Nighthawk", "strict_contextual"],
      ["Child of Night", "Gifted Aetherborn", "strict_contextual"],
    ],
  },
  {
    slug: "lifelink-vigilance",
    label: "Lifelink and Vigilance",
    deckName: "Azorius Vigilant Lifegain Deck",
    deckCards: [
      ["Plains", 14],
      ["Island", 6],
      ["Healer's Hawk", 4],
      ["Ajani's Pridemate", 4],
      ["Serra Angel", 4],
      ["Aerial Responder", 4],
    ],
    cases: [
      ["Wind Drake", "Aerial Responder", "strict_contextual"],
      ["Serra Angel", "Lyra Dawnbringer", "strict_contextual"],
      ["Child of Night", "Vampire Nighthawk", "strict_contextual"],
    ],
  },
  {
    slug: "trample-deathtouch",
    label: "Trample and Deathtouch",
    deckName: "Golgari Trample Deathtouch Deck",
    deckCards: [
      ["Forest", 10],
      ["Swamp", 10],
      ["Sedge Scorpion", 4],
      ["Gifted Aetherborn", 4],
      ["Rhonas the Indomitable", 2],
      ["Ram Through", 4],
    ],
    cases: [
      ["Runeclaw Bear", "Rhonas the Indomitable", "strict_contextual"],
      ["Child of Night", "Gifted Aetherborn", "strict_contextual"],
      ["Craw Wurm", "Vampire Nighthawk", "strict_contextual"],
    ],
  },
  {
    slug: "prowess-rebound",
    label: "Prowess and Rebound",
    deckName: "Jeskai Prowess Rebound Deck",
    deckCards: [
      ["Mountain", 10],
      ["Island", 10],
      ["Monastery Swiftspear", 4],
      ["Stormchaser Mage", 4],
      ["Emerge Unscathed", 4],
      ["Distortion Strike", 4],
    ],
    cases: [
      ["Goblin Piker", "Monastery Swiftspear", "strict_contextual"],
      ["Wind Drake", "Stormchaser Mage", "strict_contextual"],
      ["Shock", "Staggershock", "strict_contextual"],
    ],
  },
  {
    slug: "toxic-proliferate",
    label: "Toxic and Proliferate",
    deckName: "Selesnya Toxic Proliferate Deck",
    deckCards: [
      ["Forest", 10],
      ["Plains", 10],
      ["Venerated Rotpriest", 4],
      ["Jawbone Duelist", 4],
      ["Pollenbright Druid", 4],
      ["Evolution Sage", 4],
    ],
    cases: [
      ["Elite Vanguard", "Jawbone Duelist", "strict_contextual"],
      ["Llanowar Elves", "Venerated Rotpriest", "strict_contextual"],
      ["Elvish Visionary", "Pollenbright Druid", "strict_contextual"],
    ],
  },
  {
    slug: "menace-trample",
    label: "Menace and Trample",
    deckName: "Rakdos Menace Trample Deck",
    deckCards: [
      ["Mountain", 10],
      ["Swamp", 10],
      ["Boggart Brute", 4],
      ["Labyrinth Raptor", 4],
      ["Charging Monstrosaur", 4],
      ["Embercleave", 2],
    ],
    cases: [
      ["Gray Ogre", "Boggart Brute", "strict_contextual"],
      ["Hill Giant", "Charging Monstrosaur", "strict_contextual"],
      ["Goblin Piker", "Labyrinth Raptor", "strict_contextual"],
    ],
  },
  {
    slug: "flying-vigilance",
    label: "Flying and Vigilance",
    deckName: "Azorius Flying Vigilance Deck",
    deckCards: [
      ["Plains", 10],
      ["Island", 10],
      ["Serra Angel", 4],
      ["Empyrean Eagle", 4],
      ["Aerial Responder", 4],
      ["Wind Drake", 4],
    ],
    cases: [
      ["Wind Drake", "Aerial Responder", "strict_contextual"],
      ["Air Elemental", "Serra Angel", "strict_contextual"],
      ["Silvercoat Lion", "Empyrean Eagle", "strict_contextual"],
    ],
  },
  {
    slug: "haste-attack-triggers",
    label: "Haste and Attack Triggers",
    deckName: "Gruul Haste Attack-Trigger Deck",
    deckCards: [
      ["Mountain", 10],
      ["Forest", 10],
      ["Goblin Guide", 4],
      ["Hellrider", 4],
      ["Charging Monstrosaur", 4],
      ["Hero of Oxid Ridge", 2],
    ],
    cases: [
      ["Goblin Piker", "Goblin Guide", "strict_contextual"],
      ["Hill Giant", "Hellrider", "strict_contextual"],
      ["Craw Wurm", "Charging Monstrosaur", "strict_contextual"],
    ],
  },
  {
    slug: "infect-proliferate",
    label: "Infect and Proliferate",
    deckName: "Simic Infect Proliferate Deck",
    deckCards: [
      ["Forest", 10],
      ["Island", 10],
      ["Glistener Elf", 4],
      ["Blighted Agent", 4],
      ["Thrummingbird", 4],
      ["Evolution Sage", 4],
    ],
    cases: [
      ["Llanowar Elves", "Glistener Elf", "strict_contextual"],
      ["Coral Eel", "Blighted Agent", "strict_contextual"],
      ["Wind Drake", "Thrummingbird", "strict_contextual"],
    ],
  },
  {
    slug: "undying-sacrifice",
    label: "Undying and Sacrifice",
    deckName: "Golgari Undying Sacrifice Deck",
    deckCards: [
      ["Swamp", 10],
      ["Forest", 10],
      ["Young Wolf", 4],
      ["Strangleroot Geist", 4],
      ["Blood Artist", 4],
      ["Viscera Seer", 4],
    ],
    cases: [
      ["Runeclaw Bear", "Young Wolf", "strict_contextual"],
      ["Grizzly Bears", "Strangleroot Geist", "strict_contextual"],
      ["Walking Corpse", "Blood Artist", "strict_contextual"],
    ],
  },
].map((spec) =>
  focusedModifierSuiteDefinition({
    ...spec,
    label: `Synergy — ${spec.label}`,
    family: "synergy",
    modifierKey: "modifier-synergy-v1",
    modifierConfig: {
      synergy: {
        addedSynergyBonus: 8,
        maximumAdjustment: 24,
        lostSynergyPenalty: 8,
        preservedSynergyBonus: 3,
      },
      contextCardBonus: 2,
      contextCardPenalty: 2,
      minimumBaseScoreForPositiveSynergy: 0,
      maximumAdjustment: 20,
    },
    description: `Tests ${spec.label.toLowerCase()} interactions in a dedicated deck context.`,
    expectedChangeReason: `The candidate adds or preserves ${spec.label.toLowerCase()} support and should gain rank in this deck.`,
  }),
);

const EFFECT_COVERAGE_SPECS = [
  [
    "targeted-removal",
    "Targeted Removal",
    "Jund Deck Missing Removal",
    { removal: 6 },
    [
      ["Gray Ogre", "Reclamation Sage"],
      ["Hill Giant", "Ravenous Chupacabra"],
      ["Runeclaw Bear", "Bone Shredder"],
    ],
  ],
  [
    "card-draw",
    "Card Draw",
    "Azorius Deck Missing Card Draw",
    { "card draw": 6 },
    [
      ["Wind Drake", "Inspiring Overseer"],
      ["Gray Ogre", "Mulldrifter"],
      ["Silvercoat Lion", "Spirited Companion"],
    ],
  ],
  [
    "ramp",
    "Ramp",
    "Green Deck Missing Ramp",
    { ramp: 6 },
    [
      ["Runeclaw Bear", "Wood Elves"],
      ["Grizzly Bears", "Solemn Simulacrum"],
      ["Elvish Visionary", "Springbloom Druid"],
    ],
  ],
  [
    "mana-fixing",
    "Mana Fixing",
    "Five-Color Deck Missing Fixing",
    { "mana fixing": 6 },
    [
      ["Manalith", "Arcane Signet"],
      ["Fire Diamond", "Chromatic Lantern"],
      ["Moss Diamond", "Coalition Relic"],
    ],
  ],
  [
    "board-wipes",
    "Board Wipes",
    "Orzhov Deck Missing Sweepers",
    { "board wipe": 3 },
    [
      ["Hill Giant", "Massacre Girl"],
      ["Serra Angel", "Sunblast Angel"],
      ["Walking Corpse", "Massacre Wurm"],
    ],
  ],
  [
    "graveyard-recursion",
    "Graveyard Recursion",
    "Golgari Deck Missing Recursion",
    { "graveyard recursion": 5 },
    [
      ["Gray Ogre", "Eternal Witness"],
      ["Walking Corpse", "Phyrexian Delver"],
      ["Runeclaw Bear", "Timeless Witness"],
    ],
  ],
  [
    "counterspells",
    "Counterspells",
    "Simic Deck Missing Stack Interaction",
    { counterspell: 5 },
    [
      ["Runeclaw Bear", "Mystic Snake"],
      ["Wind Drake", "Frilled Mystic"],
      ["Coral Eel", "Spellstutter Sprite"],
    ],
  ],
  [
    "discard",
    "Discard",
    "Rakdos Deck Missing Hand Disruption",
    { discard: 5 },
    [
      ["Walking Corpse", "Burglar Rat"],
      ["Gray Ogre", "Virus Beetle"],
      ["Hill Giant", "Fell Specter"],
    ],
  ],
  [
    "token-production",
    "Token Production",
    "Boros Deck Missing Tokens",
    { "token production": 6 },
    [
      ["Gray Ogre", "Pia Nalaar"],
      ["Hill Giant", "Beetleback Chief"],
      ["Silvercoat Lion", "Resolute Reinforcements"],
    ],
  ],
  [
    "life-gain",
    "Life Gain",
    "Orzhov Deck Missing Lifegain",
    { "life gain": 6 },
    [
      ["Wind Drake", "Inspiring Overseer"],
      ["Walking Corpse", "Vampire Nighthawk"],
      ["Silvercoat Lion", "Lone Missionary"],
    ],
  ],
];
const EFFECT_COVERAGE_SUITE_DEFINITIONS = EFFECT_COVERAGE_SPECS.map(
  ([slug, label, deckName, targetMinimums, pairs]) =>
    focusedModifierSuiteDefinition({
      family: "effect-coverage",
      slug,
      label: `Effect Coverage — ${label}`,
      modifierKey: "modifier-effect-coverage-v1",
      modifierConfig: { targetMinimums, minimumBaseScoreForBonus: 0 },
      deckName,
      description: `Tests candidates that fill a deliberate ${String(label).toLowerCase()} shortage.`,
      deckCards: [
        ["Plains", 5],
        ["Island", 5],
        ["Swamp", 5],
        ["Mountain", 5],
        ["Forest", 5],
        ["Gray Ogre", 4],
        ["Hill Giant", 4],
        ["Runeclaw Bear", 4],
        ["Wind Drake", 4],
        ["Silvercoat Lion", 4],
      ],
      cases: pairs.map(([source, candidate]) => [
        source,
        candidate,
        "strict_contextual",
      ]),
      expectedChangeReason: `The candidate fills the deck's ${String(label).toLowerCase()} shortage and should gain rank.`,
    }),
);

const ROLE_PRESERVATION_SPECS = [
  [
    "counterspells",
    "Counterspells",
    "Counterspell Role Deck",
    [
      ["Cancel", "Dissolve"],
      ["Counterspell", "Mana Leak"],
      ["Negate", "Dovin's Veto"],
      ["Essence Scatter", "Remove Soul"],
    ],
  ],
  [
    "targeted-removal",
    "Targeted Removal",
    "Removal Role Deck",
    [
      ["Murder", "Hero's Downfall"],
      ["Doom Blade", "Go for the Throat"],
      ["Naturalize", "Wilt"],
      ["Disenchant", "Generous Gift"],
    ],
  ],
  [
    "burn",
    "Burn",
    "Burn Spell Role Deck",
    [
      ["Shock", "Play with Fire"],
      ["Lightning Strike", "Searing Spear"],
      ["Open Fire", "Char"],
      ["Lava Axe", "Banefire"],
    ],
  ],
  [
    "card-draw",
    "Card Draw",
    "Card Draw Role Deck",
    [
      ["Divination", "Chart a Course"],
      ["Inspiration", "Quick Study"],
      ["Concentrate", "Harmonize"],
      ["Sign in Blood", "Night's Whisper"],
    ],
  ],
  [
    "ramp",
    "Ramp",
    "Ramp Spell Role Deck",
    [
      ["Rampant Growth", "Nature's Lore"],
      ["Cultivate", "Kodama's Reach"],
      ["Llanowar Elves", "Elvish Mystic"],
      ["Mind Stone", "Arcane Signet"],
    ],
  ],
  [
    "recursion",
    "Recursion",
    "Graveyard Recursion Role Deck",
    [
      ["Raise Dead", "Unearth"],
      ["Victimize", "Dread Return"],
      ["Reanimate", "Animate Dead"],
      ["Eternal Witness", "Timeless Witness"],
    ],
  ],
  [
    "sweepers",
    "Board Sweepers",
    "Board Wipe Role Deck",
    [
      ["Wrath of God", "Day of Judgment"],
      ["Damnation", "Toxic Deluge"],
      ["Pyroclasm", "Anger of the Gods"],
      ["Evacuation", "Devastation Tide"],
    ],
  ],
  [
    "creature-threats",
    "Creature Threats",
    "Creature Threat Role Deck",
    [
      ["Runeclaw Bear", "Grizzly Bears"],
      ["Hill Giant", "Balduvian Horde"],
      ["Serra Angel", "Baneslayer Angel"],
      ["Shivan Dragon", "Glorybringer"],
    ],
  ],
  [
    "protection",
    "Protection",
    "Protection Spell Role Deck",
    [
      ["Gods Willing", "Emerge Unscathed"],
      ["Giant Growth", "Snakeskin Veil"],
      ["Counterspell", "Swan Song"],
      ["Heroic Intervention", "Tamiyo's Safekeeping"],
    ],
  ],
  [
    "tutors",
    "Tutors",
    "Tutor Role Deck",
    [
      ["Diabolic Tutor", "Demonic Tutor"],
      ["Worldly Tutor", "Eladamri's Call"],
      ["Fabricate", "Whir of Invention"],
      ["Idyllic Tutor", "Enlightened Tutor"],
    ],
  ],
];
const ROLE_PRESERVATION_SUITE_DEFINITIONS = ROLE_PRESERVATION_SPECS.map(
  ([slug, label, deckName, pairs]) =>
    focusedModifierSuiteDefinition({
      family: "role-preservation",
      slug,
      label: `Role Preservation — ${label}`,
      modifierKey: "modifier-role-preservation-v1",
      modifierConfig: {
        preferredMinimumSimilarity: 70,
        hardExcludeBelowMinimum: true,
        hardMinimumSimilarity: 30,
      },
      deckName,
      description: `Tests whether ${String(label).toLowerCase()} replacements continue doing the source card's job.`,
      deckCards: [
        ["Plains", 4],
        ["Island", 8],
        ["Swamp", 4],
        ["Mountain", 4],
        ["Forest", 4],
        ...pairs.map(([source]) => [source, 2]),
      ],
      cases: pairs.map(([source, candidate]) => [
        source,
        candidate,
        "strict_contextual",
        "maintained",
        `${candidate} preserves the tested ${String(label).toLowerCase()} role and should remain highly ranked.`,
      ]),
      expectedChange: "maintained",
      expectedChangeReason: `The candidate preserves the tested ${String(label).toLowerCase()} role and should remain highly ranked.`,
    }),
);

const ARCHETYPE_FIT_SPECS = [
  [
    "enchantments",
    "Enchantments",
    "Selesnya Enchantments Deck",
    [
      ["Gray Ogre", "Eidolon of Blossoms"],
      ["Runeclaw Bear", "Setessan Champion"],
      ["Divination", "Enchantress's Presence"],
    ],
  ],
  [
    "spellslinger",
    "Spellslinger",
    "Izzet Spellslinger Deck",
    [
      ["Goblin Piker", "Young Pyromancer"],
      ["Wind Drake", "Stormchaser Mage"],
      ["Gray Ogre", "Guttersnipe"],
    ],
  ],
  [
    "sacrifice",
    "Sacrifice",
    "Rakdos Sacrifice Deck",
    [
      ["Walking Corpse", "Blood Artist"],
      ["Gray Ogre", "Mayhem Devil"],
      ["Hill Giant", "Sling-Gang Lieutenant"],
    ],
  ],
  [
    "graveyard",
    "Graveyard",
    "Golgari Graveyard Deck",
    [
      ["Runeclaw Bear", "Satyr Wayfinder"],
      ["Hill Giant", "Golgari Grave-Troll"],
      ["Gray Ogre", "Stitcher's Supplier"],
    ],
  ],
  [
    "tokens",
    "Tokens",
    "Boros Tokens Deck",
    [
      ["Gray Ogre", "Pia Nalaar"],
      ["Hill Giant", "Beetleback Chief"],
      ["Silvercoat Lion", "Resolute Reinforcements"],
    ],
  ],
  [
    "counters",
    "Counters",
    "Simic Counters Deck",
    [
      ["Runeclaw Bear", "Pollenbright Druid"],
      ["Elvish Visionary", "Rishkar, Peema Renegade"],
      ["Wind Drake", "Thrummingbird"],
    ],
  ],
  [
    "blink",
    "Blink",
    "Azorius Blink Deck",
    [
      ["Wind Drake", "Aether Channeler"],
      ["Silvercoat Lion", "Flickerwisp"],
      ["Gray Ogre", "Restoration Angel"],
    ],
  ],
  [
    "lands",
    "Lands",
    "Gruul Lands Deck",
    [
      ["Hill Giant", "Tireless Tracker"],
      ["Runeclaw Bear", "Lotus Cobra"],
      ["Gray Ogre", "Scute Swarm"],
    ],
  ],
  [
    "lifegain",
    "Lifegain",
    "Orzhov Lifegain Deck",
    [
      ["Wind Drake", "Inspiring Overseer"],
      ["Walking Corpse", "Vampire Nighthawk"],
      ["Silvercoat Lion", "Ajani's Pridemate"],
    ],
  ],
  [
    "cycling",
    "Cycling",
    "Jeskai Cycling Deck",
    [
      ["Cancel", "Censor"],
      ["Inspiration", "Hieroglyphic Illumination"],
      ["Concentrate", "Boon of the Wish-Giver"],
    ],
  ],
];
const ARCHETYPE_FIT_SUITE_DEFINITIONS = ARCHETYPE_FIT_SPECS.map(
  ([slug, label, deckName, pairs]) =>
    focusedModifierSuiteDefinition({
      family: "archetype-fit",
      slug,
      label: `Archetype Fit — ${label}`,
      modifierKey: "modifier-archetype-fit-v1",
      modifierConfig: {
        activeArchetypes: [String(slug)],
        pointsPerNetMatch: 8,
        minimumBaseScoreForBonus: 0,
      },
      deckName,
      description: `Tests role-credible replacements that increase ${String(label).toLowerCase()} archetype support.`,
      deckCards: [
        ["Plains", 4],
        ["Island", 4],
        ["Swamp", 4],
        ["Mountain", 4],
        ["Forest", 4],
        ...pairs.flatMap(([source, candidate]) => [
          [source, 2],
          [candidate, 2],
        ]),
      ],
      cases: pairs.map(([source, candidate]) => [
        source,
        candidate,
        "strict_contextual",
      ]),
      expectedChangeReason: `The candidate adds ${String(label).toLowerCase()} signals while preserving a credible role and should gain rank.`,
    }),
);

const SUITE_DEFINITIONS = [
  {
    slug: "synergy",
    name: "Core Taxonomy v1 — Synergy",
    legacyNames: ["Core Replacement vs Core Replacement with Synergy"],
    modifierKey: "modifier-synergy-v1",
    deckName: "Jeskai Cycling Synergy Deck",
    description:
      "Tests whether cycling payoffs prefer functionally similar replacements with cycling.",
    expectedChange: "improved",
    expectedChangeReason:
      "The candidate has cycling, so the cycling deck should move it above otherwise similar cards without cycling.",
    modifierConfig: {
      synergy: {
        addedSynergyBonus: 8,
        maximumAdjustment: 24,
        lostSynergyPenalty: 8,
        preservedSynergyBonus: 3,
      },
      contextCardBonus: 2,
      contextCardPenalty: 2,
      maximumAdjustment: 20,
    },
    deckCards: [
      ["Fluctuator", 4],
      ["Gavi, Nest Warden", 1],
      ["Astral Slide", 3],
      ["Astral Drift", 3],
      ["Drake Haven", 3],
      ["Faith of the Devoted", 3],
      ["New Perspectives", 2],
      ["Abandoned Sarcophagus", 2],
      ["Cancel", 2],
      ["Counterspell", 2],
      ["Inspiration", 2],
      ["Concentrate", 2],
      ["Irrigated Farmland", 4],
      ["Lonely Sandbar", 4],
      ["Secluded Steppe", 4],
      ["Forgotten Cave", 4],
      ["Ash Barrens", 4],
    ],
    cases: [
      ["Cancel", "Neutralize", "strict_contextual"],
      [
        "Counterspell",
        "Censor",
        "strict_contextual",
        "maintained",
        "Censor is already ranked #1 and should retain that position while gaining cycling synergy.",
      ],
      ["Inspiration", "Hieroglyphic Illumination", "strict_contextual"],
      ["Concentrate", "Boon of the Wish-Giver", "strict_contextual"],
      [
        "Cancel",
        "Didn't Say Please",
        "strict",
        "regressed",
        "It lacks cycling, so cycling counterspells should move above it and push it down.",
      ],
    ],
  },
  {
    slug: "mana-curve-fit",
    name: "Core Taxonomy v1 — Mana Curve Fit",
    modifierKey: "modifier-mana-curve-fit-v1",
    deckName: "Top-Heavy Izzet Curve Deck",
    description:
      "Tests replacements that lower an intentionally crowded three-to-four-mana curve.",
    expectedChange: "improved",
    expectedChangeReason:
      "The candidate improves the deck's crowded mana curve and should gain rank.",
    modifierConfig: { targetMode: "BALANCED" },
    deckCards: [
      ["Shock", 4],
      ["Goblin Piker", 4],
      ["Gray Ogre", 6],
      ["Open Fire", 6],
      ["Cancel", 4],
      ["Hill Giant", 8],
      ["Inspiration", 4],
      ["Craw Wurm", 2],
    ],
    cases: [
      [
        "Open Fire",
        "Lightning Strike",
        "strict",
        "maintained",
        "Lightning Strike already ranks #1 and should retain the best possible position while improving the curve.",
      ],
      ["Cancel", "Mana Leak", "strict_contextual"],
      [
        "Inspiration",
        "Quick Study",
        "strict",
        "regressed",
        "The deck is already crowded at three mana, so moving this draw spell into that slot should push it down.",
      ],
      ["Hill Giant", "Goblin Piker", "tradeoff"],
      [
        "Craw Wurm",
        "Colossal Dreadmaw",
        "strict",
        "maintained",
        "Both cards occupy the same six-plus-mana bucket and Colossal Dreadmaw already ranks #1, so it should retain that position.",
      ],
    ],
  },
  manaCurveSuiteDefinition({
    slug: "zero-one-fast-start",
    label: "Zero/One-Mana Fast Start",
    deckName: "High-Curve Deck Seeking Free and One-Mana Plays",
    targetCurve: { 0: 4, 1: 12, 2: 10, 3: 8, 4: 6, 5: 2, 6: 2 },
    deckCards: [
      ["Memnite", 2],
      ["Shock", 4],
      ["Goblin Piker", 6],
      ["Lightning Strike", 6],
      ["Open Fire", 6],
      ["Cancel", 6],
      ["Hill Giant", 8],
      ["Serra Angel", 4],
      ["Craw Wurm", 2],
    ],
    cases: [
      [
        "Open Fire",
        "Lightning Bolt",
        "strict_contextual",
        "unchanged",
        "The one-mana candidate gains eight curve-fit points but already holds rank #3, so it should keep that rank.",
      ],
      [
        "Lightning Strike",
        "Shock",
        "strict_contextual",
        "unchanged",
        "The one-mana candidate gains eight curve-fit points but already holds rank #2, so it should keep that rank.",
      ],
      [
        "Goblin Piker",
        "Goblin Guide",
        "strict_contextual",
        "unchanged",
        "The one-mana candidate gains eight curve-fit points but already holds rank #2, so it should keep that rank.",
      ],
      ["Cancel", "Opt", "tradeoff"],
    ],
  }),
  manaCurveSuiteDefinition({
    slug: "two-mana-focus",
    label: "Two-Mana Focus",
    deckName: "Tempo Deck Missing Its Two-Mana Slot",
    targetCurve: { 0: 0, 1: 8, 2: 14, 3: 10, 4: 6, 5: 4, 6: 0 },
    deckCards: [
      ["Shock", 10],
      ["Goblin Piker", 2],
      ["Lightning Strike", 2],
      ["Open Fire", 6],
      ["Cancel", 4],
      ["Gray Ogre", 4],
      ["Hill Giant", 8],
      ["Serra Angel", 4],
      ["Craw Wurm", 2],
    ],
    cases: [
      [
        "Open Fire",
        "Lightning Strike",
        "strict_contextual",
        "maintained",
        "The two-mana candidate already ranks #1 and should retain the best possible position.",
      ],
      ["Cancel", "Mana Leak", "strict_contextual"],
      ["Gray Ogre", "Runeclaw Bear", "tradeoff"],
      ["Shock", "Lightning Strike", "strict_contextual"],
    ],
  }),
  manaCurveSuiteDefinition({
    slug: "three-mana-focus",
    label: "Three-Mana Focus",
    deckName: "Midrange Deck Missing Its Three-Mana Slot",
    targetCurve: { 0: 0, 1: 6, 2: 8, 3: 16, 4: 8, 5: 2, 6: 0 },
    deckCards: [
      ["Shock", 8],
      ["Goblin Piker", 6],
      ["Mana Leak", 6],
      ["Open Fire", 2],
      ["Gray Ogre", 2],
      ["Hill Giant", 6],
      ["Concentrate", 6],
      ["Serra Angel", 4],
    ],
    cases: [
      ["Lightning Strike", "Open Fire", "strict_contextual"],
      ["Mana Leak", "Cancel", "strict_contextual"],
      ["Hill Giant", "Gray Ogre", "tradeoff"],
      ["Concentrate", "Divination", "strict_contextual"],
    ],
  }),
  manaCurveSuiteDefinition({
    slug: "four-mana-focus",
    label: "Four-Mana Focus",
    deckName: "Value Deck Missing Its Four-Mana Slot",
    targetCurve: { 0: 0, 1: 4, 2: 8, 3: 10, 4: 14, 5: 4, 6: 0 },
    deckCards: [
      ["Shock", 4],
      ["Goblin Piker", 10],
      ["Open Fire", 4],
      ["Cancel", 4],
      ["Gray Ogre", 4],
      ["Quick Study", 2],
      ["Hill Giant", 4],
      ["Serra Angel", 6],
      ["Craw Wurm", 2],
    ],
    cases: [
      ["Quick Study", "Inspiration", "strict_contextual"],
      ["Divination", "Concentrate", "strict_contextual"],
      ["Gray Ogre", "Hill Giant", "tradeoff"],
      ["Goblin Piker", "Hill Giant", "tradeoff"],
    ],
  }),
  manaCurveSuiteDefinition({
    slug: "five-mana-focus",
    label: "Five-Mana Focus",
    deckName: "Battlecruiser Deck Missing Five-Mana Plays",
    targetCurve: { 0: 0, 1: 4, 2: 6, 3: 8, 4: 8, 5: 12, 6: 4 },
    deckCards: [
      ["Shock", 4],
      ["Goblin Piker", 6],
      ["Open Fire", 4],
      ["Cancel", 4],
      ["Hill Giant", 12],
      ["Air Elemental", 2],
      ["Serra Angel", 2],
      ["Shivan Dragon", 4],
      ["Craw Wurm", 4],
    ],
    cases: [
      ["Hill Giant", "Siege Mastodon", "tradeoff"],
      ["Shivan Dragon", "Air Elemental", "tradeoff"],
      ["Craw Wurm", "Serra Angel", "tradeoff"],
      ["Inspiration", "Air Elemental", "tradeoff"],
    ],
  }),
  manaCurveSuiteDefinition({
    slug: "six-plus-finishers",
    label: "Six-Plus-Mana Finishers",
    deckName: "Ramp Deck Missing Top-End Finishers",
    targetCurve: { 0: 0, 1: 4, 2: 6, 3: 8, 4: 6, 5: 6, 6: 10 },
    deckCards: [
      ["Shock", 4],
      ["Goblin Piker", 6],
      ["Open Fire", 4],
      ["Cancel", 4],
      ["Hill Giant", 10],
      ["Air Elemental", 5],
      ["Serra Angel", 5],
      ["Shivan Dragon", 1],
      ["Craw Wurm", 1],
    ],
    cases: [
      ["Serra Angel", "Shivan Dragon", "tradeoff"],
      ["Air Elemental", "Shivan Dragon", "tradeoff"],
      ["Hill Giant", "Craw Wurm", "tradeoff"],
      ["Serra Angel", "Colossal Dreadmaw", "tradeoff"],
    ],
  }),
  manaCurveSuiteDefinition({
    slug: "low-curve-one-two",
    label: "One/Two-Mana Aggro Mix",
    deckName: "Aggro Deck with Too Many Three- and Four-Mana Cards",
    targetCurve: { 0: 0, 1: 12, 2: 14, 3: 8, 4: 4, 5: 2, 6: 0 },
    deckCards: [
      ["Shock", 4],
      ["Goblin Piker", 4],
      ["Open Fire", 6],
      ["Cancel", 4],
      ["Gray Ogre", 4],
      ["Hill Giant", 12],
      ["Serra Angel", 4],
      ["Craw Wurm", 2],
    ],
    cases: [
      [
        "Open Fire",
        "Lightning Bolt",
        "strict_contextual",
        "unchanged",
        "The one-mana candidate gains eight curve-fit points but should remain at rank #3.",
      ],
      ["Cancel", "Mana Leak", "strict_contextual"],
      ["Hill Giant", "Goblin Piker", "tradeoff"],
      [
        "Open Fire",
        "Lightning Strike",
        "strict_contextual",
        "maintained",
        "The two-mana candidate already ranks #1 and should retain the best possible position.",
      ],
    ],
  }),
  manaCurveSuiteDefinition({
    slug: "tempo-two-three",
    label: "Two/Three-Mana Tempo Mix",
    deckName: "Tempo Deck with a Hollow Two- and Three-Mana Core",
    targetCurve: { 0: 0, 1: 6, 2: 12, 3: 14, 4: 6, 5: 2, 6: 0 },
    deckCards: [
      ["Shock", 12],
      ["Goblin Piker", 2],
      ["Lightning Strike", 2],
      ["Open Fire", 2],
      ["Cancel", 2],
      ["Hill Giant", 12],
      ["Serra Angel", 6],
      ["Craw Wurm", 2],
    ],
    cases: [
      ["Inspiration", "Quick Study", "strict_contextual"],
      ["Hill Giant", "Gray Ogre", "tradeoff"],
      [
        "Open Fire",
        "Lightning Strike",
        "strict_contextual",
        "maintained",
        "The candidate already ranks #1; the mixed target should preserve that best possible position.",
      ],
      ["Shock", "Lightning Strike", "strict_contextual"],
    ],
  }),
  manaCurveSuiteDefinition({
    slug: "midrange-three-four",
    label: "Three/Four-Mana Midrange Mix",
    deckName: "Midrange Deck with a Hollow Three- and Four-Mana Core",
    targetCurve: { 0: 0, 1: 4, 2: 6, 3: 12, 4: 12, 5: 4, 6: 2 },
    deckCards: [
      ["Shock", 8],
      ["Goblin Piker", 6],
      ["Mana Leak", 6],
      ["Open Fire", 2],
      ["Gray Ogre", 2],
      ["Hill Giant", 4],
      ["Air Elemental", 4],
      ["Serra Angel", 4],
      ["Shivan Dragon", 4],
    ],
    cases: [
      ["Lightning Strike", "Open Fire", "strict_contextual"],
      ["Mana Leak", "Cancel", "strict_contextual"],
      ["Air Elemental", "Inspiration", "tradeoff"],
      ["Serra Angel", "Hill Giant", "tradeoff"],
    ],
  }),
  manaCurveSuiteDefinition({
    slug: "odd-mana-stair-step",
    label: "One/Three/Five-Mana Stair-Step",
    deckName: "Stair-Step Deck Overloaded at Even Mana Values",
    targetCurve: { 0: 0, 1: 10, 2: 4, 3: 10, 4: 4, 5: 8, 6: 4 },
    deckCards: [
      ["Shock", 4],
      ["Goblin Piker", 5],
      ["Lightning Strike", 5],
      ["Open Fire", 2],
      ["Gray Ogre", 2],
      ["Hill Giant", 5],
      ["Inspiration", 5],
      ["Serra Angel", 2],
      ["Shivan Dragon", 5],
      ["Craw Wurm", 5],
    ],
    cases: [
      [
        "Lightning Strike",
        "Shock",
        "strict_contextual",
        "unchanged",
        "The one-mana candidate gains eight curve-fit points but should remain at rank #2.",
      ],
      ["Concentrate", "Divination", "strict_contextual"],
      ["Shivan Dragon", "Air Elemental", "tradeoff"],
      ["Craw Wurm", "Serra Angel", "tradeoff"],
    ],
  }),
  {
    slug: "budget-efficiency",
    name: "Core Taxonomy v1 — Budget Efficiency",
    modifierKey: "modifier-budget-efficiency-v1",
    deckName: "High-Cost Commander Staples Deck",
    description:
      "Tests cheaper functional alternatives for a deck containing costly staples.",
    expectedChange: "improved",
    expectedChangeReason:
      "The candidate is a cheaper functional alternative and should gain rank from budget efficiency.",
    modifierConfig: {
      savingsScaleUsd: 10,
      minimumBaseScoreForBonus: 50,
      maximumAdjustment: 15,
      missingPricePolicy: "NEUTRAL",
      priceOverridesUsd: {
        "Mana Crypt": 160,
        "Sol Ring": 1.5,
        "Demonic Tutor": 45,
        "Diabolic Tutor": 0.5,
        "Rhystic Study": 38,
        "Mystic Remora": 8,
        "Cyclonic Rift": 30,
        Evacuation: 1,
        "Force of Will": 55,
        Counterspell: 1,
        "Smothering Tithe": 25,
        "Monologue Tax": 1,
        "The Great Henge": 45,
        "Guardian Project": 10,
      },
    },
    deckCards: [
      ["Mana Crypt", 1],
      ["Demonic Tutor", 1],
      ["Rhystic Study", 1],
      ["Cyclonic Rift", 1],
      ["Force of Will", 1],
      ["Smothering Tithe", 1],
      ["The Great Henge", 1],
      ["Sol Ring", 1],
      ["Arcane Signet", 1],
      ["Counterspell", 2],
      ["Cultivate", 2],
      ["Swords to Plowshares", 2],
    ],
    cases: [
      [
        "Mana Crypt",
        "Sol Ring",
        "near_strict",
        "unchanged",
        "The configured savings are positive, but the default base-score guardrail should suppress the bonus and preserve rank #64.",
      ],
      ["Demonic Tutor", "Diabolic Tutor", "strict_contextual"],
      [
        "Rhystic Study",
        "Mystic Remora",
        "near_strict",
        "maintained",
        "Mystic Remora is $30.00 cheaper and already ranks #1, so it should retain the best possible position.",
      ],
      [
        "Cyclonic Rift",
        "Evacuation",
        "tradeoff",
        "unchanged",
        "The configured savings are positive, but the default base-score guardrail should suppress the bonus and preserve rank #16.",
      ],
      ["Force of Will", "Counterspell", "near_strict"],
      ["Smothering Tithe", "Monologue Tax", "near_strict"],
      [
        "The Great Henge",
        "Guardian Project",
        "tradeoff",
        "maintained",
        "Guardian Project is $35.00 cheaper and already ranks #1, so it should retain the best possible position.",
      ],
    ],
  },
  budgetSuiteDefinition({
    slug: "mana-rocks",
    label: "Mana Rocks",
    deckName: "Premium Commander Mana-Rock Deck",
    priceOverridesUsd: {
      "Mana Crypt": 160,
      "Sol Ring": 2,
      "Jeweled Lotus": 90,
      "Arcane Signet": 2,
      "Chrome Mox": 80,
      "Mind Stone": 1,
      "Mox Diamond": 500,
      "Fellwar Stone": 1,
    },
    deckCards: [
      ["Mana Crypt", 1],
      ["Jeweled Lotus", 1],
      ["Chrome Mox", 1],
      ["Mox Diamond", 1],
      ["Sol Ring", 1],
      ["Arcane Signet", 1],
      ["Mind Stone", 1],
      ["Fellwar Stone", 1],
      ["Island", 8],
      ["Swamp", 8],
    ],
    cases: [
      ["Mana Crypt", "Sol Ring", "near_strict"],
      ["Jeweled Lotus", "Arcane Signet", "tradeoff"],
      ["Chrome Mox", "Mind Stone", "tradeoff"],
      ["Mox Diamond", "Fellwar Stone", "tradeoff"],
    ],
  }),
  budgetSuiteDefinition({
    slug: "tutors",
    label: "Tutors",
    deckName: "Premium Tutor Package Deck",
    priceOverridesUsd: {
      "Vampiric Tutor": 45,
      "Diabolic Tutor": 1,
      "Demonic Tutor": 50,
      "Enlightened Tutor": 35,
      "Open the Armory": 0.5,
      "Worldly Tutor": 25,
      "Shared Summons": 0.5,
    },
    deckCards: [
      ["Vampiric Tutor", 1],
      ["Demonic Tutor", 1],
      ["Enlightened Tutor", 1],
      ["Worldly Tutor", 1],
      ["Diabolic Tutor", 1],
      ["Open the Armory", 1],
      ["Shared Summons", 1],
      ["Plains", 6],
      ["Swamp", 6],
      ["Forest", 6],
    ],
    cases: [
      ["Vampiric Tutor", "Diabolic Tutor", "tradeoff"],
      ["Demonic Tutor", "Diabolic Tutor", "strict_contextual"],
      ["Enlightened Tutor", "Open the Armory", "tradeoff"],
      ["Worldly Tutor", "Shared Summons", "tradeoff"],
    ],
  }),
  budgetSuiteDefinition({
    slug: "countermagic",
    label: "Countermagic",
    deckName: "Premium Counterspell Control Deck",
    priceOverridesUsd: {
      "Force of Will": 60,
      Counterspell: 1,
      "Mana Drain": 45,
      "Mana Leak": 0.5,
      "Fierce Guardianship": 50,
      Negate: 0.5,
      "Pact of Negation": 25,
      Cancel: 0.25,
    },
    deckCards: [
      ["Force of Will", 1],
      ["Mana Drain", 1],
      ["Fierce Guardianship", 1],
      ["Pact of Negation", 1],
      ["Counterspell", 2],
      ["Mana Leak", 2],
      ["Negate", 2],
      ["Cancel", 2],
      ["Island", 16],
    ],
    cases: [
      ["Force of Will", "Counterspell", "near_strict"],
      ["Mana Drain", "Mana Leak", "near_strict"],
      ["Fierce Guardianship", "Negate", "tradeoff"],
      ["Pact of Negation", "Cancel", "tradeoff"],
    ],
  }),
  budgetSuiteDefinition({
    slug: "card-draw",
    label: "Card Draw",
    deckName: "Premium Card-Advantage Deck",
    priceOverridesUsd: {
      "Rhystic Study": 45,
      "Mystic Remora": 7,
      "The One Ring": 80,
      "Phyrexian Arena": 2,
      "Wheel of Fortune": 250,
      Windfall: 1,
      Timetwister: 4000,
      "Time Reversal": 0.5,
    },
    deckCards: [
      ["Rhystic Study", 1],
      ["The One Ring", 1],
      ["Wheel of Fortune", 1],
      ["Timetwister", 1],
      ["Mystic Remora", 1],
      ["Phyrexian Arena", 1],
      ["Windfall", 1],
      ["Time Reversal", 1],
      ["Island", 10],
      ["Swamp", 6],
      ["Mountain", 6],
    ],
    cases: [
      [
        "Rhystic Study",
        "Mystic Remora",
        "near_strict",
        "maintained",
        "Mystic Remora is $38.00 cheaper and already ranks #1, so it should retain the best possible position.",
      ],
      ["The One Ring", "Phyrexian Arena", "tradeoff"],
      ["Wheel of Fortune", "Windfall", "near_strict"],
      ["Timetwister", "Time Reversal", "tradeoff"],
    ],
  }),
  budgetSuiteDefinition({
    slug: "board-wipes",
    label: "Board Wipes",
    deckName: "Premium Board-Control Deck",
    priceOverridesUsd: {
      "The Abyss": 1000,
      Damnation: 20,
      "Toxic Deluge": 15,
      Languish: 0.5,
      "Cyclonic Rift": 30,
      Evacuation: 1,
      "Wrath of God": 8,
      "Day of Judgment": 2,
    },
    deckCards: [
      ["The Abyss", 1],
      ["Toxic Deluge", 1],
      ["Cyclonic Rift", 1],
      ["Wrath of God", 1],
      ["Damnation", 1],
      ["Languish", 1],
      ["Evacuation", 1],
      ["Day of Judgment", 1],
      ["Plains", 8],
      ["Island", 8],
      ["Swamp", 8],
    ],
    cases: [
      ["The Abyss", "Damnation", "tradeoff"],
      ["Toxic Deluge", "Languish", "tradeoff"],
      ["Cyclonic Rift", "Evacuation", "tradeoff"],
      ["Wrath of God", "Day of Judgment", "strict"],
    ],
  }),
  budgetSuiteDefinition({
    slug: "interaction",
    label: "Interaction",
    deckName: "Premium Instant-Speed Interaction Deck",
    priceOverridesUsd: {
      "Deadly Rollick": 40,
      Murder: 0.25,
      "Force of Vigor": 10,
      Naturalize: 0.25,
      "Snuff Out": 15,
      "Go for the Throat": 0.5,
      "Deflecting Swat": 50,
      "Bolt Bend": 0.25,
    },
    deckCards: [
      ["Deadly Rollick", 1],
      ["Force of Vigor", 1],
      ["Snuff Out", 1],
      ["Deflecting Swat", 1],
      ["Murder", 2],
      ["Naturalize", 2],
      ["Go for the Throat", 2],
      ["Bolt Bend", 2],
      ["Swamp", 8],
      ["Forest", 8],
      ["Mountain", 8],
    ],
    cases: [
      ["Deadly Rollick", "Murder", "tradeoff"],
      [
        "Force of Vigor",
        "Naturalize",
        "tradeoff",
        "maintained",
        "Naturalize is $9.75 cheaper and already ranks #1, so it should retain the best possible position.",
      ],
      [
        "Snuff Out",
        "Go for the Throat",
        "tradeoff",
        "maintained",
        "Go for the Throat is $14.50 cheaper and already ranks #1, so it should retain the best possible position.",
      ],
      ["Deflecting Swat", "Bolt Bend", "near_strict"],
    ],
  }),
  budgetSuiteDefinition({
    slug: "ramp",
    label: "Ramp",
    deckName: "Premium Ramp Package Deck",
    priceOverridesUsd: {
      "Three Visits": 7,
      "Rampant Growth": 0.25,
      "Mana Vault": 70,
      "Worn Powerstone": 0.5,
      "Grim Monolith": 300,
      "Basalt Monolith": 1,
      "Gilded Lotus": 3,
      "Thran Dynamo": 1,
    },
    deckCards: [
      ["Three Visits", 2],
      ["Mana Vault", 1],
      ["Grim Monolith", 1],
      ["Gilded Lotus", 1],
      ["Rampant Growth", 2],
      ["Worn Powerstone", 1],
      ["Basalt Monolith", 1],
      ["Thran Dynamo", 1],
      ["Forest", 16],
    ],
    cases: [
      ["Three Visits", "Rampant Growth", "near_strict"],
      ["Mana Vault", "Worn Powerstone", "tradeoff"],
      ["Grim Monolith", "Basalt Monolith", "near_strict"],
      ["Gilded Lotus", "Thran Dynamo", "tradeoff"],
    ],
  }),
  budgetSuiteDefinition({
    slug: "lands",
    label: "Mana Base",
    deckName: "Premium Multicolor Land Deck",
    priceOverridesUsd: {
      "Underground Sea": 800,
      "Watery Grave": 10,
      "Scalding Tarn": 20,
      "Shivan Reef": 1,
      "Ancient Tomb": 90,
      "Temple of the False God": 0.25,
      "Reflecting Pool": 25,
      "Exotic Orchard": 0.5,
    },
    deckCards: [
      ["Underground Sea", 1],
      ["Scalding Tarn", 1],
      ["Ancient Tomb", 1],
      ["Reflecting Pool", 1],
      ["Watery Grave", 1],
      ["Shivan Reef", 1],
      ["Temple of the False God", 1],
      ["Exotic Orchard", 1],
      ["Island", 8],
      ["Swamp", 8],
      ["Mountain", 8],
    ],
    cases: [
      ["Underground Sea", "Watery Grave", "near_strict"],
      ["Scalding Tarn", "Shivan Reef", "tradeoff"],
      ["Ancient Tomb", "Temple of the False God", "tradeoff"],
      [
        "Reflecting Pool",
        "Exotic Orchard",
        "near_strict",
        "maintained",
        "Exotic Orchard is $24.50 cheaper and already ranks #1, so it should retain the best possible position.",
      ],
    ],
  }),
  budgetSuiteDefinition({
    slug: "finishers",
    label: "Creature Finishers",
    deckName: "Premium Commander Finisher Deck",
    priceOverridesUsd: {
      "Dockside Extortionist": 70,
      "Professional Face-Breaker": 1,
      "Consecrated Sphinx": 30,
      "Sphinx of Uthuun": 0.25,
      "Craterhoof Behemoth": 35,
      "End-Raze Forerunners": 0.5,
      "Avacyn, Angel of Hope": 35,
      "Serra Angel": 0.25,
    },
    deckCards: [
      ["Dockside Extortionist", 1],
      ["Consecrated Sphinx", 1],
      ["Craterhoof Behemoth", 1],
      ["Avacyn, Angel of Hope", 1],
      ["Professional Face-Breaker", 1],
      ["Sphinx of Uthuun", 1],
      ["End-Raze Forerunners", 1],
      ["Serra Angel", 1],
      ["Plains", 6],
      ["Island", 6],
      ["Mountain", 6],
      ["Forest", 6],
    ],
    cases: [
      ["Dockside Extortionist", "Professional Face-Breaker", "tradeoff"],
      ["Consecrated Sphinx", "Sphinx of Uthuun", "tradeoff"],
      ["Craterhoof Behemoth", "End-Raze Forerunners", "near_strict"],
      ["Avacyn, Angel of Hope", "Serra Angel", "tradeoff"],
    ],
  }),
  budgetSuiteDefinition({
    slug: "premium-negative-controls",
    label: "Premium Upgrade Negative Controls",
    deckName: "Budget Deck Testing Expensive Upgrades",
    priceOverridesUsd: {
      "Sol Ring": 2,
      "Mana Crypt": 160,
      "Diabolic Tutor": 1,
      "Demonic Tutor": 50,
      "Mystic Remora": 7,
      "Rhystic Study": 45,
      Evacuation: 1,
      "Cyclonic Rift": 30,
    },
    deckCards: [
      ["Sol Ring", 1],
      ["Diabolic Tutor", 1],
      ["Mystic Remora", 1],
      ["Evacuation", 1],
      ["Arcane Signet", 1],
      ["Counterspell", 2],
      ["Island", 10],
      ["Swamp", 10],
    ],
    cases: [
      ["Sol Ring", "Mana Crypt", "near_strict"],
      ["Diabolic Tutor", "Demonic Tutor", "strict_contextual"],
      ["Mystic Remora", "Rhystic Study", "near_strict"],
      ["Evacuation", "Cyclonic Rift", "tradeoff"],
    ],
  }),
  ...VALUE_UPGRADE_SUITE_DEFINITIONS,
  ...BLING_UPGRADE_SUITE_DEFINITIONS,
  {
    slug: "effect-coverage",
    name: "Core Taxonomy v1 — Effect Coverage",
    modifierKey: "modifier-effect-coverage-v1",
    deckName: "Role-Light Midrange Deck",
    description:
      "Tests swaps that add missing removal, draw, ramp, and recursion coverage.",
    expectedChange: "improved",
    expectedChangeReason:
      "The candidate fills an underrepresented effect in the deck and should gain rank.",
    modifierConfig: {
      targetMinimums: {
        removal: 6,
        "card draw": 5,
        ramp: 4,
        "mana fixing": 3,
        "board wipe": 2,
        "graveyard recursion": 3,
      },
    },
    deckCards: [
      ["Goblin Piker", 4],
      ["Gray Ogre", 4],
      ["Hill Giant", 4],
      ["Shock", 4],
      ["Divination", 3],
      ["Cancel", 3],
      ["Naturalize", 2],
      ["Raise Dead", 2],
      ["Runeclaw Bear", 4],
      ["Craw Wurm", 2],
    ],
    cases: [
      ["Gray Ogre", "Reclamation Sage", "strict_contextual"],
      ["Hill Giant", "Solemn Simulacrum", "strict_contextual"],
      ["Divination", "Cultivate", "tradeoff"],
      ["Cancel", "Dismiss", "strict_contextual"],
      ["Naturalize", "Tear Asunder", "strict_contextual"],
      ["Raise Dead", "Victimize", "near_strict"],
    ],
  },
  ...COLOR_BALANCE_SUITE_DEFINITIONS,
  {
    slug: "role-preservation",
    name: "Core Taxonomy v1 — Role Preservation",
    modifierKey: "modifier-role-preservation-v1",
    deckName: "Interactive Control Role Deck",
    description:
      "Tests role-preserving upgrades alongside a deliberate role-breaking negative control.",
    expectedChange: "maintained",
    expectedChangeReason:
      "The candidate already preserves the source role and should hold its strong baseline position.",
    modifierConfig: {
      preferredMinimumSimilarity: 70,
      hardExcludeBelowMinimum: true,
      hardMinimumSimilarity: 30,
    },
    deckCards: [
      ["Island", 12],
      ["Cancel", 4],
      ["Murder", 3],
      ["Shock", 3],
      ["Naturalize", 3],
      ["Raise Dead", 3],
      ["Divination", 4],
      ["Inspiration", 2],
    ],
    cases: [
      ["Cancel", "Dissolve", "strict"],
      ["Murder", "Hero's Downfall", "strict"],
      ["Shock", "Play with Fire", "strict"],
      ["Naturalize", "Wilt", "strict"],
      ["Raise Dead", "Victimize", "near_strict"],
      [
        "Cancel",
        "Goblin Chieftain",
        "not_strict_reference",
        "regressed",
        "It abandons the counterspell role, so role preservation should push it down or exclude it.",
      ],
    ],
  },
  {
    slug: "archetype-fit",
    name: "Core Taxonomy v1 — Archetype Fit",
    modifierKey: "modifier-archetype-fit-v1",
    deckName: "Blue Artifact Archetype Deck",
    description:
      "Tests replacements that preserve a card's broad role while increasing artifact synergy.",
    expectedChange: "improved",
    expectedChangeReason:
      "The candidate supports the configured artifact archetype and should gain rank over non-artifact alternatives.",
    modifierConfig: {
      activeArchetypes: ["artifacts"],
      pointsPerNetMatch: 8,
      minimumBaseScoreForBonus: 30,
    },
    deckCards: [
      ["Sol Ring", 1],
      ["Arcane Signet", 1],
      ["Mind Stone", 4],
      ["Myr Retriever", 4],
      ["Sai, Master Thopterist", 3],
      ["Lodestone Golem", 2],
      ["Cancel", 4],
      ["Divination", 4],
      ["Gray Ogre", 4],
      ["Hill Giant", 2],
      ["Shock", 4],
      ["Raise Dead", 2],
    ],
    cases: [
      ["Cancel", "Stoic Rebuttal", "strict_contextual"],
      ["Divination", "Thoughtcast", "strict_contextual"],
      ["Gray Ogre", "Myr Retriever", "strict_contextual"],
      ["Hill Giant", "Lodestone Golem", "strict_contextual"],
      ["Raise Dead", "Argivian Find", "strict_contextual"],
      ["Shock", "Galvanic Blast", "strict_contextual"],
    ],
  },
  {
    slug: "typal-density",
    name: "Core Taxonomy v1 — Typal Density",
    modifierKey: "modifier-typal-density-v1",
    deckName: "Goblin Typal Deck with Off-Type Upgrade Slots",
    description:
      "Tests replacing a few non-Goblins and weaker Goblins with stronger Goblin options.",
    expectedChange: "improved",
    expectedChangeReason:
      "The candidate supports the Goblin typal plan and should gain rank while off-type cards are excluded.",
    modifierConfig: {
      targetCreatureTypes: ["goblin"],
      minimumContextCount: 2,
      hardExcludeOffType: true,
    },
    deckCards: [
      ["Mountain", 20],
      ["Mons's Goblin Raiders", 4],
      ["Goblin Piker", 4],
      ["Goblin Warchief", 4],
      ["Goblin Matron", 4],
      ["Mogg War Marshal", 4],
      ["Skirk Prospector", 4],
      ["Gray Ogre", 2],
      ["Hill Giant", 2],
      ["Shock", 4],
    ],
    cases: [
      ["Gray Ogre", "Goblin Chieftain", "strict_contextual"],
      ["Hill Giant", "Goblin Ringleader", "strict_contextual"],
      ["Mons's Goblin Raiders", "Goblin Guide", "strict_contextual"],
      ["Goblin Piker", "Goblin Wardriver", "strict_contextual"],
      ["Goblin Piker", "Battle Cry Goblin", "strict_contextual"],
      ["Shock", "Tarfire", "strict_contextual"],
    ],
  },
  typalSuiteDefinition({
    slug: "elves",
    type: "elf",
    label: "Elves",
    deckName: "Elf Typal Deck with Off-Type Upgrade Slots",
    deckCards: [
      ["Forest", 20],
      ["Llanowar Elves", 4],
      ["Elvish Mystic", 4],
      ["Elvish Archdruid", 4],
      ["Elvish Visionary", 4],
      ["Dwynen's Elite", 4],
      ["Gray Ogre", 2],
      ["Hill Giant", 2],
      ["Runeclaw Bear", 4],
    ],
    cases: [
      ["Gray Ogre", "Elvish Visionary", "strict_contextual"],
      ["Hill Giant", "Elvish Archdruid", "strict_contextual"],
      ["Runeclaw Bear", "Elvish Mystic", "strict_contextual"],
      ["Gray Ogre", "Imperious Perfect", "strict_contextual"],
    ],
  }),
  typalSuiteDefinition({
    slug: "zombies",
    type: "zombie",
    label: "Zombies",
    deckName: "Zombie Typal Deck with Off-Type Upgrade Slots",
    deckCards: [
      ["Swamp", 20],
      ["Walking Corpse", 4],
      ["Diregraf Ghoul", 4],
      ["Lord of the Accursed", 4],
      ["Lazotep Reaver", 4],
      ["Gray Ogre", 2],
      ["Hill Giant", 2],
    ],
    cases: [
      ["Gray Ogre", "Death Baron", "strict_contextual"],
      ["Hill Giant", "Cemetery Reaper", "strict_contextual"],
      ["Walking Corpse", "Lazotep Reaver", "strict_contextual"],
      ["Diregraf Ghoul", "Cryptbreaker", "strict_contextual"],
    ],
  }),
  typalSuiteDefinition({
    slug: "merfolk",
    type: "merfolk",
    label: "Merfolk",
    deckName: "Merfolk Typal Deck with Off-Type Upgrade Slots",
    deckCards: [
      ["Island", 20],
      ["Merfolk of the Pearl Trident", 4],
      ["Silvergill Adept", 4],
      ["Lord of Atlantis", 4],
      ["Master of the Pearl Trident", 4],
      ["Gray Ogre", 2],
      ["Hill Giant", 2],
    ],
    cases: [
      ["Gray Ogre", "Merfolk Trickster", "strict_contextual"],
      ["Hill Giant", "Merfolk Mistbinder", "strict_contextual"],
      [
        "Merfolk of the Pearl Trident",
        "Tide Shaper",
        "strict_contextual",
        "unchanged",
        "Both cards are Merfolk, so typal density should preserve their relative rank.",
      ],
      [
        "Merfolk of the Pearl Trident",
        "Mist-Cloaked Herald",
        "strict_contextual",
        "maintained",
        "The Merfolk candidate is already ranked #1 and should retain that position.",
      ],
    ],
  }),
  typalSuiteDefinition({
    slug: "soldiers",
    type: "soldier",
    label: "Soldiers",
    deckName: "Soldier Typal Deck with Off-Type Upgrade Slots",
    deckCards: [
      ["Plains", 20],
      ["Elite Vanguard", 4],
      ["Valiant Veteran", 4],
      ["Captain of the Watch", 3],
      ["Field Marshal", 4],
      ["Gray Ogre", 2],
      ["Hill Giant", 2],
    ],
    cases: [
      ["Gray Ogre", "Recruitment Officer", "strict_contextual"],
      ["Hill Giant", "Preeminent Captain", "strict_contextual"],
      ["Elite Vanguard", "Field Marshal", "strict_contextual"],
      ["Elite Vanguard", "Siege Veteran", "strict_contextual"],
    ],
  }),
  typalSuiteDefinition({
    slug: "vampires",
    type: "vampire",
    label: "Vampires",
    deckName: "Vampire Typal Deck with Off-Type Upgrade Slots",
    deckCards: [
      ["Swamp", 20],
      ["Vampire Nighthawk", 4],
      ["Gifted Aetherborn", 4],
      ["Blood Artist", 4],
      ["Captivating Vampire", 4],
      ["Gray Ogre", 2],
      ["Hill Giant", 2],
    ],
    cases: [
      ["Gray Ogre", "Falkenrath Gorger", "strict_contextual"],
      ["Hill Giant", "Stromkirk Captain", "strict_contextual"],
      ["Gifted Aetherborn", "Legion Lieutenant", "strict_contextual"],
      ["Gifted Aetherborn", "Vampire of the Dire Moon", "strict_contextual"],
    ],
  }),
  typalSuiteDefinition({
    slug: "dragons",
    type: "dragon",
    label: "Dragons",
    deckName: "Dragon Typal Deck with Off-Type Upgrade Slots",
    deckCards: [
      ["Mountain", 20],
      ["Shivan Dragon", 4],
      ["Dragon Whelp", 4],
      ["Thunderbreak Regent", 4],
      ["Lathliss, Dragon Queen", 2],
      ["Gray Ogre", 2],
      ["Hill Giant", 2],
    ],
    cases: [
      ["Gray Ogre", "Glorybringer", "strict_contextual"],
      ["Hill Giant", "Goldspan Dragon", "strict_contextual"],
      [
        "Shivan Dragon",
        "Drakuseth, Maw of Flames",
        "strict_contextual",
        "unchanged",
        "Both cards are Dragons, so typal density should preserve their relative rank.",
      ],
      ["Dragon Whelp", "Moonveil Regent", "strict_contextual"],
    ],
  }),
  typalSuiteDefinition({
    slug: "cats",
    type: "cat",
    label: "Cats",
    deckName: "Cat Typal Deck with Off-Type Upgrade Slots",
    deckCards: [
      ["Plains", 12],
      ["Forest", 8],
      ["Savannah Lions", 4],
      ["Leonin Skyhunter", 4],
      ["King of the Pride", 4],
      ["Qasali Pridemage", 4],
      ["Gray Ogre", 2],
      ["Hill Giant", 2],
    ],
    cases: [
      ["Gray Ogre", "Bronzehide Lion", "strict_contextual"],
      ["Hill Giant", "Regal Caracal", "strict_contextual"],
      ["Savannah Lions", "Adorned Pouncer", "strict_contextual"],
      ["Leonin Skyhunter", "Feline Sovereign", "strict_contextual"],
    ],
  }),
  typalSuiteDefinition({
    slug: "angels",
    type: "angel",
    label: "Angels",
    deckName: "Angel Typal Deck with Off-Type Upgrade Slots",
    deckCards: [
      ["Plains", 20],
      ["Serra Angel", 4],
      ["Angel of Vitality", 4],
      ["Resplendent Angel", 4],
      ["Bishop of Wings", 4],
      ["Gray Ogre", 2],
      ["Hill Giant", 2],
    ],
    cases: [
      ["Gray Ogre", "Baneslayer Angel", "strict_contextual"],
      ["Hill Giant", "Lyra Dawnbringer", "strict_contextual"],
      [
        "Bishop of Wings",
        "Righteous Valkyrie",
        "strict_contextual",
        "maintained",
        "The Angel candidate is already ranked #1 and should retain that position.",
      ],
      ["Serra Angel", "Inspiring Overseer", "strict_contextual"],
    ],
  }),
  typalSuiteDefinition({
    slug: "wizards",
    type: "wizard",
    label: "Wizards",
    deckName: "Wizard Typal Deck with Off-Type Upgrade Slots",
    deckCards: [
      ["Island", 20],
      ["Fugitive Wizard", 4],
      ["Faerie Seer", 4],
      ["Snapcaster Mage", 4],
      ["Baral, Chief of Compliance", 4],
      ["Gray Ogre", 2],
      ["Hill Giant", 2],
    ],
    cases: [
      ["Gray Ogre", "Academy Loremaster", "strict_contextual"],
      ["Hill Giant", "Aether Channeler", "strict_contextual"],
      ["Fugitive Wizard", "Augur of Bolas", "strict_contextual"],
      ["Fugitive Wizard", "Sage of Epityr", "strict_contextual"],
    ],
  }),
  typalSuiteDefinition({
    slug: "dinosaurs",
    type: "dinosaur",
    label: "Dinosaurs",
    deckName: "Dinosaur Typal Deck with Off-Type Upgrade Slots",
    deckCards: [
      ["Forest", 10],
      ["Mountain", 10],
      ["Colossal Dreadmaw", 4],
      ["Ripjaw Raptor", 4],
      ["Kinjalli's Caller", 4],
      ["Otepec Huntmaster", 4],
      ["Gray Ogre", 2],
      ["Hill Giant", 2],
    ],
    cases: [
      ["Gray Ogre", "Regisaur Alpha", "strict_contextual"],
      ["Hill Giant", "Marauding Raptor", "strict_contextual"],
      ["Kinjalli's Caller", "Ranging Raptors", "strict_contextual"],
      ["Otepec Huntmaster", "Thrashing Brontodon", "strict_contextual"],
    ],
  }),
  ...SYNERGY_SUITE_DEFINITIONS,
  ...EFFECT_COVERAGE_SUITE_DEFINITIONS,
  ...ROLE_PRESERVATION_SUITE_DEFINITIONS,
  ...ARCHETYPE_FIT_SUITE_DEFINITIONS,
];

function contentHash(value) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex");
}

function buildSetup(definition, contextCards) {
  const baselineKey = "core-taxonomy-v1-baseline";
  return {
    baseline_variant_key: baselineKey,
    mode: "RANKING",
    variants: [
      {
        variant_key: baselineKey,
        strategy_key: CORE_STRATEGY_KEY,
        config: {},
        modifiers: [],
      },
      {
        variant_key: `core-taxonomy-v1-${definition.slug}`,
        strategy_key: CORE_STRATEGY_KEY,
        config: {},
        modifiers: [
          {
            strategy_key: definition.modifierKey,
            config: definition.modifierConfig,
          },
        ],
      },
    ],
    thresholds: { score: 60, rank: 10 },
    candidate_policy: { max_candidates_per_source: 500 },
    context_name: definition.deckName,
    context_cards: contextCards,
    context_card_oracle_ids: contextCards.map((card) => card.oracle_id),
    test_changes: definition.cases.map(
      ([source, candidate, expectedLabel, expectedChange, expectedReason]) => ({
        source_name: source,
        candidate_name: candidate,
        expected_label: expectedLabel,
        expected_change: expectedChange ?? definition.expectedChange,
        expected_change_reason:
          expectedReason ?? definition.expectedChangeReason,
      }),
    ),
  };
}

function caseRecord(definition, cardsByName, entry, index) {
  const [
    sourceName,
    candidateName,
    expectedLabel,
    expectedChange = definition.expectedChange,
    expectedChangeReason = definition.expectedChangeReason,
  ] = entry;
  const source = cardsByName.get(sourceName.toLowerCase());
  const candidate = cardsByName.get(candidateName.toLowerCase());
  const strictLabels = new Set([
    "strict",
    "strict_contextual",
    "strict_with_type_caveat",
  ]);
  return {
    externalCaseKey: `${definition.slug}-${index + 1}`,
    caseType: "replacement",
    sourceName,
    candidateName,
    sourceOracleId: source.oracleId,
    candidateOracleId: candidate.oracleId,
    resolutionStatus: "RESOLVED",
    expectedLabel,
    expectedClassificationSet: [expectedLabel],
    relevanceGrade: strictLabels.has(expectedLabel) ? 3 : 2,
    includeInStrictTraining: strictLabels.has(expectedLabel),
    metadata: {
      benchmarkModifier: definition.modifierKey,
      deckName: definition.deckName,
      expectedChange,
      expectedChangeReason,
    },
    expectedClassification: expectedLabel,
    acceptableCandidates: [candidateName],
    humanLabel: expectedLabel,
    labelProvenance: "strategy-suite-fixture",
    notes: `Focused ${definition.modifierKey} benchmark change.`,
  };
}

async function main() {
  const requiredNames = [
    ...new Set(
      SUITE_DEFINITIONS.flatMap((definition) => [
        ...definition.deckCards.map(([name]) => name),
        ...definition.cases.flatMap(([source, candidate]) => [
          source,
          candidate,
        ]),
      ]),
    ),
  ];
  const cards = await db.card.findMany({
    where: { name: { in: requiredNames } },
    select: { oracleId: true, name: true },
  });
  const cardsByName = new Map(
    cards.map((card) => [card.name.toLowerCase(), card]),
  );
  const unresolvedNames = requiredNames.filter(
    (name) => !cardsByName.has(name.toLowerCase()),
  );
  if (unresolvedNames.length > 0) {
    throw new Error(
      `Required benchmark cards were not found: ${unresolvedNames.join(", ")}`,
    );
  }

  const plan = SUITE_DEFINITIONS.map((definition) => ({
    name: definition.name,
    datasetExternalKey: `strategy-suite-${definition.slug}`,
    deck: definition.deckName,
    deckCards: definition.deckCards.reduce(
      (total, [, quantity]) => total + quantity,
      0,
    ),
    changes: definition.cases.length,
  }));
  if (DRY_RUN) {
    console.log(JSON.stringify({ dryRun: true, suites: plan }, null, 2));
    return;
  }

  const updatedSuites = await db.$transaction(
    async (transaction) => {
      const results = [];
      for (const definition of SUITE_DEFINITIONS) {
        const contextCards = definition.deckCards
          .map(([name, quantity]) => ({
            oracle_id: cardsByName.get(name.toLowerCase()).oracleId,
            quantity,
          }))
          .sort((left, right) => left.oracle_id.localeCompare(right.oracle_id));
        const cases = definition.cases.map((entry, index) =>
          caseRecord(definition, cardsByName, entry, index),
        );
        const datasetExternalKey = `strategy-suite-${definition.slug}`;
        const datasetHash = contentHash(
          cases.map((entry) => ({
            sourceOracleId: entry.sourceOracleId,
            candidateOracleId: entry.candidateOracleId,
            expectedLabel: entry.expectedLabel,
            expectedChange: entry.metadata.expectedChange,
            expectedChangeReason: entry.metadata.expectedChangeReason,
          })),
        );

        const dataset = await transaction.evaluationDataset.upsert({
          where: {
            externalKey_revision: {
              externalKey: datasetExternalKey,
              revision: 1,
            },
          },
          create: {
            externalKey: datasetExternalKey,
            revision: 1,
            name: `${definition.name} — Focused Changes`,
            description: `${definition.description} Uses ${definition.deckName} as independent runtime context.`,
            sourceType: "MANUAL",
            schemaVersion: "strategy-suite-v2",
            contentHash: datasetHash,
          },
          update: {
            name: `${definition.name} — Focused Changes`,
            description: `${definition.description} Uses ${definition.deckName} as independent runtime context.`,
            sourceType: "MANUAL",
            schemaVersion: "strategy-suite-v2",
            contentHash: datasetHash,
          },
        });

        for (const evaluationCase of cases) {
          const { externalCaseKey, ...caseData } = evaluationCase;
          await transaction.evaluationCase.upsert({
            where: {
              datasetId_externalCaseKey: {
                datasetId: dataset.id,
                externalCaseKey,
              },
            },
            create: { datasetId: dataset.id, externalCaseKey, ...caseData },
            update: caseData,
          });
        }
        const storedCaseCount = await transaction.evaluationCase.count({
          where: { datasetId: dataset.id },
        });
        if (storedCaseCount !== cases.length) {
          throw new Error(
            `${definition.name} has ${storedCaseCount} stored cases but ${cases.length} are defined. Create a new dataset revision instead of deleting historical cases.`,
          );
        }

        const existingSuite = await transaction.evaluationSuite.findFirst({
          where: {
            name: { in: [definition.name, ...(definition.legacyNames ?? [])] },
          },
          orderBy: { createdAt: "asc" },
        });
        const suiteData = {
          datasetId: dataset.id,
          name: definition.name,
          description: `${definition.description} Deck: ${definition.deckName}. Focused changes: ${definition.cases.length}.`,
          setup: buildSetup(definition, contextCards),
        };
        const suite = existingSuite
          ? await transaction.evaluationSuite.update({
              where: { id: existingSuite.id },
              data: suiteData,
            })
          : await transaction.evaluationSuite.create({ data: suiteData });

        results.push({
          id: suite.id,
          name: suite.name,
          datasetId: dataset.id,
          datasetExternalKey,
          deck: definition.deckName,
          deckCards: contextCards.reduce(
            (total, card) => total + card.quantity,
            0,
          ),
          changes: definition.cases.map(
            ([source, candidate]) => `${source} -> ${candidate}`,
          ),
        });
      }

      return results;
    },
    { timeout: 120_000 },
  );

  const typalSuites = updatedSuites.filter((suite) =>
    suite.datasetExternalKey.startsWith("strategy-suite-typal-density"),
  );
  const manaCurveSuites = updatedSuites.filter((suite) =>
    suite.datasetExternalKey.startsWith("strategy-suite-mana-curve-fit"),
  );
  const budgetSuites = updatedSuites.filter((suite) =>
    suite.datasetExternalKey.startsWith("strategy-suite-budget-efficiency"),
  );
  const colorBalanceSuites = updatedSuites.filter((suite) =>
    suite.datasetExternalKey.startsWith("strategy-suite-color-balance"),
  );
  const valueUpgradeSuites = updatedSuites.filter((suite) =>
    suite.datasetExternalKey.startsWith("strategy-suite-value-upgrade"),
  );
  const blingUpgradeSuites = updatedSuites.filter((suite) =>
    suite.datasetExternalKey.startsWith("strategy-suite-bling-upgrade"),
  );
  const synergySuites = updatedSuites.filter((suite) =>
    suite.datasetExternalKey.startsWith("strategy-suite-synergy"),
  );
  const effectCoverageSuites = updatedSuites.filter((suite) =>
    suite.datasetExternalKey.startsWith("strategy-suite-effect-coverage"),
  );
  const rolePreservationSuites = updatedSuites.filter((suite) =>
    suite.datasetExternalKey.startsWith("strategy-suite-role-preservation"),
  );
  const archetypeFitSuites = updatedSuites.filter((suite) =>
    suite.datasetExternalKey.startsWith("strategy-suite-archetype-fit"),
  );
  const ungroupedSuites = updatedSuites.filter(
    (suite) =>
      !suite.datasetExternalKey.startsWith("strategy-suite-typal-density") &&
      !suite.datasetExternalKey.startsWith("strategy-suite-mana-curve-fit") &&
      !suite.datasetExternalKey.startsWith(
        "strategy-suite-budget-efficiency",
      ) &&
      !suite.datasetExternalKey.startsWith("strategy-suite-color-balance") &&
      !suite.datasetExternalKey.startsWith("strategy-suite-value-upgrade") &&
      !suite.datasetExternalKey.startsWith("strategy-suite-bling-upgrade") &&
      !suite.datasetExternalKey.startsWith("strategy-suite-synergy") &&
      !suite.datasetExternalKey.startsWith("strategy-suite-effect-coverage") &&
      !suite.datasetExternalKey.startsWith(
        "strategy-suite-role-preservation",
      ) &&
      !suite.datasetExternalKey.startsWith("strategy-suite-archetype-fit"),
  );
  const typalGroupName = "Typal Density Group";
  const existingTypalGroup = await db.evaluationSuiteGroup.findFirst({
    where: { name: typalGroupName },
    orderBy: { createdAt: "asc" },
  });
  const typalMembers = typalSuites.map((suite, position) => ({
    suiteId: suite.id,
    position,
  }));
  const typalGroup = existingTypalGroup
    ? await db.evaluationSuiteGroup.update({
        where: { id: existingTypalGroup.id },
        data: {
          description:
            "Full typal-density benchmarks for Goblins and ten additional creature types.",
          members: { deleteMany: {}, create: typalMembers },
        },
      })
    : await db.evaluationSuiteGroup.create({
        data: {
          datasetId: typalSuites[0].datasetId,
          name: typalGroupName,
          description:
            "Full typal-density benchmarks for Goblins and ten additional creature types.",
          members: { create: typalMembers },
        },
      });

  const upsertUpgradeGroup = async ({ name, description, suites }) => {
    const existing = await db.evaluationSuiteGroup.findFirst({
      where: { name },
      orderBy: { createdAt: "asc" },
    });
    const members = suites.map((suite, position) => ({
      suiteId: suite.id,
      position,
    }));
    const group = existing
      ? await db.evaluationSuiteGroup.update({
          where: { id: existing.id },
          data: {
            description,
            members: { deleteMany: {}, create: members },
          },
        })
      : await db.evaluationSuiteGroup.create({
          data: {
            datasetId: suites[0].datasetId,
            name,
            description,
            members: { create: members },
          },
        });
    return { group, members };
  };
  const valueUpgradeGrouping = await upsertUpgradeGroup({
    name: "Value Upgrade Group",
    description:
      "Ten value-upgrade categories that reward meaningful deck improvements while keeping price premiums modest.",
    suites: valueUpgradeSuites,
  });
  const blingUpgradeGrouping = await upsertUpgradeGroup({
    name: "Bling Upgrade Group",
    description:
      "Ten collector-upgrade categories that reward premium and older choices only when they remain practically available.",
    suites: blingUpgradeSuites,
  });
  const synergyGrouping = await upsertUpgradeGroup({
    name: "Synergy Group",
    description:
      "Synergy benchmarks covering the original cycling fixture plus ten additional keyword and deck-context interactions.",
    suites: synergySuites,
  });
  const effectCoverageGrouping = await upsertUpgradeGroup({
    name: "Effect Coverage Group",
    description:
      "Effect-coverage benchmarks covering the original mixed-role fixture plus ten focused deck shortages.",
    suites: effectCoverageSuites,
  });
  const rolePreservationGrouping = await upsertUpgradeGroup({
    name: "Role Preservation Group",
    description:
      "Role-preservation benchmarks covering the original control fixture plus ten focused functional roles.",
    suites: rolePreservationSuites,
  });
  const archetypeFitGrouping = await upsertUpgradeGroup({
    name: "Archetype Fit Group",
    description:
      "Archetype-fit benchmarks covering the original artifact fixture plus ten additional deck archetypes.",
    suites: archetypeFitSuites,
  });

  const budgetGroupName = "Budget Efficiency Group";
  const existingBudgetGroup = await db.evaluationSuiteGroup.findFirst({
    where: { name: budgetGroupName },
    orderBy: { createdAt: "asc" },
  });
  const budgetMembers = budgetSuites.map((suite, position) => ({
    suiteId: suite.id,
    position,
  }));
  const budgetGroup = existingBudgetGroup
    ? await db.evaluationSuiteGroup.update({
        where: { id: existingBudgetGroup.id },
        data: {
          description:
            "Budget-efficiency benchmarks with nested value-upgrade and bling-upgrade collections.",
          members: { deleteMany: {}, create: budgetMembers },
          childMemberships: {
            deleteMany: {},
            create: [
              { childGroupId: valueUpgradeGrouping.group.id, position: 0 },
              { childGroupId: blingUpgradeGrouping.group.id, position: 1 },
            ],
          },
        },
      })
    : await db.evaluationSuiteGroup.create({
        data: {
          datasetId: budgetSuites[0].datasetId,
          name: budgetGroupName,
          description:
            "Budget-efficiency benchmarks with nested value-upgrade and bling-upgrade collections.",
          members: { create: budgetMembers },
          childMemberships: {
            create: [
              { childGroupId: valueUpgradeGrouping.group.id, position: 0 },
              { childGroupId: blingUpgradeGrouping.group.id, position: 1 },
            ],
          },
        },
      });

  const manaCurveGroupName = "Mana Curve Fit Group";
  const existingManaCurveGroup = await db.evaluationSuiteGroup.findFirst({
    where: { name: manaCurveGroupName },
    orderBy: { createdAt: "asc" },
  });
  const manaCurveMembers = manaCurveSuites.map((suite, position) => ({
    suiteId: suite.id,
    position,
  }));
  const manaCurveGroup = existingManaCurveGroup
    ? await db.evaluationSuiteGroup.update({
        where: { id: existingManaCurveGroup.id },
        data: {
          description:
            "Mana-curve benchmarks covering individual mana values and mixed curve shapes.",
          members: { deleteMany: {}, create: manaCurveMembers },
        },
      })
    : await db.evaluationSuiteGroup.create({
        data: {
          datasetId: manaCurveSuites[0].datasetId,
          name: manaCurveGroupName,
          description:
            "Mana-curve benchmarks covering individual mana values and mixed curve shapes.",
          members: { create: manaCurveMembers },
        },
      });

  const colorBalanceGroupName = "Color Balance Group";
  const existingColorBalanceGroup = await db.evaluationSuiteGroup.findFirst({
    where: { name: colorBalanceGroupName },
    orderBy: { createdAt: "asc" },
  });
  const colorBalanceMembers = colorBalanceSuites.map((suite, position) => ({
    suiteId: suite.id,
    position,
  }));
  const colorBalanceGroup = existingColorBalanceGroup
    ? await db.evaluationSuiteGroup.update({
        where: { id: existingColorBalanceGroup.id },
        data: {
          description:
            "All 26 unique two- through five-color combinations plus six alternate synergy archetypes, each intentionally color-heavy and in need of balance.",
          members: { deleteMany: {}, create: colorBalanceMembers },
        },
      })
    : await db.evaluationSuiteGroup.create({
        data: {
          datasetId: colorBalanceSuites[0].datasetId,
          name: colorBalanceGroupName,
          description:
            "All 26 unique two- through five-color combinations plus six alternate synergy archetypes, each intentionally color-heavy and in need of balance.",
          members: { create: colorBalanceMembers },
        },
      });

  const benchmarkGroupName = "Core Taxonomy v1 — Modifier Strategy Benchmarks";
  const existingBenchmarkGroup = await db.evaluationSuiteGroup.findFirst({
    where: { name: benchmarkGroupName },
    orderBy: { createdAt: "asc" },
  });
  const benchmarkMembers = ungroupedSuites.map((suite, position) => ({
    suiteId: suite.id,
    position,
  }));
  const benchmarkGroup = existingBenchmarkGroup
    ? await db.evaluationSuiteGroup.update({
        where: { id: existingBenchmarkGroup.id },
        data: {
          description:
            "All saved Core Taxonomy v1 modifier strategy benchmarks.",
          members: {
            deleteMany: {},
            create: benchmarkMembers,
          },
          childMemberships: {
            deleteMany: {},
            create: [
              { childGroupId: typalGroup.id, position: 0 },
              { childGroupId: manaCurveGroup.id, position: 1 },
              { childGroupId: budgetGroup.id, position: 2 },
              { childGroupId: colorBalanceGroup.id, position: 3 },
              { childGroupId: synergyGrouping.group.id, position: 4 },
              { childGroupId: effectCoverageGrouping.group.id, position: 5 },
              { childGroupId: rolePreservationGrouping.group.id, position: 6 },
              { childGroupId: archetypeFitGrouping.group.id, position: 7 },
            ],
          },
        },
      })
    : await db.evaluationSuiteGroup.create({
        data: {
          datasetId: updatedSuites[0].datasetId,
          name: benchmarkGroupName,
          description:
            "All saved Core Taxonomy v1 modifier strategy benchmarks.",
          members: { create: benchmarkMembers },
          childMemberships: {
            create: [
              { childGroupId: typalGroup.id, position: 0 },
              { childGroupId: manaCurveGroup.id, position: 1 },
              { childGroupId: budgetGroup.id, position: 2 },
              { childGroupId: colorBalanceGroup.id, position: 3 },
              { childGroupId: synergyGrouping.group.id, position: 4 },
              { childGroupId: effectCoverageGrouping.group.id, position: 5 },
              { childGroupId: rolePreservationGrouping.group.id, position: 6 },
              { childGroupId: archetypeFitGrouping.group.id, position: 7 },
            ],
          },
        },
      });

  const preparationJobs = [];
  if (QUEUE_PREPARATION) {
    const activeJobs = await db.job.findMany({
      where: {
        type: "evaluation_prepare",
        status: { in: ["PENDING", "RUNNING"] },
      },
      orderBy: { submittedAt: "desc" },
      take: 100,
    });
    for (const suite of updatedSuites) {
      const existingJob = activeJobs.find((job) => {
        const payload = job.payload;
        return (
          payload &&
          typeof payload === "object" &&
          !Array.isArray(payload) &&
          payload.datasetId === suite.datasetId
        );
      });
      const job =
        existingJob ??
        (await db.job.create({
          data: {
            type: "evaluation_prepare",
            status: "PENDING",
            payload: {
              datasetId: suite.datasetId,
              required_analysis_version: "1.0",
              queue_missing_pairs: true,
            },
          },
        }));
      preparationJobs.push({
        datasetExternalKey: suite.datasetExternalKey,
        jobId: job.id,
        status: job.status,
        reused: Boolean(existingJob),
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        dryRun: false,
        suites: updatedSuites,
        suiteGroup: {
          id: benchmarkGroup.id,
          name: benchmarkGroup.name,
          suites: updatedSuites.length,
          nestedGroups: 8,
        },
        typalGroup: {
          id: typalGroup.id,
          name: typalGroup.name,
          suites: typalMembers.length,
        },
        manaCurveGroup: {
          id: manaCurveGroup.id,
          name: manaCurveGroup.name,
          suites: manaCurveMembers.length,
        },
        budgetGroup: {
          id: budgetGroup.id,
          name: budgetGroup.name,
          suites: budgetMembers.length,
        },
        valueUpgradeGroup: {
          id: valueUpgradeGrouping.group.id,
          name: valueUpgradeGrouping.group.name,
          suites: valueUpgradeGrouping.members.length,
        },
        blingUpgradeGroup: {
          id: blingUpgradeGrouping.group.id,
          name: blingUpgradeGrouping.group.name,
          suites: blingUpgradeGrouping.members.length,
        },
        colorBalanceGroup: {
          id: colorBalanceGroup.id,
          name: colorBalanceGroup.name,
          suites: colorBalanceMembers.length,
        },
        synergyGroup: {
          id: synergyGrouping.group.id,
          name: synergyGrouping.group.name,
          suites: synergyGrouping.members.length,
        },
        effectCoverageGroup: {
          id: effectCoverageGrouping.group.id,
          name: effectCoverageGrouping.group.name,
          suites: effectCoverageGrouping.members.length,
        },
        rolePreservationGroup: {
          id: rolePreservationGrouping.group.id,
          name: rolePreservationGrouping.group.name,
          suites: rolePreservationGrouping.members.length,
        },
        archetypeFitGroup: {
          id: archetypeFitGrouping.group.id,
          name: archetypeFitGrouping.group.name,
          suites: archetypeFitGrouping.members.length,
        },
        preparationJobs,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
