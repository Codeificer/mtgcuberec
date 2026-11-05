import assert from "node:assert";
import {
  applyDeckStrengthChanges,
  calculateDeckStrength,
  calculateDeckStrengthDelta,
  type DeckStrengthCard,
} from "../index";

console.log("Running Deck Strength Tests...");

const basics: DeckStrengthCard[] = [
  {
    oracleId: "plains",
    name: "Plains",
    typeLine: "Basic Land — Plains",
    oracleText: "({T}: Add {W}.)",
    quantity: 37,
  },
];

const weakDeck: DeckStrengthCard[] = [
  ...basics,
  {
    oracleId: "weak-creature",
    name: "Hill Giant",
    manaValue: 4,
    typeLine: "Creature — Giant",
    oracleText: "",
    power: "3",
    toughness: "3",
    quantity: 35,
  },
  {
    oracleId: "expensive-draw",
    name: "Slow Research",
    manaValue: 6,
    typeLine: "Sorcery",
    oracleText: "Draw two cards.",
    quantity: 10,
  },
  {
    oracleId: "expensive-removal",
    name: "Slow Removal",
    manaValue: 6,
    typeLine: "Sorcery",
    oracleText: "Destroy target creature.",
    quantity: 10,
  },
  {
    oracleId: "expensive-ramp",
    name: "Slow Ramp",
    manaValue: 5,
    typeLine: "Sorcery",
    oracleText: "Search your library for a basic land card.",
    quantity: 8,
  },
];

const strongDeck: DeckStrengthCard[] = [
  ...basics,
  {
    oracleId: "efficient-creature",
    name: "Efficient Giant",
    manaValue: 2,
    typeLine: "Creature — Giant",
    oracleText: "Ward {2}",
    keywords: ["Ward"],
    power: "3",
    toughness: "3",
    quantity: 25,
  },
  {
    oracleId: "efficient-draw",
    name: "Efficient Research",
    manaValue: 2,
    typeLine: "Instant",
    oracleText: "Draw two cards.",
    quantity: 10,
  },
  {
    oracleId: "efficient-removal",
    name: "Efficient Removal",
    manaValue: 1,
    typeLine: "Instant",
    oracleText: "Exile target creature.",
    quantity: 10,
  },
  {
    oracleId: "efficient-ramp",
    name: "Efficient Ramp",
    manaValue: 1,
    typeLine: "Artifact",
    oracleText: "{T}: Add one mana of any color.",
    quantity: 8,
  },
  {
    oracleId: "demonic-tutor",
    name: "Demonic Tutor",
    manaValue: 2,
    typeLine: "Sorcery",
    oracleText: "Search your library for a card, put that card into your hand.",
    quantity: 1,
  },
  {
    oracleId: "sol-ring",
    name: "Sol Ring",
    manaValue: 1,
    typeLine: "Artifact",
    oracleText: "{T}: Add two colorless mana.",
    quantity: 1,
  },
];

const weak = calculateDeckStrength(weakDeck);
const strong = calculateDeckStrength(strongDeck);
assert.ok(
  strong.score > weak.score,
  "efficient, interactive deck should score higher",
);
assert.ok(strong.edhPowerLevel >= weak.edhPowerLevel);
assert.ok(strong.signals.fastMana > weak.signals.fastMana);
assert.ok(strong.signals.gameChangers.includes("Demonic Tutor"));
assert.strictEqual(strong.modelVersion, "deck-strength-v1");
assert.ok(
  strong.confidence >= 0.9,
  "complete deck should have high confidence",
);

const oneSwapDelta = calculateDeckStrengthDelta(weakDeck, [
  {
    sourceOracleId: "expensive-removal",
    candidate: {
      oracleId: "efficient-removal",
      name: "Efficient Removal",
      manaValue: 1,
      typeLine: "Instant",
      oracleText: "Exile target creature.",
    },
  },
]);
assert.ok(
  oneSwapDelta.delta > 0,
  "efficient upgrade should improve deck score",
);
assert.strictEqual(oneSwapDelta.improved, true);
assert.strictEqual(oneSwapDelta.marker, "DECK_IMPROVED");

const changed = applyDeckStrengthChanges(weakDeck, [
  {
    sourceOracleId: "expensive-removal",
    candidate: {
      oracleId: "efficient-removal",
      name: "Efficient Removal",
      manaValue: 1,
      typeLine: "Instant",
      oracleText: "Exile target creature.",
    },
  },
]);
assert.strictEqual(
  weakDeck.find((card) => card.oracleId === "expensive-removal")?.quantity,
  10,
  "change application must not mutate the original deck",
);
assert.strictEqual(
  changed.find((card) => card.oracleId === "expensive-removal")?.quantity,
  9,
);
assert.strictEqual(
  changed.find((card) => card.oracleId === "efficient-removal")?.quantity,
  1,
);

const highPowerWithoutIntent = calculateDeckStrength(strongDeck);
const highPowerWithIntent = calculateDeckStrength(strongDeck, {
  competitiveIntent: true,
});
assert.notStrictEqual(
  highPowerWithoutIntent.estimatedCommanderBracket.bracket,
  5,
  "cEDH must not be inferred without competitive intent",
);
assert.ok(
  highPowerWithIntent.estimatedCommanderBracket.bracket >=
    highPowerWithoutIntent.estimatedCommanderBracket.bracket,
);

console.log("Deck Strength Tests Passed.");
