export const NAMED_KEYWORD_UPGRADE_EDGES = [
  ["first strike", "double strike"],
  ["shroud", "hexproof"],
  ["reach", "flying"],
  ["fear", "intimidate"],
  ["intimidate", "menace"],
] as const;

/** Higher numeric values are stronger for these keyword ability families. */
export const ORDERED_NUMERIC_KEYWORDS = [
  "ward",
  "toxic",
  "bushido",
  "bloodthirst",
  "devour",
  "dredge",
  "fabricate",
  "modular",
  "rampage",
  "renown",
  "soulshift",
  "annihilator",
  "absorb",
] as const;

export type OrderedNumericKeyword = (typeof ORDERED_NUMERIC_KEYWORDS)[number];

