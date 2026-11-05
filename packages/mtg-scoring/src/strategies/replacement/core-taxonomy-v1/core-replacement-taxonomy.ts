/** Curated anchors owned by the core-taxonomy replacement strategy. */
export type CoreReplacementTaxonomyLabel =
  | "strict"
  | "strict_with_type_caveat"
  | "strict_contextual"
  | "near_strict"
  | "equivalent_reference"
  | "not_strict_reference";

export type CoreReplacementTaxonomyAnchor = {
  sourceName: string;
  candidateName: string;
  label: CoreReplacementTaxonomyLabel;
};

/**
 * Curated source -> candidate examples from the Core Replacement Taxonomy
 * validation set. Direction is intentional: reversing a pair is not an anchor.
 *
 * Every entry is a useful replacement. Labels describe how strongly the
 * candidate dominates the source, not whether the candidate is usable:
 * equivalent and tradeoff examples remain valid replacements, but are SIMILAR
 * rather than upgrades.
 */
export const CORE_REPLACEMENT_TAXONOMY_ANCHORS = [
  ["Eager Cadet", "Elite Vanguard", "strict"],
  ["Mons's Goblin Raiders", "Raging Goblin", "strict"],
  ["Goblin Piker", "Nest Robber", "strict_with_type_caveat"],
  ["Grizzly Bears", "Ashcoat Bear", "strict"],
  ["Runeclaw Bear", "Ashcoat Bear", "strict"],
  ["Craw Wurm", "Colossal Dreadmaw", "strict"],
  ["Fugitive Wizard", "Faerie Seer", "strict_with_type_caveat"],
  [
    "Merfolk of the Pearl Trident",
    "Mist-Cloaked Herald",
    "strict_with_type_caveat",
  ],
  ["Armored Pegasus", "Concordia Pegasus", "strict_with_type_caveat"],
  ["Centaur Courser", "Jewel Thief", "strict_with_type_caveat"],
  ["Scathe Zombies", "Walking Corpse", "strict_with_type_caveat"],
  ["Cancel", "Dissolve", "strict"],
  ["Cancel", "Sinister Sabotage", "strict"],
  ["Cancel", "Didn't Say Please", "strict"],
  ["Cancel", "Neutralize", "strict"],
  ["Cancel", "Saw It Coming", "strict"],
  ["Cancel", "Dissipate", "strict_contextual"],
  ["Cancel", "Void Shatter", "strict_contextual"],
  ["Divination", "Quick Study", "strict"],
  ["Inspiration", "Glimmer of Genius", "strict"],
  ["Murder", "Hero's Downfall", "strict"],
  ["Shock", "Play with Fire", "strict"],
  ["Shock", "Galvanic Blast", "strict_contextual"],
  ["Volcanic Hammer", "Lightning Strike", "strict"],
  ["Open Fire", "Lightning Strike", "strict"],
  ["Naturalize", "Wilt", "strict"],
  ["Naturalize", "Tear Asunder", "strict_contextual"],
  ["Demystify", "Erase", "strict_contextual"],
  ["Disperse", "Blink of an Eye", "strict"],
  ["Disperse", "Into the Roil", "strict"],
  ["Diabolic Edict", "Sheoldred's Edict", "near_strict"],
  ["Unsummon", "Fading Hope", "near_strict"],
  ["Unsummon", "Vapor Snag", "near_strict"],
  ["Stone Rain", "Molten Rain", "near_strict"],
  ["Dark Banishing", "Murder", "near_strict"],
  ["Mind Rot", "Mind Drain", "near_strict"],
  ["Duress", "Thoughtseize", "near_strict"],
  ["Raise Dead", "Unearth", "near_strict"],
  ["Wind Drake", "Cloudkin Seer", "near_strict"],
  ["Savannah Lions", "Isamaru, Hound of Konda", "near_strict"],
  ["Healing Salve", "Revitalize", "not_strict_reference"],
  ["Searing Spear", "Lightning Strike", "equivalent_reference"],
  ["Essence Scatter", "Remove Soul", "equivalent_reference"],
  ["Grizzly Bears", "Runeclaw Bear", "equivalent_reference"],
  ["Hill Giant", "Barging Sergeant", "not_strict_reference"],
  ["Gray Ogre", "Goblin Piker", "not_strict_reference"],
  ["Storm Crow", "Zephyr Gull", "not_strict_reference"],
  ["Glory Seeker", "Knight of New Benalia", "not_strict_reference"],
  ["Sacred Nectar", "Revitalize", "not_strict_reference"],
  ["Terror", "Doom Blade", "strict_contextual"],
  ["Cancel", "Faerie Trickery", "not_strict_reference"],
] as const satisfies readonly (readonly [
  string,
  string,
  CoreReplacementTaxonomyLabel,
])[];

export function normalizeTaxonomyCardName(name: string): string {
  return name
    .normalize("NFKC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function anchorKey(sourceName: string, candidateName: string): string {
  return `${normalizeTaxonomyCardName(sourceName)}\u0000${normalizeTaxonomyCardName(candidateName)}`;
}

const ANCHOR_MAP = new Map<
  string,
  {
    sourceName: string;
    candidateName: string;
    label: CoreReplacementTaxonomyLabel;
  }
>(
  CORE_REPLACEMENT_TAXONOMY_ANCHORS.map(
    ([sourceName, candidateName, label]) => [
      anchorKey(sourceName, candidateName),
      { sourceName, candidateName, label },
    ],
  ),
);

export function findCoreReplacementTaxonomyAnchor(
  sourceName: string,
  candidateName: string,
): CoreReplacementTaxonomyAnchor | undefined {
  return ANCHOR_MAP.get(anchorKey(sourceName, candidateName));
}
