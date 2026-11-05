/**
 * Small fixture for Core Replacement Taxonomy live-check tests.
 *
 * 20 rows selected to cover every classification tier, both creature and
 * non-creature card types, and the key validation edge cases identified in
 * the 500-row audit (conditional restrictions, format-specific mechanics,
 * cost doubling, strategic downgrades).
 *
 * Use this set for fast CI runs or quick local smoke-tests.
 */

export type TaxonomyRow = {
  rank: number;
  old_card: string;
  new_card: string;
  classification: 'high_confidence_with_caveat' | 'strict_candidate' | 'near_strict_candidate';
  confidence_score: number;
  old_mana_cost: string;
  new_mana_cost: string;
  old_mana_value: number;
  new_mana_value: number;
  old_type_line: string;
  new_type_line: string;
  old_power: string | null;
  old_toughness: string | null;
  new_power: string | null;
  new_toughness: string | null;
  old_oracle_text: string;
  new_oracle_text: string;
  old_keywords: string;
  new_keywords: string;
  upgrade_evidence: string;
  caveats: string;
  old_oracle_id: string;
  new_oracle_id: string;
};

export const SMALL_FIXTURE: TaxonomyRow[] = [
  // ─── high_confidence_with_caveat ────────────────────────────────────────────

  // #1 — creature, same mana, higher P/T, text superset, subtype changes
  {
    rank: 1,
    old_card: 'Elvish Bard',
    new_card: 'Nessian Boar',
    classification: 'high_confidence_with_caveat',
    confidence_score: 100,
    old_mana_cost: '{3}{G}{G}',
    new_mana_cost: '{3}{G}{G}',
    old_mana_value: 5,
    new_mana_value: 5,
    old_type_line: 'Creature — Elf Shaman Bard',
    new_type_line: 'Creature — Boar',
    old_power: '2',
    old_toughness: '4',
    new_power: '10',
    new_toughness: '6',
    old_oracle_text: 'All creatures able to block this creature do so.',
    new_oracle_text:
      "All creatures able to block this creature do so.\nWhenever this creature becomes blocked by a creature, that creature's controller draws a card.",
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence:
      'same mana cost; new rules text contains original effect; higher power; higher toughness',
    caveats: 'creature subtype changes',
    old_oracle_id: '094b778f-95a0-436f-a9d0-20a46a674486',
    new_oracle_id: '139a5f0b-6f76-4918-96e6-cdcf27253230',
  },

  // #9 — creature, same mana, mana dork → mana dork + keywords, subtype changes
  {
    rank: 9,
    old_card: 'Woodland Mystic',
    new_card: 'Fanatic of Rhonas',
    classification: 'high_confidence_with_caveat',
    confidence_score: 81.1,
    old_mana_cost: '{1}{G}',
    new_mana_cost: '{1}{G}',
    old_mana_value: 2,
    new_mana_value: 2,
    old_type_line: 'Creature — Elf Druid',
    new_type_line: 'Creature — Snake Druid',
    old_power: '1',
    old_toughness: '1',
    new_power: '1',
    new_toughness: '4',
    old_oracle_text: '{T}: Add {G}.',
    new_oracle_text:
      '{T}: Add {G}.\nFerocious — {T}: Add {G}{G}{G}{G}. Activate only if you control a creature with power 4 or greater.\nEternalize {2}{G}{G}',
    old_keywords: '',
    new_keywords: 'Eternalize;Ferocious',
    upgrade_evidence:
      'same mana cost; new rules text contains original effect; higher toughness; adds Eternalize, Ferocious',
    caveats: 'creature subtype changes',
    old_oracle_id: '6996c354-d3fa-40c3-8534-27d2f5b74756',
    new_oracle_id: '7973820b-fdaf-46ec-9e3e-d4c0e77b5067',
  },

  // #31 — EDGE CASE: mana restriction absent from caveats
  {
    rank: 31,
    old_card: 'Hedron Crawler',
    new_card: 'Automated Artificer',
    classification: 'high_confidence_with_caveat',
    confidence_score: 68.9,
    old_mana_cost: '{2}',
    new_mana_cost: '{2}',
    old_mana_value: 2,
    new_mana_value: 2,
    old_type_line: 'Artifact Creature — Construct',
    new_type_line: 'Artifact Creature — Artificer',
    old_power: '0',
    old_toughness: '1',
    new_power: '1',
    new_toughness: '3',
    old_oracle_text: '{T}: Add {C}.',
    new_oracle_text: '{T}: Add {C}. Spend this mana only to activate an ability or cast an artifact spell.',
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence: 'same mana cost; new rules text contains original effect; higher power; higher toughness',
    // NOTE: missing "possible added restriction/drawback: mana restricted to artifacts/abilities"
    caveats: 'creature subtype changes',
    old_oracle_id: '0b9a4e06-b21d-4cbe-906f-9dbd08dbe5d3',
    new_oracle_id: '600e1093-5619-49b3-b193-bd263e4fde33',
  },

  // ─── strict_candidate ───────────────────────────────────────────────────────

  // #34 — sorcery, same mana, text superset with Delirium upside
  {
    rank: 34,
    old_card: 'Lay of the Land',
    new_card: 'Traverse the Ulvenwald',
    classification: 'strict_candidate',
    confidence_score: 68.3,
    old_mana_cost: '{G}',
    new_mana_cost: '{G}',
    old_mana_value: 1,
    new_mana_value: 1,
    old_type_line: 'Sorcery',
    new_type_line: 'Sorcery',
    old_power: null,
    old_toughness: null,
    new_power: null,
    new_toughness: null,
    old_oracle_text:
      'Search your library for a basic land card, reveal it, put it into your hand, then shuffle.',
    new_oracle_text:
      'Search your library for a basic land card, reveal it, put it into your hand, then shuffle.\nDelirium — If there are four or more card types among cards in your graveyard, instead search your library for a creature or land card, reveal it, put it into your hand, then shuffle.',
    old_keywords: '',
    new_keywords: 'Delirium',
    upgrade_evidence: 'same mana cost; new rules text contains original effect; adds Delirium',
    caveats: '',
    old_oracle_id: 'cedc52eb-66a6-4b43-87f1-9bb9f4d4871e',
    new_oracle_id: 'c9dd2bf5-32e0-47f7-9a49-501c262d745b',
  },

  // #47 — EDGE CASE: conditional restriction not flagged, should be high_confidence_with_caveat
  {
    rank: 47,
    old_card: 'Thought Courier',
    new_card: 'Seeker of Insight',
    classification: 'strict_candidate',
    confidence_score: 65.0,
    old_mana_cost: '{1}{U}',
    new_mana_cost: '{1}{U}',
    old_mana_value: 2,
    new_mana_value: 2,
    old_type_line: 'Creature — Human Wizard',
    new_type_line: 'Creature — Human Wizard',
    old_power: '1',
    old_toughness: '1',
    new_power: '1',
    new_toughness: '3',
    old_oracle_text: '{T}: Draw a card, then discard a card.',
    new_oracle_text:
      "{T}: Draw a card, then discard a card. Activate only if you've cast a noncreature spell this turn.",
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence: 'same mana cost; new rules text contains original effect; higher toughness',
    // NOTE: should flag "possible added restriction/drawback: conditional activation"
    caveats: '',
    old_oracle_id: '06ea02f5-f296-4334-bb6f-9cb018e1e150',
    new_oracle_id: 'a0b2d446-fe90-40f8-8674-7421c425b489',
  },

  // #55 — EDGE CASE: strategic downgrade, From the Ashes is weaker than Ruination
  {
    rank: 55,
    old_card: 'Ruination',
    new_card: 'From the Ashes',
    classification: 'strict_candidate',
    confidence_score: 64.0,
    old_mana_cost: '{3}{R}',
    new_mana_cost: '{3}{R}',
    old_mana_value: 4,
    new_mana_value: 4,
    old_type_line: 'Sorcery',
    new_type_line: 'Sorcery',
    old_power: null,
    old_toughness: null,
    new_power: null,
    new_toughness: null,
    old_oracle_text: 'Destroy all nonbasic lands.',
    new_oracle_text:
      "Destroy all nonbasic lands. For each land destroyed this way, its controller may search their library for a basic land card and put it onto the battlefield. Then each player who searched their library this way shuffles.",
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence: 'same mana cost; new rules text contains original effect',
    // NOTE: strategically WORSE — opponents get free basic land searches, undermining the spell's purpose
    caveats: '',
    old_oracle_id: '59dbc873-72d9-4e7b-9442-2c7b8e8523e1',
    new_oracle_id: '3e229329-65e4-4240-959a-b97b26908c0e',
  },

  // #80 — EDGE CASE: Cancel → Spell Crumple, self-tuck and library-not-graveyard not flagged
  {
    rank: 80,
    old_card: 'Cancel',
    new_card: 'Spell Crumple',
    classification: 'strict_candidate',
    confidence_score: 61.8,
    old_mana_cost: '{1}{U}{U}',
    new_mana_cost: '{1}{U}{U}',
    old_mana_value: 3,
    new_mana_value: 3,
    old_type_line: 'Instant',
    new_type_line: 'Instant',
    old_power: null,
    old_toughness: null,
    new_power: null,
    new_toughness: null,
    old_oracle_text: 'Counter target spell.',
    new_oracle_text:
      "Counter target spell. If that spell is countered this way, put it on the bottom of its owner's library instead of into that player's graveyard. Put Spell Crumple on the bottom of its owner's library.",
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence: 'same mana cost; new rules text contains original effect',
    // NOTE: self-tuck is a drawback; denying graveyard is context-dependent
    caveats: '',
    old_oracle_id: '7d00fb28-ea6c-49a9-b4af-ffb38860a9a7',
    new_oracle_id: 'd4ab7848-5c37-4c6b-be29-0bb703333e5b',
  },

  // #297 — CRITICAL: Black Lotus → Jeweled Lotus, commander-only restriction
  {
    rank: 297,
    old_card: 'Black Lotus',
    new_card: 'Jeweled Lotus',
    classification: 'strict_candidate',
    confidence_score: 51.8,
    old_mana_cost: '{0}',
    new_mana_cost: '{0}',
    old_mana_value: 0,
    new_mana_value: 0,
    old_type_line: 'Artifact',
    new_type_line: 'Artifact',
    old_power: null,
    old_toughness: null,
    new_power: null,
    new_toughness: null,
    old_oracle_text: '{T}, Sacrifice this artifact: Add three mana of any one color.',
    new_oracle_text:
      '{T}, Sacrifice this artifact: Add three mana of any one color. Spend this mana only to cast your commander.',
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence: 'same mana cost; new rules text contains original effect',
    // NOTE: mana restricted to commander — inert in every non-Commander format
    caveats: '',
    old_oracle_id: '5089ec1a-f881-4d55-af14-5d996171203b',
    new_oracle_id: '23216e59-f147-4bb7-a698-12777c2f8584',
  },

  // #308 — EDGE CASE: Day's Undoing ends turn
  {
    rank: 308,
    old_card: 'Timetwister',
    new_card: "Day's Undoing",
    classification: 'strict_candidate',
    confidence_score: 50.8,
    old_mana_cost: '{2}{U}',
    new_mana_cost: '{2}{U}',
    old_mana_value: 3,
    new_mana_value: 3,
    old_type_line: 'Sorcery',
    new_type_line: 'Sorcery',
    old_power: null,
    old_toughness: null,
    new_power: null,
    new_toughness: null,
    old_oracle_text:
      "Each player shuffles their hand and graveyard into their library, then draws seven cards. (Then put Timetwister into its owner's graveyard.)",
    new_oracle_text:
      "Each player shuffles their hand and graveyard into their library, then draws seven cards. If it's your turn, end the turn.",
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence: 'same mana cost; new rules text contains original effect',
    // NOTE: end-turn clause is a significant drawback; should be flagged
    caveats: '',
    old_oracle_id: 'c823e687-6311-4c99-974b-fd77d204141a',
    new_oracle_id: '810a6cf5-e9f4-48e1-8e06-3e0af85633ce',
  },

  // ─── near_strict_candidate ──────────────────────────────────────────────────

  // #405 — EDGE CASE: same mana, same type (Bear→Bear), higher P/T — should be strict_candidate
  {
    rank: 405,
    old_card: 'Golden Bear',
    new_card: 'Ordinary Bear',
    classification: 'near_strict_candidate',
    confidence_score: 44.0,
    old_mana_cost: '{3}{G}',
    new_mana_cost: '{3}{G}',
    old_mana_value: 4,
    new_mana_value: 4,
    old_type_line: 'Creature — Bear',
    new_type_line: 'Creature — Bear',
    old_power: '4',
    old_toughness: '3',
    new_power: '4',
    new_toughness: '5',
    old_oracle_text: '',
    new_oracle_text: '',
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence: 'same mana cost; original has no rules-text ability to lose; higher toughness',
    caveats: '',
    old_oracle_id: '6ba7ab42-918e-472a-b364-06073cc354d2',
    new_oracle_id: '89a2fab8-b074-42aa-a871-d9c5de2d0895',
  },

  // #448 — same mana, same type (Human Soldier → Human Soldier), higher toughness — should be strict_candidate
  {
    rank: 448,
    old_card: 'Thraben Valiant',
    new_card: 'Sun Sentinel',
    classification: 'near_strict_candidate',
    confidence_score: 40.0,
    old_mana_cost: '{1}{W}',
    new_mana_cost: '{1}{W}',
    old_mana_value: 2,
    new_mana_value: 2,
    old_type_line: 'Creature — Human Soldier',
    new_type_line: 'Creature — Human Soldier',
    old_power: '2',
    old_toughness: '1',
    new_power: '2',
    new_toughness: '2',
    old_oracle_text: 'Vigilance',
    new_oracle_text: 'Vigilance',
    old_keywords: 'Vigilance',
    new_keywords: 'Vigilance',
    upgrade_evidence: 'same mana cost; same rules text; higher toughness',
    caveats: '',
    old_oracle_id: 'dee0b358-b9da-49b9-a47f-7907cde6d8ee',
    new_oracle_id: '4db00a5e-7dbe-4387-90e9-c21ec1daa448',
  },

  // #410 — same mana, higher P/T, same oracle text, only subtype changes — should be high_confidence_with_caveat
  {
    rank: 410,
    old_card: 'Shu Grain Caravan',
    new_card: 'Amateur Hero',
    classification: 'near_strict_candidate',
    confidence_score: 43.0,
    old_mana_cost: '{2}{W}',
    new_mana_cost: '{2}{W}',
    old_mana_value: 3,
    new_mana_value: 3,
    old_type_line: 'Creature — Human Soldier',
    new_type_line: 'Creature — Human Hero',
    old_power: '2',
    old_toughness: '2',
    new_power: '3',
    new_toughness: '3',
    old_oracle_text: 'When this creature enters, you gain 2 life.',
    new_oracle_text: 'When this creature enters, you gain 2 life.',
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence: 'same mana cost; same rules text; higher power; higher toughness',
    caveats: 'creature subtype changes',
    old_oracle_id: '587e9f15-1d79-458f-a073-229b828b2393',
    new_oracle_id: 'fc8ee6e1-a2e1-4033-a164-7968fc79dd27',
  },

  // ─── correct rows (positive control) ────────────────────────────────────────

  // #22 — sorcery draw-2, correct strict_candidate with Seek upside
  {
    rank: 22,
    old_card: 'Counsel of the Soratami',
    new_card: 'Unexpected Conversion',
    classification: 'strict_candidate',
    confidence_score: 71,
    old_mana_cost: '{2}{U}',
    new_mana_cost: '{2}{U}',
    old_mana_value: 3,
    new_mana_value: 3,
    old_type_line: 'Sorcery',
    new_type_line: 'Sorcery',
    old_power: null,
    old_toughness: null,
    new_power: null,
    new_toughness: null,
    old_oracle_text: 'Draw two cards.',
    new_oracle_text:
      'Draw two cards. Then you may exile an instant or sorcery card from your hand. If you do, search your hand and library for any number of cards with the same name, exile them, then shuffle. Seek an instant or sorcery card for each card exiled from your hand this way.',
    old_keywords: '',
    new_keywords: 'Seek',
    upgrade_evidence: 'same mana cost; new rules text contains original effect; adds Seek',
    caveats: '',
    old_oracle_id: '62ddc5ae-ced9-4319-854c-1a114c6afc3f',
    new_oracle_id: '071fc287-c492-469c-8146-0570565231f2',
  },

  // #99 — correct strict_candidate: counter → Morbid upside
  {
    rank: 99,
    old_card: 'Battlegrowth',
    new_card: 'Hunger of the Howlpack',
    classification: 'strict_candidate',
    confidence_score: 60.4,
    old_mana_cost: '{G}',
    new_mana_cost: '{G}',
    old_mana_value: 1,
    new_mana_value: 1,
    old_type_line: 'Instant',
    new_type_line: 'Instant',
    old_power: null,
    old_toughness: null,
    new_power: null,
    new_toughness: null,
    old_oracle_text: 'Put a +1/+1 counter on target creature.',
    new_oracle_text:
      'Put a +1/+1 counter on target creature.\nMorbid — Put three +1/+1 counters on that creature instead if a creature died this turn.',
    old_keywords: '',
    new_keywords: 'Morbid',
    upgrade_evidence: 'same mana cost; new rules text contains original effect; adds Morbid',
    caveats: '',
    old_oracle_id: '650bf82e-7f83-470c-bf4a-34281bfe9341',
    new_oracle_id: '296dee6b-6ec1-4ea4-8dc3-23080dd37646',
  },

  // #314 — correct strict_candidate: destroy all creatures → same + can't regenerate
  {
    rank: 314,
    old_card: 'Day of Judgment',
    new_card: 'Wrath of God',
    classification: 'strict_candidate',
    confidence_score: 50.2,
    old_mana_cost: '{2}{W}{W}',
    new_mana_cost: '{2}{W}{W}',
    old_mana_value: 4,
    new_mana_value: 4,
    old_type_line: 'Sorcery',
    new_type_line: 'Sorcery',
    old_power: null,
    old_toughness: null,
    new_power: null,
    new_toughness: null,
    old_oracle_text: 'Destroy all creatures.',
    new_oracle_text: "Destroy all creatures. They can't be regenerated.",
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence: 'same mana cost; new rules text contains original effect',
    caveats: '',
    old_oracle_id: 'd057289d-5e28-43d5-8ff3-4a1bc723477d',
    new_oracle_id: '34515b16-c9a4-4f98-8c77-416a7a523407',
  },

  // #362 — correct high_confidence_with_caveat: same mana, same text, higher P/T, same creature type
  {
    rank: 362,
    old_card: 'Deep-Sea Serpent',
    new_card: 'Sea Monster',
    classification: 'high_confidence_with_caveat',
    confidence_score: 48.0,
    old_mana_cost: '{4}{U}{U}',
    new_mana_cost: '{4}{U}{U}',
    old_mana_value: 6,
    new_mana_value: 6,
    old_type_line: 'Creature — Serpent',
    new_type_line: 'Creature — Serpent',
    old_power: '5',
    old_toughness: '5',
    new_power: '6',
    new_toughness: '6',
    old_oracle_text: "This creature can't attack unless defending player controls an Island.",
    new_oracle_text: "This creature can't attack unless defending player controls an Island.",
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence: 'same mana cost; same rules text; higher power; higher toughness',
    caveats: 'creature subtype changes',
    old_oracle_id: '7fbb98cc-585c-4184-97f5-9b3d3ebdb1e5',
    new_oracle_id: '21b07ce7-b4f9-438c-8c09-e624557d62d2',
  },

  // #259 — CRITICAL: Primal Cocoon sacrifices itself on attack/block — strict_candidate with no caveat
  {
    rank: 259,
    old_card: 'Forced Adaptation',
    new_card: 'Primal Cocoon',
    classification: 'strict_candidate',
    confidence_score: 53.3,
    old_mana_cost: '{G}',
    new_mana_cost: '{G}',
    old_mana_value: 1,
    new_mana_value: 1,
    old_type_line: 'Enchantment — Aura',
    new_type_line: 'Enchantment — Aura',
    old_power: null,
    old_toughness: null,
    new_power: null,
    new_toughness: null,
    old_oracle_text:
      'Enchant creature\nAt the beginning of your upkeep, put a +1/+1 counter on enchanted creature.',
    new_oracle_text:
      'Enchant creature\nAt the beginning of your upkeep, put a +1/+1 counter on enchanted creature.\nWhen enchanted creature attacks or blocks, sacrifice this Aura.',
    old_keywords: 'Enchant',
    new_keywords: 'Enchant',
    upgrade_evidence: 'same mana cost; new rules text contains original effect',
    // NOTE: sacrifice on attack/block is a significant drawback — should be flagged
    caveats: '',
    old_oracle_id: '1c859c97-74df-4360-baf8-0f79eae97c45',
    new_oracle_id: '79f575b3-ebd7-4d6a-acb9-27c16bcc7a39',
  },

  // #361 — EDGE CASE: Builder's Bane costs {X}{X}{R} vs By Force {X}{R}
  {
    rank: 361,
    old_card: 'By Force',
    new_card: "Builder's Bane",
    classification: 'high_confidence_with_caveat',
    confidence_score: 48.0,
    old_mana_cost: '{X}{R}',
    new_mana_cost: '{X}{X}{R}',
    old_mana_value: 1,
    new_mana_value: 1,
    old_type_line: 'Sorcery',
    new_type_line: 'Sorcery',
    old_power: null,
    old_toughness: null,
    new_power: null,
    new_toughness: null,
    old_oracle_text: 'Destroy X target artifacts.',
    new_oracle_text:
      "Destroy X target artifacts. Builder's Bane deals damage to each player equal to the number of artifacts they controlled that were put into a graveyard this way.",
    old_keywords: '',
    new_keywords: '',
    upgrade_evidence: 'new rules text contains original effect',
    // NOTE: costs double the generic mana for the same X — not adequately flagged
    caveats: 'different mana symbols',
    old_oracle_id: '7ce950fb-e065-45d3-aeff-f8c475460754',
    new_oracle_id: '814adb99-6100-4c36-96d9-763bc20dca5d',
  },
];
