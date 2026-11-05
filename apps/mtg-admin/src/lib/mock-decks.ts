export type MockDeckCard = {
  oracleId: string;
  name: string;
  typeLine: string;
  imageUrl: null;
  quantity: number;
};

export type MockDeck = {
  id: string;
  name: string;
  description: string;
  archetype: string;
  colors: string[];
  createdAt: string;
  cardCount: number;
  resolvedCardCount: number;
  uniqueCardCount: number;
  missingCardCount: number;
  source: "mock";
  cards: MockDeckCard[];
};

const FLUCTUATOR_CYCLING_CARDS: MockDeckCard[] = [
  { oracleId: "5ed0c7cc-9969-4387-90f8-3084dd18026b", name: "Fluctuator", typeLine: "Artifact", imageUrl: null, quantity: 4 },
  { oracleId: "c2c60973-b4d5-43fa-a0c4-b5688b28df05", name: "Neutralize", typeLine: "Instant", imageUrl: null, quantity: 4 },
  { oracleId: "60e358ec-eb11-4a16-a0ae-b7c064a8ea6c", name: "Hieroglyphic Illumination", typeLine: "Instant", imageUrl: null, quantity: 4 },
  { oracleId: "04858b93-0a2a-44d0-942d-7fadf589cbb7", name: "Curator of Mysteries", typeLine: "Creature — Sphinx", imageUrl: null, quantity: 4 },
  { oracleId: "f90b00f6-36e0-4988-9409-57297483a952", name: "Cast Out", typeLine: "Enchantment", imageUrl: null, quantity: 4 },
  { oracleId: "f60fb81a-969a-476c-a227-5231bbed4ad4", name: "Forsake the Worldly", typeLine: "Instant", imageUrl: null, quantity: 4 },
  { oracleId: "4e0b647a-6e1a-421b-bca9-8d5e346bda80", name: "Unearth", typeLine: "Sorcery", imageUrl: null, quantity: 4 },
  { oracleId: "97acd3aa-ae4a-4e9d-a5b9-36eaba158735", name: "Unburden", typeLine: "Sorcery", imageUrl: null, quantity: 4 },
  { oracleId: "86d3def3-53fa-4cad-bb25-d3275af1e3f5", name: "Drake Haven", typeLine: "Enchantment", imageUrl: null, quantity: 4 },
  { oracleId: "e1b8a89a-b308-4fc5-ada7-61de6e21b7f9", name: "New Perspectives", typeLine: "Enchantment", imageUrl: null, quantity: 2 },
  { oracleId: "99af5247-06cf-40b2-9a7c-65ad59b1ddf6", name: "Faith of the Devoted", typeLine: "Enchantment", imageUrl: null, quantity: 2 },
  { oracleId: "535e2af0-7b08-4026-b1bf-87626407dd42", name: "Archfiend of Ifnir", typeLine: "Creature — Demon", imageUrl: null, quantity: 2 },
  { oracleId: "b2c6aa39-2d2a-459c-a555-fb48ba993373", name: "Island", typeLine: "Basic Land — Island", imageUrl: null, quantity: 6 },
  { oracleId: "bc71ebf6-2056-41f7-be35-b2e5c34afa99", name: "Plains", typeLine: "Basic Land — Plains", imageUrl: null, quantity: 5 },
  { oracleId: "56719f6a-1a6c-4c0a-8d21-18f7d7350b68", name: "Swamp", typeLine: "Basic Land — Swamp", imageUrl: null, quantity: 3 },
  { oracleId: "406eabe2-df62-49e2-bb39-c0227509d875", name: "Irrigated Farmland", typeLine: "Land — Plains Island", imageUrl: null, quantity: 4 },
];

const cardCount = FLUCTUATOR_CYCLING_CARDS.reduce(
  (total, card) => total + card.quantity,
  0
);

export const MOCK_DECKS: MockDeck[] = [
  {
    id: "mock-fluctuator-cycling-lab",
    name: "Fluctuator Cycling Lab (Mock)",
    description:
      "A ready-to-use Esper Cycling deck for testing rules-text and multi-card synergy modifiers without signing in.",
    archetype: "Cycling",
    colors: ["W", "U", "B"],
    createdAt: "2026-10-09T00:00:00.000Z",
    cardCount,
    resolvedCardCount: cardCount,
    uniqueCardCount: FLUCTUATOR_CYCLING_CARDS.length,
    missingCardCount: 0,
    source: "mock",
    cards: FLUCTUATOR_CYCLING_CARDS,
  },
];
