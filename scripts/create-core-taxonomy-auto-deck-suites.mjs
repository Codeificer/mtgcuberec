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
const DRY_RUN = process.argv.includes("--dry-run");
const CORE_STRATEGY_KEY = "replacement-core-taxonomy-v1";
const GROUP_NAME = "Core Taxonomy v1 — Automatic Deck Changes";
const CORE_TAXONOMY_CHILD_GROUP_NAME = "Core Taxonomy v1";
const BENCHMARK_GROUP_NAME = "Core Taxonomy v1 — Modifier Strategy Benchmarks";

const definitions = [
  {
    slug: "goblin-typal",
    label: "Goblin Typal Rebuild",
    deckName: "Goblin Deck with Off-Type Creatures",
    requestedChange:
      "Increase Goblin typal density by replacing off-type or weaker creatures with stronger Goblin cards.",
    maxChanges: 2,
    modifierKey: "modifier-typal-density-v1",
    modifierConfig: {
      targetCreatureTypes: ["goblin"],
      minimumContextCount: 2,
      hardExcludeOffType: true,
      minimumBaseScoreForBonus: 0,
    },
    deckCards: [
      ["Mountain", 20],
      ["Goblin Piker", 4],
      ["Goblin Chieftain", 4],
      ["Goblin Warchief", 4],
      ["Gray Ogre", 4],
      ["Nest Robber", 4],
    ],
  },
  {
    slug: "elf-typal",
    label: "Elf Typal Rebuild",
    deckName: "Elf Deck with Generic Green Creatures",
    requestedChange:
      "Increase Elf typal density by replacing generic creatures with synergistic Elf cards.",
    maxChanges: 3,
    modifierKey: "modifier-typal-density-v1",
    modifierConfig: {
      targetCreatureTypes: ["elf"],
      minimumContextCount: 2,
      hardExcludeOffType: true,
      minimumBaseScoreForBonus: 0,
    },
    deckCards: [
      ["Forest", 20],
      ["Llanowar Elves", 4],
      ["Elvish Mystic", 4],
      ["Elvish Archdruid", 4],
      ["Runeclaw Bear", 4],
      ["Grizzly Bears", 4],
    ],
  },
  {
    slug: "dinosaur-typal",
    label: "Dinosaur Typal Rebuild",
    deckName: "Dinosaur Ramp Deck with Generic Finishers",
    requestedChange:
      "Replace generic creatures with Dinosaurs that preserve the ramp-and-large-threat game plan.",
    maxChanges: 2,
    modifierKey: "modifier-typal-density-v1",
    modifierConfig: {
      targetCreatureTypes: ["dinosaur"],
      minimumContextCount: 2,
      hardExcludeOffType: true,
      minimumBaseScoreForBonus: 0,
    },
    deckCards: [
      ["Forest", 10],
      ["Mountain", 10],
      ["Colossal Dreadmaw", 4],
      ["Ripjaw Raptor", 4],
      ["Kinjalli's Caller", 4],
      ["Otepec Huntmaster", 4],
      ["Hill Giant", 2],
      ["Gray Ogre", 2],
    ],
  },
  {
    slug: "lower-aggro-curve",
    label: "Lower an Aggro Curve",
    deckName: "Red Aggro Deck with Too Many Expensive Creatures",
    requestedChange:
      "Lower the mana curve, prioritizing one- and two-mana replacements without changing each card's job unnecessarily.",
    maxChanges: 4,
    modifierKey: "modifier-mana-curve-fit-v1",
    modifierConfig: {
      targetMode: "EXPLICIT",
      targetCurve: { 0: 20, 1: 6, 2: 8, 3: 4, 4: 2, 5: 0, 6: 0 },
      minimumBaseScoreForBonus: 0,
    },
    deckCards: [
      ["Mountain", 20],
      ["Goblin Piker", 4],
      ["Gray Ogre", 4],
      ["Hill Giant", 4],
      ["Fire Elemental", 4],
      ["Shivan Dragon", 4],
    ],
  },
  {
    slug: "add-ramp-finishers",
    label: "Add Ramp Finishers",
    deckName: "Green Ramp Deck without Enough Payoffs",
    requestedChange:
      "Keep the early mana creatures but replace redundant small bodies with four- through six-mana finishers.",
    maxChanges: 3,
    modifierKey: "modifier-mana-curve-fit-v1",
    modifierConfig: {
      targetMode: "EXPLICIT",
      targetCurve: { 0: 20, 1: 8, 2: 4, 3: 2, 4: 2, 5: 2, 6: 2 },
      minimumBaseScoreForBonus: 0,
    },
    deckCards: [
      ["Forest", 20],
      ["Llanowar Elves", 4],
      ["Elvish Mystic", 4],
      ["Fyndhorn Elves", 4],
      ["Runeclaw Bear", 4],
      ["Grizzly Bears", 4],
    ],
  },
  {
    slug: "red-green-balance",
    label: "Balance Red-Green Ramp",
    deckName: "Red-Heavy Gruul Ramp Deck",
    requestedChange:
      "Balance this red-green deck toward equal color representation while preserving green ramp into large threats.",
    maxChanges: 3,
    modifierKey: "modifier-color-balance-v1",
    modifierConfig: {
      targetShares: { R: 0.5, G: 0.5 },
      minimumBaseScoreForBonus: 0,
    },
    deckCards: [
      ["Mountain", 12],
      ["Forest", 4],
      ["Goblin Piker", 3],
      ["Shock", 3],
      ["Faithless Looting", 3],
      ["Open Fire", 3],
      ["Lightning Bolt", 2],
      ["Goblin Bombardment", 2],
      ["Fling", 2],
      ["Cultivate", 1],
      ["Llanowar Elves", 1],
      ["Colossal Dreadmaw", 1],
    ],
  },
  {
    slug: "blue-black-balance",
    label: "Balance Blue-Black Graveyard",
    deckName: "Blue-Heavy Dimir Graveyard Deck",
    requestedChange:
      "Balance blue and black while keeping blue self-mill feeding black graveyard recursion and removal.",
    maxChanges: 3,
    modifierKey: "modifier-color-balance-v1",
    modifierConfig: {
      targetShares: { U: 0.5, B: 0.5 },
      minimumBaseScoreForBonus: 0,
    },
    deckCards: [
      ["Island", 12],
      ["Swamp", 4],
      ["Coral Eel", 3],
      ["Pongify", 3],
      ["Divination", 3],
      ["Cancel", 3],
      ["Merfolk Looter", 2],
      ["Thought Scour", 2],
      ["Counterspell", 2],
      ["Reanimate", 1],
      ["Raise Dead", 1],
      ["Blood Artist", 1],
    ],
  },
  {
    slug: "control-effect-coverage",
    label: "Fill Control Coverage Gaps",
    deckName: "Azorius Control Deck Missing Interaction",
    requestedChange:
      "Replace redundant cards with functionally credible options that add removal, card draw, and board-wipe coverage.",
    maxChanges: 3,
    modifierKey: "modifier-effect-coverage-v1",
    modifierConfig: {
      targetMinimums: { removal: 5, "card draw": 5, "board wipe": 2 },
      minimumBaseScoreForBonus: 0,
    },
    deckCards: [
      ["Island", 10],
      ["Plains", 10],
      ["Cancel", 4],
      ["Divination", 4],
      ["Coral Eel", 4],
      ["Silvercoat Lion", 4],
      ["Inspiring Overseer", 4],
    ],
  },
];

function hash(value) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex");
}

function setupFor(definition, contextCards) {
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
        variant_key: `core-taxonomy-v1-auto-${definition.slug}`,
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
    requested_change: definition.requestedChange,
    automatic_replacements: { max_changes: definition.maxChanges },
  };
}

const REQUESTED_CHANGES_BY_MODIFIER = {
  "modifier-synergy-v1":
    "Suggest valid replacements that improve this deck's keyword and rules-text synergies without sacrificing functional quality.",
  "modifier-mana-curve-fit-v1":
    "Suggest valid replacements that improve this deck's mana curve while preserving each outgoing card's role.",
  "modifier-budget-efficiency-v1":
    "Suggest valid less-expensive replacements that preserve the deck's function and card quality.",
  "modifier-value-upgrade-v1":
    "Suggest valid quality upgrades whose improvement justifies only a modest price premium.",
  "modifier-bling-upgrade-v1":
    "Suggest valid premium or older upgrades that preserve deck quality and remain practically available.",
  "modifier-color-balance-v1":
    "Suggest valid role-preserving replacements that improve the deck's configured color balance.",
  "modifier-effect-coverage-v1":
    "Suggest valid replacements that fill the deck's configured effect-coverage gaps while preserving functional quality.",
  "modifier-role-preservation-v1":
    "Suggest valid upgrades that preserve the outgoing cards' functional roles and reject role-breaking swaps.",
  "modifier-archetype-fit-v1":
    "Suggest valid role-credible replacements that strengthen this deck's configured archetype.",
  "modifier-typal-density-v1":
    "Suggest valid replacements that increase the deck's configured creature-type density while preserving useful roles.",
};

function modifierFromSetup(setup) {
  if (!setup || typeof setup !== "object" || Array.isArray(setup)) return null;
  const variants = Array.isArray(setup.variants) ? setup.variants : [];
  for (const variant of variants) {
    const modifiers = Array.isArray(variant?.modifiers)
      ? variant.modifiers
      : [];
    if (modifiers.length > 0) return { variant, modifier: modifiers[0] };
  }
  return null;
}

function mirroredSetup(sourceSuite, requestedChange) {
  const sourceSetup = sourceSuite.setup;
  const selected = modifierFromSetup(sourceSetup);
  if (!selected) {
    throw new Error(`No modifier variant found for ${sourceSuite.name}`);
  }
  const baselineVariant =
    sourceSetup.variants.find(
      (variant) => variant.variant_key === sourceSetup.baseline_variant_key,
    ) ?? sourceSetup.variants[0];
  const mirrorKey = `automatic-${selected.variant.variant_key}`;
  return {
    baseline_variant_key: baselineVariant.variant_key,
    mode: "RANKING",
    variants: [
      baselineVariant,
      { ...selected.variant, variant_key: mirrorKey },
    ],
    thresholds: sourceSetup.thresholds ?? { score: 60, rank: 10 },
    candidate_policy: sourceSetup.candidate_policy ?? {
      max_candidates_per_source: 500,
    },
    context_name: sourceSetup.context_name ?? sourceSuite.name,
    context_cards: sourceSetup.context_cards ?? [],
    context_card_oracle_ids: sourceSetup.context_card_oracle_ids ?? [],
    requested_change: requestedChange,
    automatic_replacements: { max_changes: 3 },
  };
}

async function loadBenchmarkHierarchy() {
  const root = await db.evaluationSuiteGroup.findFirst({
    where: { name: BENCHMARK_GROUP_NAME },
    orderBy: { createdAt: "asc" },
  });
  if (!root) {
    throw new Error(
      `Run create-core-taxonomy-modifier-suites.mjs before this script; ${BENCHMARK_GROUP_NAME} was not found.`,
    );
  }
  const groups = await db.evaluationSuiteGroup.findMany({
    include: {
      members: {
        orderBy: { position: "asc" },
        include: { suite: { include: { dataset: true } } },
      },
      childMemberships: { orderBy: { position: "asc" } },
    },
  });
  const groupsById = new Map(groups.map((group) => [group.id, group]));
  const descendants = [];
  const visited = new Set();
  const visit = (groupId) => {
    if (visited.has(groupId)) return;
    visited.add(groupId);
    const group = groupsById.get(groupId);
    if (!group) return;
    descendants.push(group);
    for (const child of group.childMemberships) visit(child.childGroupId);
  };
  const rootRecord = groupsById.get(root.id);
  for (const child of rootRecord?.childMemberships ?? []) {
    visit(child.childGroupId);
  }
  return { root: rootRecord, descendants, groupsById };
}

async function createMirroredAutomaticSuites(hierarchy) {
  const suitesBySourceGroupId = new Map();
  for (const sourceGroup of hierarchy.descendants) {
    const mirrored = [];
    for (const member of sourceGroup.members) {
      const sourceSuite = member.suite;
      const selected = modifierFromSetup(sourceSuite.setup);
      if (!selected) continue;
      const modifierKey = selected.modifier.strategy_key;
      const requestedChange =
        REQUESTED_CHANGES_BY_MODIFIER[modifierKey] ??
        "Suggest valid deck improvements without preselecting either side of any change.";
      const setup = mirroredSetup(sourceSuite, requestedChange);
      const externalKey = `automatic-${sourceSuite.dataset.externalKey}`;
      const suiteName = `Automatic Deck Changes — ${sourceSuite.name}`;
      const dataset = await db.evaluationDataset.upsert({
        where: { externalKey_revision: { externalKey, revision: 1 } },
        create: {
          externalKey,
          revision: 1,
          name: `${suiteName} — Deck-Only Input`,
          description: `Mirrors ${sourceSuite.name} with one deck, no predetermined card changes, and an automatic request for valid suggestions.`,
          sourceType: "MANUAL",
          schemaVersion: "automatic-deck-replacement-v1",
          contentHash: hash({ setup, sourceSuiteId: sourceSuite.id }),
        },
        update: {
          name: `${suiteName} — Deck-Only Input`,
          description: `Mirrors ${sourceSuite.name} with one deck, no predetermined card changes, and an automatic request for valid suggestions.`,
          sourceType: "MANUAL",
          schemaVersion: "automatic-deck-replacement-v1",
          contentHash: hash({ setup, sourceSuiteId: sourceSuite.id }),
        },
      });
      await db.evaluationCase.upsert({
        where: {
          datasetId_externalCaseKey: {
            datasetId: dataset.id,
            externalCaseKey: "automatic-plan",
          },
        },
        create: {
          datasetId: dataset.id,
          externalCaseKey: "automatic-plan",
          caseType: "deck_replacement",
          sourceName: setup.context_name,
          candidateName: requestedChange,
          sourceOracleId: null,
          candidateOracleId: null,
          resolutionStatus: "RESOLVED",
          expectedLabel: "strict_contextual",
          expectedClassificationSet: ["STRICT_UPGRADE"],
          relevanceGrade: 3,
          includeInStrictTraining: false,
          metadata: {
            requestedChange,
            maxChanges: 3,
            deckName: setup.context_name,
            benchmarkModifier: modifierKey,
            sourceBenchmarkSuiteId: sourceSuite.id,
            expectedChange: "maintained",
            expectedChangeReason:
              "A valid automatic plan should remain at the best validation rank while selecting its own outgoing and incoming cards.",
          },
          notes:
            "Deck-level mirror test: no outgoing or incoming replacement card is selected in advance.",
        },
        update: {
          caseType: "deck_replacement",
          sourceName: setup.context_name,
          candidateName: requestedChange,
          sourceOracleId: null,
          candidateOracleId: null,
          resolutionStatus: "RESOLVED",
          expectedLabel: "strict_contextual",
          expectedClassificationSet: ["STRICT_UPGRADE"],
          relevanceGrade: 3,
          includeInStrictTraining: false,
          metadata: {
            requestedChange,
            maxChanges: 3,
            deckName: setup.context_name,
            benchmarkModifier: modifierKey,
            sourceBenchmarkSuiteId: sourceSuite.id,
            expectedChange: "maintained",
            expectedChangeReason:
              "A valid automatic plan should remain at the best validation rank while selecting its own outgoing and incoming cards.",
          },
          notes:
            "Deck-level mirror test: no outgoing or incoming replacement card is selected in advance.",
        },
      });
      const suite = await db.evaluationSuite.upsert({
        where: { datasetId_name: { datasetId: dataset.id, name: suiteName } },
        create: {
          datasetId: dataset.id,
          name: suiteName,
          description: `${requestedChange} The engine selects up to three changes from the supplied deck.`,
          setup,
        },
        update: {
          description: `${requestedChange} The engine selects up to three changes from the supplied deck.`,
          setup,
        },
      });
      mirrored.push({ suite, dataset, sourceSuite });
    }
    suitesBySourceGroupId.set(sourceGroup.id, mirrored);
  }
  return suitesBySourceGroupId;
}

async function main() {
  const requiredNames = [
    ...new Set(
      definitions.flatMap((definition) =>
        definition.deckCards.map(([name]) => name),
      ),
    ),
  ];
  const cards = await db.card.findMany({
    where: { name: { in: requiredNames } },
    select: { oracleId: true, name: true },
  });
  const cardsByName = new Map(
    cards.map((card) => [card.name.toLowerCase(), card]),
  );
  const missing = requiredNames.filter(
    (name) => !cardsByName.has(name.toLowerCase()),
  );
  if (missing.length)
    throw new Error(`Deck cards not found: ${missing.join(", ")}`);
  const benchmarkHierarchy = await loadBenchmarkHierarchy();

  if (DRY_RUN) {
    console.log(
      JSON.stringify(
        {
          group: GROUP_NAME,
          suites: definitions.map((definition) => ({
            name: `Core Taxonomy v1 — Automatic Deck Changes — ${definition.label}`,
            deck: definition.deckName,
            requestedChange: definition.requestedChange,
            maxChanges: definition.maxChanges,
          })),
          mirroredGroups: benchmarkHierarchy.descendants.map((group) => ({
            name: group.name,
            suites: group.members.length,
            nestedGroups: group.childMemberships.length,
          })),
        },
        null,
        2,
      ),
    );
    return;
  }

  const suites = [];
  for (const definition of definitions) {
    const contextCards = definition.deckCards
      .map(([name, quantity]) => ({
        oracle_id: cardsByName.get(name.toLowerCase()).oracleId,
        quantity,
      }))
      .sort((left, right) => left.oracle_id.localeCompare(right.oracle_id));
    const externalKey = `strategy-suite-auto-deck-${definition.slug}`;
    const suiteName = `Core Taxonomy v1 — Automatic Deck Changes — ${definition.label}`;
    const dataset = await db.evaluationDataset.upsert({
      where: { externalKey_revision: { externalKey, revision: 1 } },
      create: {
        externalKey,
        revision: 1,
        name: `${suiteName} — Deck-Only Input`,
        description: `Supplies only ${definition.deckName} and the requested change. The replacement engine chooses both sides of every swap.`,
        sourceType: "MANUAL",
        schemaVersion: "automatic-deck-replacement-v1",
        contentHash: hash({
          contextCards,
          requestedChange: definition.requestedChange,
          maxChanges: definition.maxChanges,
          modifierKey: definition.modifierKey,
          modifierConfig: definition.modifierConfig,
        }),
      },
      update: {
        name: `${suiteName} — Deck-Only Input`,
        description: `Supplies only ${definition.deckName} and the requested change. The replacement engine chooses both sides of every swap.`,
        sourceType: "MANUAL",
        schemaVersion: "automatic-deck-replacement-v1",
        contentHash: hash({
          contextCards,
          requestedChange: definition.requestedChange,
          maxChanges: definition.maxChanges,
          modifierKey: definition.modifierKey,
          modifierConfig: definition.modifierConfig,
        }),
      },
    });

    const evaluationCase = await db.evaluationCase.upsert({
      where: {
        datasetId_externalCaseKey: {
          datasetId: dataset.id,
          externalCaseKey: `${definition.slug}-automatic-plan`,
        },
      },
      create: {
        datasetId: dataset.id,
        externalCaseKey: `${definition.slug}-automatic-plan`,
        caseType: "deck_replacement",
        sourceName: definition.deckName,
        candidateName: definition.requestedChange,
        sourceOracleId: null,
        candidateOracleId: null,
        resolutionStatus: "RESOLVED",
        expectedLabel: "strict_contextual",
        expectedClassificationSet: ["STRICT_UPGRADE"],
        relevanceGrade: 3,
        includeInStrictTraining: false,
        metadata: {
          requestedChange: definition.requestedChange,
          maxChanges: definition.maxChanges,
          deckName: definition.deckName,
          benchmarkModifier: definition.modifierKey,
          expectedChange: "maintained",
          expectedChangeReason:
            "A valid automatic plan should remain at the best possible validation rank while changing which swaps are selected for the requested goal.",
        },
        notes:
          "Deck-level test: no outgoing or incoming replacement card is selected in advance.",
      },
      update: {
        caseType: "deck_replacement",
        sourceName: definition.deckName,
        candidateName: definition.requestedChange,
        sourceOracleId: null,
        candidateOracleId: null,
        resolutionStatus: "RESOLVED",
        expectedLabel: "strict_contextual",
        expectedClassificationSet: ["STRICT_UPGRADE"],
        relevanceGrade: 3,
        includeInStrictTraining: false,
        metadata: {
          requestedChange: definition.requestedChange,
          maxChanges: definition.maxChanges,
          deckName: definition.deckName,
          benchmarkModifier: definition.modifierKey,
          expectedChange: "maintained",
          expectedChangeReason:
            "A valid automatic plan should remain at the best possible validation rank while changing which swaps are selected for the requested goal.",
        },
        notes:
          "Deck-level test: no outgoing or incoming replacement card is selected in advance.",
      },
    });
    const suite = await db.evaluationSuite.upsert({
      where: { datasetId_name: { datasetId: dataset.id, name: suiteName } },
      create: {
        datasetId: dataset.id,
        name: suiteName,
        description: `${definition.requestedChange} The test asks for ${definition.maxChanges} automatically selected changes.`,
        setup: setupFor(definition, contextCards),
      },
      update: {
        description: `${definition.requestedChange} The test asks for ${definition.maxChanges} automatically selected changes.`,
        setup: setupFor(definition, contextCards),
      },
    });
    suites.push({ suite, dataset, evaluationCase });
  }
  const mirroredSuitesByGroup =
    await createMirroredAutomaticSuites(benchmarkHierarchy);

  const existingGroup = await db.evaluationSuiteGroup.findFirst({
    where: { name: GROUP_NAME },
    orderBy: { createdAt: "asc" },
  });
  const members = suites.map(({ suite }, position) => ({
    suiteId: suite.id,
    position,
  }));
  const rootDatasetId = suites[0].dataset.id;
  const coreTaxonomyGroup = await db.evaluationSuiteGroup.upsert({
    where: {
      datasetId_name: {
        datasetId: rootDatasetId,
        name: CORE_TAXONOMY_CHILD_GROUP_NAME,
      },
    },
    create: {
      datasetId: rootDatasetId,
      name: CORE_TAXONOMY_CHILD_GROUP_NAME,
      description:
        "The original Core Taxonomy v1 automatic deck-change tests, organized beneath the automatic-change root.",
      members: { create: members },
    },
    update: {
      description:
        "The original Core Taxonomy v1 automatic deck-change tests, organized beneath the automatic-change root.",
      members: { deleteMany: {}, create: members },
    },
  });

  const automaticGroupsBySourceId = new Map();
  for (const sourceGroup of benchmarkHierarchy.descendants) {
    const automaticGroup = await db.evaluationSuiteGroup.upsert({
      where: {
        datasetId_name: { datasetId: rootDatasetId, name: sourceGroup.name },
      },
      create: {
        datasetId: rootDatasetId,
        name: sourceGroup.name,
        description: `Automatic deck-change mirrors of ${sourceGroup.name}; each test supplies one deck and no predetermined swaps.`,
      },
      update: {
        description: `Automatic deck-change mirrors of ${sourceGroup.name}; each test supplies one deck and no predetermined swaps.`,
      },
    });
    automaticGroupsBySourceId.set(sourceGroup.id, automaticGroup);
  }
  for (const sourceGroup of benchmarkHierarchy.descendants) {
    const automaticGroup = automaticGroupsBySourceId.get(sourceGroup.id);
    const mirroredSuites = mirroredSuitesByGroup.get(sourceGroup.id) ?? [];
    await db.evaluationSuiteGroup.update({
      where: { id: automaticGroup.id },
      data: {
        members: {
          deleteMany: {},
          create: mirroredSuites.map(({ suite }, position) => ({
            suiteId: suite.id,
            position,
          })),
        },
        childMemberships: {
          deleteMany: {},
          create: sourceGroup.childMemberships
            .map((membership) => ({
              childGroupId: automaticGroupsBySourceId.get(
                membership.childGroupId,
              )?.id,
              position: membership.position,
            }))
            .filter((membership) => Boolean(membership.childGroupId)),
        },
      },
    });
  }
  const mirroredRootChildren = (benchmarkHierarchy.root?.childMemberships ?? [])
    .map((membership) => ({
      childGroupId: automaticGroupsBySourceId.get(membership.childGroupId)?.id,
      position: membership.position + 1,
    }))
    .filter((membership) => Boolean(membership.childGroupId));
  const group = existingGroup
    ? await db.evaluationSuiteGroup.update({
        where: { id: existingGroup.id },
        data: {
          description:
            "Deck-only automatic-change tests organized into the original Core Taxonomy v1 collection and folders mirroring the modifier-strategy benchmark hierarchy.",
          members: { deleteMany: {} },
          childMemberships: {
            deleteMany: {},
            create: [
              { childGroupId: coreTaxonomyGroup.id, position: 0 },
              ...mirroredRootChildren,
            ],
          },
        },
      })
    : await db.evaluationSuiteGroup.create({
        data: {
          datasetId: suites[0].dataset.id,
          name: GROUP_NAME,
          description:
            "Deck-only automatic-change tests organized into the original Core Taxonomy v1 collection and folders mirroring the modifier-strategy benchmark hierarchy.",
          childMemberships: {
            create: [
              { childGroupId: coreTaxonomyGroup.id, position: 0 },
              ...mirroredRootChildren,
            ],
          },
        },
      });

  await db.evaluationSuiteGroupChild.deleteMany({
    where: { childGroupId: group.id },
  });

  console.log(
    JSON.stringify(
      {
        group: { id: group.id, name: group.name, rootLevel: true },
        coreTaxonomyGroup: {
          id: coreTaxonomyGroup.id,
          name: coreTaxonomyGroup.name,
          suites: suites.length,
        },
        mirroredGroups: benchmarkHierarchy.descendants.map((sourceGroup) => ({
          id: automaticGroupsBySourceId.get(sourceGroup.id).id,
          name: sourceGroup.name,
          suites: (mirroredSuitesByGroup.get(sourceGroup.id) ?? []).length,
          nestedGroups: sourceGroup.childMemberships.length,
        })),
        suites: suites.map(({ suite, dataset }) => ({
          id: suite.id,
          name: suite.name,
          datasetId: dataset.id,
        })),
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
