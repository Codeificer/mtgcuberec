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
const VERBOSE = process.argv.includes("--verbose");
const DECKCHECK_ORIGIN = "https://deckcheck.co";
const CATALOG_URL = `${DECKCHECK_ORIGIN}/app/precons`;
const CATALOG_PAGE_SIZE = 48;
const DETAIL_CONCURRENCY = 8;
const ROOT_GROUP_NAME = "Precon Upgrades";
const CORE_STRATEGY_KEY = "replacement-core-taxonomy-v1";
const BASELINE_VARIANT_KEY = "precon-upgrade-baseline";
const MAX_UPGRADES_PER_TEST = 10;
const AUTOMATIC_REPLACEMENT_SCHEMA_VERSION = "automatic-deck-replacement-v2";

const KNOWN_ARCHETYPES = [
  ["artifacts", /\bartifacts?\b/i],
  ["enchantments", /\benchantments?\b/i],
  [
    "spellslinger",
    /\b(spellslinger|spells matter|instant(?:s)? and sorcer(?:y|ies))\b/i,
  ],
  ["sacrifice", /\b(sacrifice|aristocrats?|death triggers?|dies triggers?)\b/i],
  ["graveyard", /\b(graveyard|reanimat(?:e|or|ion)|self[- ]mill|recursion)\b/i],
  ["tokens", /\btokens?\b/i],
  ["counters", /\b(\+1\/\+1 counters?|counter(?:s)? strategy|proliferate)\b/i],
  ["blink", /\b(blink|flicker)\b/i],
  ["lands", /\b(landfall|lands matter|land strategy)\b/i],
  ["discard", /\b(discard|madness)\b/i],
  ["cycling", /\bcycling\b/i],
  ["lifegain", /\b(lifegain|life gain|gain(?:ing)? life)\b/i],
  ["equipment", /\bequipment\b/i],
  ["auras", /\bauras?\b/i],
];

const NON_CREATURE_SUBTYPES = new Set([
  "background",
  "battle",
  "class",
  "equipment",
  "food",
  "fortification",
  "saga",
  "vehicle",
]);

function hash(value) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex");
}

function normalizeCardName(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s*\/\/\s*/g, " // ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function safeKey(value) {
  return String(value)
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function fetchJson(url) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(30_000),
      });
      const text = await response.text();
      if (!response.ok) {
        throw new Error(`${response.status} ${text.slice(0, 300)}`);
      }
      return JSON.parse(text);
    } catch (error) {
      lastError = error;
      if (attempt < 3) await delay(attempt * 300);
    }
  }
  throw new Error(`Unable to fetch ${url}: ${lastError?.message ?? lastError}`);
}

async function loadDeckCheckCatalog() {
  const first = await fetchJson(
    `${DECKCHECK_ORIGIN}/api/search/precons?page=1&per_page=${CATALOG_PAGE_SIZE}&sort=release_date&sort_direction=desc`,
  );
  const totalPages = Number(first.metadata?.pagination?.total_pages ?? 1);
  const remaining = await Promise.all(
    Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
      fetchJson(
        `${DECKCHECK_ORIGIN}/api/search/precons?page=${index + 2}&per_page=${CATALOG_PAGE_SIZE}&sort=release_date&sort_direction=desc`,
      ),
    ),
  );
  const decks = [first, ...remaining].flatMap(
    (page) => page.data ?? page.decks ?? [],
  );
  const totalCount = Number(
    first.metadata?.pagination?.total_count ??
      first.metadata?.pagination?.total_items ??
      decks.length,
  );
  if (decks.length !== totalCount) {
    throw new Error(
      `DeckCheck catalog expected ${totalCount} decks but returned ${decks.length}.`,
    );
  }
  return decks;
}

async function loadDeckDetails(catalogDecks) {
  const output = new Array(catalogDecks.length);
  let nextIndex = 0;
  async function worker() {
    while (nextIndex < catalogDecks.length) {
      const index = nextIndex;
      nextIndex += 1;
      const deck = catalogDecks[index];
      const detail = await fetchJson(
        `${DECKCHECK_ORIGIN}/api/dc3/deck-data/${encodeURIComponent(deck.id)}`,
      );
      output[index] = { catalog: deck, detail };
    }
  }
  await Promise.all(
    Array.from(
      { length: Math.min(DETAIL_CONCURRENCY, catalogDecks.length) },
      worker,
    ),
  );
  return output;
}

function commanderNames(detail) {
  if (Array.isArray(detail.commanders) && detail.commanders.length > 0) {
    return detail.commanders
      .map(String)
      .map((name) => name.trim())
      .filter(Boolean);
  }
  const commander = String(detail.commander ?? "").trim();
  return commander ? [commander] : [];
}

function deckEntries(detail) {
  const quantities = new Map();
  for (const [name, rawQuantity] of Object.entries(detail.cards ?? {})) {
    const quantity = Number(rawQuantity);
    if (!name.trim() || !Number.isInteger(quantity) || quantity < 1) continue;
    quantities.set(name.trim(), (quantities.get(name.trim()) ?? 0) + quantity);
  }
  for (const commander of commanderNames(detail)) {
    quantities.set(commander, (quantities.get(commander) ?? 0) + 1);
  }
  return [...quantities.entries()];
}

function inferArchetypes(deck) {
  const text = [deck.catalog.description, deck.catalog.deck_description]
    .filter((value) => typeof value === "string")
    .join(" ");
  return KNOWN_ARCHETYPES.filter(([, pattern]) => pattern.test(text))
    .map(([name]) => name)
    .slice(0, 3);
}

function creatureSubtypes(typeLine) {
  if (!/\bcreature\b/i.test(typeLine ?? "")) return [];
  const separator = String(typeLine).match(/[—-]\s*(.+)$/);
  if (!separator) return [];
  return separator[1]
    .replace(/[()]/g, " ")
    .split(/\s+/)
    .map((type) => type.trim().toLowerCase())
    .filter((type) => type && !NON_CREATURE_SUBTYPES.has(type));
}

function explicitTypalFocus(deck, resolvedCards) {
  const description = [deck.catalog.description, deck.catalog.deck_description]
    .filter((value) => typeof value === "string")
    .join(" ")
    .toLowerCase();
  if (!/\b(tribal|typal)\b/.test(description)) return null;

  const counts = new Map();
  for (const card of resolvedCards) {
    for (const type of creatureSubtypes(card.typeLine)) {
      counts.set(type, (counts.get(type) ?? 0) + card.quantity);
    }
  }
  const ranked = [...counts.entries()].sort(
    (left, right) => right[1] - left[1] || left[0].localeCompare(right[0]),
  );
  for (const [type, count] of ranked) {
    const escaped = type.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const namedAsTheme = new RegExp(
      `(?:\\b${escaped}s?\\s+(?:tribal|typal)\\b|\\b(?:tribal|typal)[^.]{0,40}\\b${escaped}s?\\b)`,
      "i",
    ).test(description);
    if (count >= 6 && namedAsTheme) return type;
  }
  return null;
}

function themeUpgrade(deck, resolvedCards) {
  const typalFocus = explicitTypalFocus(deck, resolvedCards);
  if (typalFocus) {
    return {
      slug: "theme-focus",
      label: "Theme Focus",
      requestedChange: `Focus ${deck.catalog.name} more strongly on its ${typalFocus} typal plan. Replace up to ${MAX_UPGRADES_PER_TEST} off-theme or low-impact cards with role-credible ${typalFocus} cards or cards that directly support ${typalFocus}s.`,
      maxChanges: MAX_UPGRADES_PER_TEST,
      modifierKey: "modifier-typal-density-v1",
      modifierConfig: {
        targetCreatureTypes: [typalFocus],
        minimumContextCount: 2,
        hardExcludeOffType: false,
        minimumBaseScoreForBonus: 0,
      },
      focus: `${typalFocus} typal`,
    };
  }

  const archetypes = inferArchetypes(deck);
  if (archetypes.length > 0) {
    return {
      slug: "theme-focus",
      label: "Theme Focus",
      requestedChange: `Focus ${deck.catalog.name} more strongly on its ${archetypes.join(" and ")} game plan. Replace up to ${MAX_UPGRADES_PER_TEST} weaker or unfocused cards with role-credible cards that increase support for those themes.`,
      maxChanges: MAX_UPGRADES_PER_TEST,
      modifierKey: "modifier-archetype-fit-v1",
      modifierConfig: {
        activeArchetypes: archetypes,
        pointsPerNetMatch: 8,
        minimumBaseScoreForBonus: 0,
      },
      focus: archetypes.join(", "),
    };
  }

  return {
    slug: "theme-focus",
    label: "Theme Focus",
    requestedChange: `Focus ${deck.catalog.name} more tightly on the commander and the deck's existing rules-text synergies. Replace up to ${MAX_UPGRADES_PER_TEST} weaker or unfocused cards with functionally credible cards that have stronger support from the rest of the deck.`,
    maxChanges: MAX_UPGRADES_PER_TEST,
    modifierKey: "modifier-synergy-v1",
    modifierConfig: { minimumBaseScoreForPositiveSynergy: 0 },
    focus: "commander and rules-text synergies",
  };
}

function upgradeDefinitions(deck, resolvedCards) {
  return [
    themeUpgrade(deck, resolvedCards),
    {
      slug: "creature-quality",
      label: "Creature Quality",
      requestedChange: `Upgrade the creature suite in ${deck.catalog.name}. Replace up to ${MAX_UPGRADES_PER_TEST} lower-impact creatures with stronger creatures that keep the outgoing cards' functional jobs and do not pull the deck away from its main plan.`,
      maxChanges: MAX_UPGRADES_PER_TEST,
      modifierKey: "modifier-role-preservation-v1",
      modifierConfig: {
        preferredMinimumSimilarity: 65,
        bonusThreshold: 70,
        maximumBonus: 5,
        hardExcludeBelowMinimum: false,
        hardMinimumSimilarity: 30,
      },
      focus: "stronger role-preserving creatures",
    },
    {
      slug: "coverage-consistency",
      label: "Interaction & Consistency",
      requestedChange: `Improve the interaction and consistency of ${deck.catalog.name}. Replace up to ${MAX_UPGRADES_PER_TEST} redundant or low-impact cards with role-credible upgrades that address shortages in ramp, card draw, removal, mana fixing, board wipes, or recursion.`,
      maxChanges: MAX_UPGRADES_PER_TEST,
      modifierKey: "modifier-effect-coverage-v1",
      modifierConfig: {
        targetMinimums: {
          ramp: 10,
          "card draw": 10,
          removal: 8,
          "mana fixing": 5,
          "board wipe": 3,
          "graveyard recursion": 2,
        },
        pointsPerMissingEffectImproved: 7,
        minimumBaseScoreForBonus: 0,
      },
      focus: "interaction and effect coverage",
    },
  ];
}

function suiteSetup(deck, upgrade, contextCards, commanderCards) {
  return {
    baseline_variant_key: BASELINE_VARIANT_KEY,
    mode: "RANKING",
    variants: [
      {
        variant_key: BASELINE_VARIANT_KEY,
        strategy_key: CORE_STRATEGY_KEY,
        config: {},
        modifiers: [],
      },
      {
        variant_key: `precon-${upgrade.slug}`,
        strategy_key: CORE_STRATEGY_KEY,
        config: {},
        modifiers: [
          {
            strategy_key: upgrade.modifierKey,
            config: upgrade.modifierConfig,
          },
        ],
      },
    ],
    thresholds: { score: 60, rank: 10 },
    candidate_policy: { max_candidates_per_source: 500 },
    context_name: `${deck.catalog.name} — ${deck.catalog.set_name}`,
    context_cards: contextCards,
    context_card_oracle_ids: contextCards.map((card) => card.oracle_id),
    locked_card_oracle_ids: commanderCards.map((card) => card.oracle_id),
    deck_commanders: commanderCards,
    deckcheck_precon_id: deck.catalog.id,
    deckcheck_url: `${DECKCHECK_ORIGIN}/app/deckview/${encodeURIComponent(deck.catalog.id)}`,
    requested_change: upgrade.requestedChange,
    automatic_replacements: {
      max_changes: upgrade.maxChanges,
      selection_mode: "discover_both_sides",
      allow_preselected_replacements: false,
      require_deck_strength_improvement: true,
    },
  };
}

async function upsertSuite(deck, upgrade, contextCards, commanderCards) {
  const deckKey = safeKey(deck.catalog.id);
  const externalKey = `deckcheck-precon-${deckKey}-${upgrade.slug}`;
  const suiteName = `Precon Upgrade — ${deck.catalog.name} — ${upgrade.label}`;
  const setup = suiteSetup(deck, upgrade, contextCards, commanderCards);
  const description = `${upgrade.requestedChange} The engine chooses both sides of every proposed swap from the unmodified DeckCheck precon list.`;
  const contentHash = hash({
    sourceUpdatedAt: deck.catalog.updatedDate,
    contextCards,
    commanders: commanderCards,
    upgrade,
  });
  const dataset = await db.evaluationDataset.upsert({
    where: { externalKey_revision: { externalKey, revision: 1 } },
    create: {
      externalKey,
      revision: 1,
      name: `${suiteName} — Deck-Only Input`,
      description: `DeckCheck precon benchmark sourced from ${CATALOG_URL}. No outgoing or incoming cards are predetermined.`,
      sourceType: "DECKCHECK_PRECON",
      schemaVersion: AUTOMATIC_REPLACEMENT_SCHEMA_VERSION,
      contentHash,
    },
    update: {
      name: `${suiteName} — Deck-Only Input`,
      description: `DeckCheck precon benchmark sourced from ${CATALOG_URL}. No outgoing or incoming cards are predetermined.`,
      sourceType: "DECKCHECK_PRECON",
      schemaVersion: AUTOMATIC_REPLACEMENT_SCHEMA_VERSION,
      contentHash,
    },
  });
  const evaluationCase = await db.evaluationCase.upsert({
    where: {
      datasetId_externalCaseKey: {
        datasetId: dataset.id,
        externalCaseKey: `${upgrade.slug}-automatic-plan`,
      },
    },
    create: {
      datasetId: dataset.id,
      externalCaseKey: `${upgrade.slug}-automatic-plan`,
      caseType: "deck_replacement",
      sourceName: deck.catalog.name,
      candidateName: upgrade.requestedChange,
      sourceOracleId: null,
      candidateOracleId: null,
      resolutionStatus: "RESOLVED",
      expectedLabel: "strict_contextual",
      expectedClassificationSet: ["STRICT_UPGRADE"],
      relevanceGrade: 3,
      includeInStrictTraining: false,
      metadata: {
        requestedChange: upgrade.requestedChange,
        maxChanges: upgrade.maxChanges,
        deckName: deck.catalog.name,
        setName: deck.catalog.set_name,
        commanders: commanderCards.map((card) => card.name),
        deckcheckPreconId: deck.catalog.id,
        deckcheckUrl: setup.deckcheck_url,
        benchmarkModifier: upgrade.modifierKey,
        upgradeFocus: upgrade.focus,
        replacementSelection: {
          outgoing: "automatic",
          incoming: "automatic",
          candidatesMustBeOutsideOriginalDeck: true,
          requireUniqueOutgoingCards: true,
          requireUniqueIncomingCards: true,
        },
        requiredOutputMarker: "DECK_IMPROVED",
        expectedChange: "improved",
        expectedChangeReason:
          "A valid automatic upgrade plan must discover its own outgoing and incoming cards, satisfy the requested precon-upgrade direction, and measurably improve deck strength.",
      },
      notes:
        "Automatic deck-replacement test: only the unchanged precon deck and upgrade goal are supplied. No outgoing or incoming card is selected in advance.",
    },
    update: {
      caseType: "deck_replacement",
      sourceName: deck.catalog.name,
      candidateName: upgrade.requestedChange,
      sourceOracleId: null,
      candidateOracleId: null,
      resolutionStatus: "RESOLVED",
      expectedLabel: "strict_contextual",
      expectedClassificationSet: ["STRICT_UPGRADE"],
      relevanceGrade: 3,
      includeInStrictTraining: false,
      metadata: {
        requestedChange: upgrade.requestedChange,
        maxChanges: upgrade.maxChanges,
        deckName: deck.catalog.name,
        setName: deck.catalog.set_name,
        commanders: commanderCards.map((card) => card.name),
        deckcheckPreconId: deck.catalog.id,
        deckcheckUrl: setup.deckcheck_url,
        benchmarkModifier: upgrade.modifierKey,
        upgradeFocus: upgrade.focus,
        replacementSelection: {
          outgoing: "automatic",
          incoming: "automatic",
          candidatesMustBeOutsideOriginalDeck: true,
          requireUniqueOutgoingCards: true,
          requireUniqueIncomingCards: true,
        },
        requiredOutputMarker: "DECK_IMPROVED",
        expectedChange: "improved",
        expectedChangeReason:
          "A valid automatic upgrade plan must discover its own outgoing and incoming cards, satisfy the requested precon-upgrade direction, and measurably improve deck strength.",
      },
      notes:
        "Automatic deck-replacement test: only the unchanged precon deck and upgrade goal are supplied. No outgoing or incoming card is selected in advance.",
    },
  });
  const suite = await db.evaluationSuite.upsert({
    where: { datasetId_name: { datasetId: dataset.id, name: suiteName } },
    create: { datasetId: dataset.id, name: suiteName, description, setup },
    update: { description, setup },
  });
  return { dataset, evaluationCase, suite };
}

async function main() {
  console.log(`Loading the DeckCheck precon catalog from ${CATALOG_URL}...`);
  const catalogDecks = await loadDeckCheckCatalog();
  const loadedDecks = await loadDeckDetails(catalogDecks);
  const skippedDecks = loadedDecks.filter(
    (deck) => deckEntries(deck.detail).length === 0,
  );
  const usableDecks = loadedDecks.filter(
    (deck) => deckEntries(deck.detail).length > 0,
  );

  const allCards = await db.card.findMany({
    select: { oracleId: true, name: true, typeLine: true },
  });
  const cardsByName = new Map();
  for (const card of allCards) {
    const key = normalizeCardName(card.name);
    if (!cardsByName.has(key)) cardsByName.set(key, card);
  }

  const resolvedDecks = [];
  const unresolvedDecks = [];
  for (const deck of usableDecks) {
    const resolvedCards = [];
    const unresolvedCardNames = [];
    for (const [name, quantity] of deckEntries(deck.detail)) {
      const card = cardsByName.get(normalizeCardName(name));
      if (!card) {
        unresolvedCardNames.push(name);
        continue;
      }
      resolvedCards.push({ ...card, quantity });
    }
    const totalCards = resolvedCards.reduce(
      (total, card) => total + card.quantity,
      0,
    );
    if (unresolvedCardNames.length > 0 || totalCards !== 100) {
      unresolvedDecks.push({
        id: deck.catalog.id,
        name: deck.catalog.name,
        reason: `The local card catalog resolves ${totalCards}/100 cards.`,
        unresolvedCards: unresolvedCardNames,
      });
      continue;
    }
    resolvedDecks.push({ deck, resolvedCards });
  }

  const preview = resolvedDecks.map(({ deck, resolvedCards }) => ({
    id: deck.catalog.id,
    name: deck.catalog.name,
    set: deck.catalog.set_name,
    commanders: commanderNames(deck.detail),
    cards: resolvedCards.reduce((total, card) => total + card.quantity, 0),
    upgrades: upgradeDefinitions(deck, resolvedCards).map((upgrade) => ({
      label: upgrade.label,
      modifier: upgrade.modifierKey,
      focus: upgrade.focus,
      maxChanges: upgrade.maxChanges,
    })),
  }));

  if (DRY_RUN) {
    console.log(
      JSON.stringify(
        {
          group: ROOT_GROUP_NAME,
          catalogDecks: catalogDecks.length,
          usableDecks: preview.length,
          skippedDecks: skippedDecks
            .map((deck) => ({
              id: deck.catalog.id,
              name: deck.catalog.name,
              reason: "DeckCheck has not published a card list yet.",
            }))
            .concat(unresolvedDecks),
          suites: preview.length * 3,
          ...(VERBOSE ? { decks: preview } : {}),
        },
        null,
        2,
      ),
    );
    return;
  }

  let rootGroup = await db.evaluationSuiteGroup.findFirst({
    where: { name: ROOT_GROUP_NAME },
    orderBy: { createdAt: "asc" },
  });
  const childGroups = [];
  let suiteCount = 0;

  for (let deckIndex = 0; deckIndex < resolvedDecks.length; deckIndex += 1) {
    const { deck, resolvedCards } = resolvedDecks[deckIndex];
    const mergedByOracleId = new Map();
    for (const card of resolvedCards) {
      const existing = mergedByOracleId.get(card.oracleId);
      mergedByOracleId.set(card.oracleId, {
        oracle_id: card.oracleId,
        quantity: (existing?.quantity ?? 0) + card.quantity,
      });
    }
    const contextCards = [...mergedByOracleId.values()].sort((left, right) =>
      left.oracle_id.localeCompare(right.oracle_id),
    );
    const resolvedByName = new Map(
      resolvedCards.map((card) => [normalizeCardName(card.name), card]),
    );
    const commanderCards = commanderNames(deck.detail).map((name) => {
      const card = resolvedByName.get(normalizeCardName(name));
      return { oracle_id: card.oracleId, name: card.name };
    });
    const upgrades = upgradeDefinitions(deck, resolvedCards);
    const createdSuites = [];
    for (const upgrade of upgrades) {
      const created = await upsertSuite(
        deck,
        upgrade,
        contextCards,
        commanderCards,
      );
      createdSuites.push(created.suite);
      suiteCount += 1;
      if (!rootGroup) {
        rootGroup = await db.evaluationSuiteGroup.create({
          data: {
            datasetId: created.dataset.id,
            name: ROOT_GROUP_NAME,
            description:
              "DeckCheck preconstructed Commander decks, with one nested group per precon and three deck-only automatic upgrade directions per group.",
          },
        });
      }
    }

    const childGroup = await db.evaluationSuiteGroup.upsert({
      where: {
        datasetId_name: {
          datasetId: rootGroup.datasetId,
          name: deck.catalog.name,
        },
      },
      create: {
        datasetId: rootGroup.datasetId,
        name: deck.catalog.name,
        description: `${deck.catalog.name} from ${deck.catalog.set_name}, led by ${commanderNames(deck.detail).join(" and ")}. Contains three automatic upgrade-plan tests sourced from the unchanged precon list.`,
        members: {
          create: createdSuites.map((suite, position) => ({
            suiteId: suite.id,
            position,
          })),
        },
      },
      update: {
        description: `${deck.catalog.name} from ${deck.catalog.set_name}, led by ${commanderNames(deck.detail).join(" and ")}. Contains three automatic upgrade-plan tests sourced from the unchanged precon list.`,
        members: {
          deleteMany: {},
          create: createdSuites.map((suite, position) => ({
            suiteId: suite.id,
            position,
          })),
        },
        childMemberships: { deleteMany: {} },
      },
    });
    childGroups.push(childGroup);

    if ((deckIndex + 1) % 20 === 0 || deckIndex + 1 === resolvedDecks.length) {
      console.log(
        `Created or updated ${deckIndex + 1}/${resolvedDecks.length} precon groups (${suiteCount} suites).`,
      );
    }
  }

  await db.evaluationSuiteGroup.update({
    where: { id: rootGroup.id },
    data: {
      description:
        "DeckCheck preconstructed Commander decks, with one nested group per precon and three deck-only automatic upgrade directions per group.",
      members: { deleteMany: {} },
      childMemberships: {
        deleteMany: {},
        create: childGroups.map((group, position) => ({
          childGroupId: group.id,
          position,
        })),
      },
    },
  });
  await db.evaluationSuiteGroupChild.deleteMany({
    where: { childGroupId: rootGroup.id },
  });

  console.log(
    JSON.stringify(
      {
        group: { id: rootGroup.id, name: rootGroup.name, rootLevel: true },
        catalogDecks: catalogDecks.length,
        preconGroups: childGroups.length,
        suites: suiteCount,
        suitesPerPrecon: 3,
        skippedDecks: skippedDecks
          .map((deck) => ({
            id: deck.catalog.id,
            name: deck.catalog.name,
            reason: "DeckCheck has not published a card list yet.",
          }))
          .concat(unresolvedDecks),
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
