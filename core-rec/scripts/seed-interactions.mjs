#!/usr/bin/env node
/**
 * scripts/seed-interactions.mjs
 *
 * Upserts 100 MTG card interactions and combos (listType = 'interaction') into the database.
 * Each interaction is a named CardList whose cards come from the local CardCache.
 *
 * Each card inside CardListItem is assigned:
 *   - role: 'enabler' | 'payoff' | 'piece'
 *   - position: order within the interaction
 *
 * CardList fields:
 *   - folder: 'interactions'
 *   - category: 'combo' | 'synergy' | 'infinite' | 'lock' | 'other'
 *   - listType: 'interaction'
 *   - source: 'manual'
 *   - generatorKey: unique key for the interaction
 *   - tags: categorization & filter tags
 *
 * Usage:
 *   node scripts/seed-interactions.mjs
 *
 * Safe to re-run: existing interactions are updated in-place; items are replaced.
 */

import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

// ---------------------------------------------------------------------------
// 100 Interaction Definitions
// ---------------------------------------------------------------------------

const INTERACTIONS = [
  // 1. Splinter Twin
  {
    key: 'interaction-splinter-twin',
    name: 'Splinter Twin',
    description: 'Splinter Twin + Deceiver Exarch → arbitrarily many hasty Exarch tokens.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-creatures', 'haste', 'win-con', 'modern-classic'],
    cards: [
      { name: 'Splinter Twin', role: 'enabler' },
      { name: 'Deceiver Exarch', role: 'payoff' },
    ],
  },
  // 2. Kiki-Conscripts
  {
    key: 'interaction-kiki-conscripts',
    name: 'Kiki-Conscripts',
    description: 'Kiki-Jiki, Mirror Breaker + Zealous Conscripts → arbitrarily many hasty Conscripts.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-creatures', 'haste', 'win-con', 'kiki-jiki'],
    cards: [
      { name: 'Kiki-Jiki, Mirror Breaker', role: 'enabler' },
      { name: 'Zealous Conscripts', role: 'payoff' },
    ],
  },
  // 3. Kiki-Restoration Angel
  {
    key: 'interaction-kiki-restoration-angel',
    name: 'Kiki-Restoration Angel',
    description: 'Kiki-Jiki + Restoration Angel → arbitrarily many Angels.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-creatures', 'haste', 'win-con', 'kiki-jiki', 'blink'],
    cards: [
      { name: 'Kiki-Jiki, Mirror Breaker', role: 'enabler' },
      { name: 'Restoration Angel', role: 'payoff' },
    ],
  },
  // 4. Heliod-Ballista
  {
    key: 'interaction-heliod-ballista',
    name: 'Heliod-Ballista',
    description: 'Heliod, Sun-Crowned + Walking Ballista → repeatable/infinite damage once Ballista can gain lifelink.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-damage', 'lifegain', 'counters', 'win-con', 'pioneer-classic'],
    cards: [
      { name: 'Heliod, Sun-Crowned', role: 'enabler' },
      { name: 'Walking Ballista', role: 'payoff' },
    ],
  },
  // 5. Thopter-Sword
  {
    key: 'interaction-thopter-sword',
    name: 'Thopter-Sword',
    description: 'Thopter Foundry + Sword of the Meek → convert mana into Thopters, life, and recurring Sword triggers.',
    folder: 'interactions',
    category: 'combo',
    tags: ['tokens', 'lifegain', 'artifacts', 'recursion'],
    cards: [
      { name: 'Thopter Foundry', role: 'enabler' },
      { name: 'Sword of the Meek', role: 'piece' },
    ],
  },
  // 6. Devoted Druid Combo
  {
    key: 'interaction-devoted-druid-combo',
    name: 'Devoted Druid Combo',
    description: 'Devoted Druid + Vizier of Remedies → arbitrarily large amounts of green mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'counters', 'green', 'creature-combo'],
    cards: [
      { name: 'Devoted Druid', role: 'piece' },
      { name: 'Vizier of Remedies', role: 'enabler' },
    ],
  },
  // 7. Melira Redcap
  {
    key: 'interaction-melira-redcap',
    name: 'Melira Redcap',
    description: 'Melira, Sylvok Outcast + Murderous Redcap + sacrifice outlet → infinite sacrifice/death triggers and damage.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-damage', 'persist', 'sacrifice', 'death-triggers', 'win-con'],
    cards: [
      { name: 'Melira, Sylvok Outcast', role: 'enabler' },
      { name: 'Murderous Redcap', role: 'payoff' },
      { name: 'Viscera Seer', role: 'piece' },
    ],
  },
  // 8. Melira Finks
  {
    key: 'interaction-melira-finks',
    name: 'Melira Finks',
    description: 'Melira + Kitchen Finks + sacrifice outlet → infinite life and sacrifice/death triggers.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-life', 'persist', 'sacrifice', 'death-triggers'],
    cards: [
      { name: 'Melira, Sylvok Outcast', role: 'enabler' },
      { name: 'Kitchen Finks', role: 'piece' },
      { name: 'Viscera Seer', role: 'piece' },
    ],
  },
  // 9. Anafenza Finks
  {
    key: 'interaction-anafenza-finks',
    name: 'Anafenza Finks',
    description: 'Anafenza, Kin-Tree Spirit + Kitchen Finks + sacrifice outlet → repeatable persist loop.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-life', 'persist', 'bolster', 'sacrifice', 'death-triggers'],
    cards: [
      { name: 'Anafenza, Kin-Tree Spirit', role: 'enabler' },
      { name: 'Kitchen Finks', role: 'piece' },
      { name: 'Viscera Seer', role: 'piece' },
    ],
  },
  // 10. Saheeli-Cat
  {
    key: 'interaction-saheeli-cat',
    name: 'Saheeli-Cat',
    description: 'Saheeli Rai + Felidar Guardian → arbitrarily many hasty Guardian tokens.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-creatures', 'haste', 'planeswalker', 'blink', 'win-con'],
    cards: [
      { name: 'Saheeli Rai', role: 'enabler' },
      { name: 'Felidar Guardian', role: 'payoff' },
    ],
  },
  // 11. Painter-Stone
  {
    key: 'interaction-painter-stone',
    name: 'Painter-Stone',
    description: 'Painter’s Servant + Grindstone → mill an opponent’s library.',
    folder: 'interactions',
    category: 'combo',
    tags: ['mill', 'legacy-classic', 'artifacts', 'win-con'],
    cards: [
      { name: "Painter's Servant", role: 'enabler' },
      { name: 'Grindstone', role: 'payoff' },
    ],
  },
  // 12. Rest in Peace + Helm
  {
    key: 'interaction-rip-helm',
    name: 'Rest in Peace + Helm',
    description: 'Rest in Peace + Helm of Obedience → exile an opponent’s library.',
    folder: 'interactions',
    category: 'combo',
    tags: ['exile-library', 'mill', 'legacy-classic', 'win-con', 'graveyard-hate'],
    cards: [
      { name: 'Rest in Peace', role: 'enabler' },
      { name: 'Helm of Obedience', role: 'payoff' },
    ],
  },
  // 13. Leyline + Helm
  {
    key: 'interaction-leyline-helm',
    name: 'Leyline + Helm',
    description: 'Leyline of the Void + Helm of Obedience → exile an opponent’s library.',
    folder: 'interactions',
    category: 'combo',
    tags: ['exile-library', 'mill', 'win-con', 'graveyard-hate'],
    cards: [
      { name: 'Leyline of the Void', role: 'enabler' },
      { name: 'Helm of Obedience', role: 'payoff' },
    ],
  },
  // 14. Dark Depths
  {
    key: 'interaction-dark-depths-stage',
    name: 'Dark Depths',
    description: 'Dark Depths + Thespian’s Stage → make Marit Lage without paying ten mana.',
    folder: 'interactions',
    category: 'combo',
    tags: ['marit-lage', 'lands', 'legacy-classic', 'tokens'],
    cards: [
      { name: 'Dark Depths', role: 'piece' },
      { name: "Thespian's Stage", role: 'enabler' },
    ],
  },
  // 15. Depths-Hexmage
  {
    key: 'interaction-depths-hexmage',
    name: 'Depths-Hexmage',
    description: 'Dark Depths + Vampire Hexmage → immediately remove the ice counters and make Marit Lage.',
    folder: 'interactions',
    category: 'combo',
    tags: ['marit-lage', 'counters', 'lands', 'tokens'],
    cards: [
      { name: 'Dark Depths', role: 'piece' },
      { name: 'Vampire Hexmage', role: 'enabler' },
    ],
  },
  // 16. Marit Lage Protection
  {
    key: 'interaction-marit-lage-protection',
    name: 'Marit Lage Protection',
    description: 'Dark Depths + Sylvan Safekeeper → lands help protect the resulting 20/20.',
    folder: 'interactions',
    category: 'synergy',
    tags: ['marit-lage', 'protection', 'shroud', 'lands'],
    cards: [
      { name: 'Dark Depths', role: 'piece' },
      { name: 'Sylvan Safekeeper', role: 'enabler' },
    ],
  },
  // 17. Show and Tell + Emrakul
  {
    key: 'interaction-show-and-tell-emrakul',
    name: 'Show and Tell + Emrakul',
    description: 'Show and Tell + Emrakul, the Aeons Torn → cheat a massive threat into play.',
    folder: 'interactions',
    category: 'combo',
    tags: ['cheat-into-play', 'eldrazi', 'legacy-classic', 'annihilator'],
    cards: [
      { name: 'Show and Tell', role: 'enabler' },
      { name: 'Emrakul, the Aeons Torn', role: 'payoff' },
    ],
  },
  // 18. Sneak Attack + Emrakul
  {
    key: 'interaction-sneak-attack-emrakul',
    name: 'Sneak Attack + Emrakul',
    description: 'Sneak Attack + Emrakul → one-mana hasty Emrakul attack.',
    folder: 'interactions',
    category: 'combo',
    tags: ['cheat-into-play', 'eldrazi', 'haste', 'annihilator'],
    cards: [
      { name: 'Sneak Attack', role: 'enabler' },
      { name: 'Emrakul, the Aeons Torn', role: 'payoff' },
    ],
  },
  // 19. Sneak Attack + Griselbrand
  {
    key: 'interaction-sneak-attack-griselbrand',
    name: 'Sneak Attack + Griselbrand',
    description: 'Sneak Attack + Griselbrand → cheap hasty lifelink threat plus huge card draw.',
    folder: 'interactions',
    category: 'combo',
    tags: ['cheat-into-play', 'card-draw', 'haste', 'lifelink'],
    cards: [
      { name: 'Sneak Attack', role: 'enabler' },
      { name: 'Griselbrand', role: 'payoff' },
    ],
  },
  // 20. Reanimate + Entomb
  {
    key: 'interaction-reanimate-entomb',
    name: 'Reanimate + Entomb',
    description: 'Entomb + Reanimate → tutor virtually any creature into the graveyard and immediately reanimate it.',
    folder: 'interactions',
    category: 'combo',
    tags: ['reanimation', 'tutor', 'graveyard', 'cheat-into-play'],
    cards: [
      { name: 'Entomb', role: 'enabler' },
      { name: 'Reanimate', role: 'payoff' },
    ],
  },
  // 21. Animate Dead + Worldgorger Dragon
  {
    key: 'interaction-animate-dead-worldgorger',
    name: 'Animate Dead + Worldgorger Dragon',
    description: 'creates a repeatable exile/return loop that can generate arbitrarily large mana with appropriate mana-producing permanents.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'reanimation', 'etb-loop', 'dragon'],
    cards: [
      { name: 'Animate Dead', role: 'enabler' },
      { name: 'Worldgorger Dragon', role: 'piece' },
    ],
  },
  // 22. Necromancy + Worldgorger Dragon
  {
    key: 'interaction-necromancy-worldgorger',
    name: 'Necromancy + Worldgorger Dragon',
    description: 'another Worldgorger loop at instant speed.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'reanimation', 'instant-speed', 'etb-loop'],
    cards: [
      { name: 'Necromancy', role: 'enabler' },
      { name: 'Worldgorger Dragon', role: 'piece' },
    ],
  },
  // 23. Dance of the Dead + Worldgorger Dragon
  {
    key: 'interaction-dance-of-the-dead-worldgorger',
    name: 'Dance of the Dead + Worldgorger Dragon',
    description: 'another version of the same Worldgorger engine.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'reanimation', 'etb-loop'],
    cards: [
      { name: 'Dance of the Dead', role: 'enabler' },
      { name: 'Worldgorger Dragon', role: 'piece' },
    ],
  },
  // 24. Exquisite Blood + Sanguine Bond
  {
    key: 'interaction-exquisite-blood-sanguine-bond',
    name: 'Exquisite Blood + Sanguine Bond',
    description: 'life loss causes life gain, which causes more life loss → lethal loop.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-damage', 'infinite-life', 'lifegain', 'drain', 'win-con'],
    cards: [
      { name: 'Exquisite Blood', role: 'enabler' },
      { name: 'Sanguine Bond', role: 'payoff' },
    ],
  },
  // 25. Exquisite Blood + Vito
  {
    key: 'interaction-exquisite-blood-vito',
    name: 'Exquisite Blood + Vito',
    description: 'Exquisite Blood + Vito, Thorn of the Dusk Rose → lethal life-gain/life-loss loop.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-damage', 'infinite-life', 'drain', 'vampires', 'win-con'],
    cards: [
      { name: 'Exquisite Blood', role: 'enabler' },
      { name: 'Vito, Thorn of the Dusk Rose', role: 'payoff' },
    ],
  },
  // 26. Bloodchief-Mindcrank
  {
    key: 'interaction-bloodchief-mindcrank',
    name: 'Bloodchief-Mindcrank',
    description: 'Bloodchief Ascension + Mindcrank → once Ascension is active, damage/milling feeds a lethal loop.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mill', 'infinite-damage', 'mill', 'quest-counters', 'win-con'],
    cards: [
      { name: 'Bloodchief Ascension', role: 'payoff' },
      { name: 'Mindcrank', role: 'enabler' },
    ],
  },
  // 27. Duskmantle-Mindcrank
  {
    key: 'interaction-duskmantle-mindcrank',
    name: 'Duskmantle-Mindcrank',
    description: 'Duskmantle Guildmage + Mindcrank → activated Guildmage ability turns milling/life loss into a lethal loop.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mill', 'infinite-damage', 'dimir', 'win-con'],
    cards: [
      { name: 'Duskmantle Guildmage', role: 'payoff' },
      { name: 'Mindcrank', role: 'enabler' },
    ],
  },
  // 28. Niv-Mizzet + Curiosity
  {
    key: 'interaction-niv-mizzet-curiosity',
    name: 'Niv-Mizzet + Curiosity',
    description: 'Niv-Mizzet, the Firemind + Curiosity → drawing deals damage, which draws another card.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-draw', 'infinite-damage', 'card-draw', 'win-con'],
    cards: [
      { name: 'Niv-Mizzet, the Firemind', role: 'piece' },
      { name: 'Curiosity', role: 'enabler' },
    ],
  },
  // 29. Niv-Mizzet + Ophidian Eye
  {
    key: 'interaction-niv-mizzet-ophidian-eye',
    name: 'Niv-Mizzet + Ophidian Eye',
    description: 'same basic draw/damage engine with flash enchantment.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-draw', 'infinite-damage', 'card-draw', 'flash', 'win-con'],
    cards: [
      { name: 'Niv-Mizzet, the Firemind', role: 'piece' },
      { name: 'Ophidian Eye', role: 'enabler' },
    ],
  },
  // 30. Niv-Mizzet, Parun + Curiosity
  {
    key: 'interaction-niv-mizzet-parun-curiosity',
    name: 'Niv-Mizzet, Parun + Curiosity',
    description: 'repeatable draw/damage chain with uncounterable Niv-Mizzet, Parun.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-draw', 'infinite-damage', 'uncounterable', 'win-con'],
    cards: [
      { name: 'Niv-Mizzet, Parun', role: 'piece' },
      { name: 'Curiosity', role: 'enabler' },
    ],
  },
  // 31. Basalt Monolith + Rings
  {
    key: 'interaction-basalt-monolith-rings',
    name: 'Basalt Monolith + Rings',
    description: 'Basalt Monolith + Rings of Brighthearth → arbitrarily large colorless mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'artifacts', 'colorless'],
    cards: [
      { name: 'Basalt Monolith', role: 'piece' },
      { name: 'Rings of Brighthearth', role: 'enabler' },
    ],
  },
  // 32. Basalt Monolith + Power Artifact
  {
    key: 'interaction-basalt-monolith-power-artifact',
    name: 'Basalt Monolith + Power Artifact',
    description: 'Basalt Monolith + Power Artifact → arbitrarily large colorless mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'artifacts', 'cost-reduction', 'colorless'],
    cards: [
      { name: 'Basalt Monolith', role: 'piece' },
      { name: 'Power Artifact', role: 'enabler' },
    ],
  },
  // 33. Grim Monolith + Power Artifact
  {
    key: 'interaction-grim-monolith-power-artifact',
    name: 'Grim Monolith + Power Artifact',
    description: 'Grim Monolith + Power Artifact → arbitrarily large colorless mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'artifacts', 'cost-reduction', 'colorless'],
    cards: [
      { name: 'Grim Monolith', role: 'piece' },
      { name: 'Power Artifact', role: 'enabler' },
    ],
  },
  // 34. Isochron Scepter + Dramatic Reversal
  {
    key: 'interaction-isochron-scepter-dramatic-reversal',
    name: 'Isochron Scepter + Dramatic Reversal',
    description: 'with nonland mana sources producing enough mana → infinite untaps/mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-untaps', 'artifacts', 'isorev', 'imprint'],
    cards: [
      { name: 'Isochron Scepter', role: 'enabler' },
      { name: 'Dramatic Reversal', role: 'piece' },
    ],
  },
  // 35. Deadeye Navigator + Peregrine Drake
  {
    key: 'interaction-deadeye-navigator-peregrine-drake',
    name: 'Deadeye Navigator + Peregrine Drake',
    description: 'repeatedly blink Drake → arbitrarily large mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'soulbond', 'blink', 'lands-untap'],
    cards: [
      { name: 'Deadeye Navigator', role: 'enabler' },
      { name: 'Peregrine Drake', role: 'payoff' },
    ],
  },
  // 36. Palinchron + High Tide
  {
    key: 'interaction-palinchron-high-tide',
    name: 'Palinchron + High Tide',
    description: 'sufficiently enhanced Islands allow Palinchron to repeatedly untap lands for net mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'storm', 'mana-doubler', 'blue'],
    cards: [
      { name: 'Palinchron', role: 'payoff' },
      { name: 'High Tide', role: 'enabler' },
    ],
  },
  // 37. Palinchron + Deadeye Navigator
  {
    key: 'interaction-palinchron-deadeye-navigator',
    name: 'Palinchron + Deadeye Navigator',
    description: 'repeatable blinking/untapping produces arbitrarily large mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'soulbond', 'blink', 'lands-untap'],
    cards: [
      { name: 'Palinchron', role: 'payoff' },
      { name: 'Deadeye Navigator', role: 'enabler' },
    ],
  },
  // 38. Peregrine Drake + Ghostly Flicker
  {
    key: 'interaction-peregrine-drake-ghostly-flicker',
    name: 'Peregrine Drake + Ghostly Flicker',
    description: 'with Archaeomancer or Mnemonic Wall → repeated flickers and potentially infinite mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-flicker', 'recursion', 'pauper-classic'],
    cards: [
      { name: 'Peregrine Drake', role: 'piece' },
      { name: 'Ghostly Flicker', role: 'enabler' },
      { name: 'Archaeomancer', role: 'payoff' },
    ],
  },
  // 39. Freed from the Real + Bloom Tender
  {
    key: 'interaction-freed-from-the-real-bloom-tender',
    name: 'Freed from the Real + Bloom Tender',
    description: 'if Tender produces enough appropriate mana → infinite untaps/mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-untaps', 'auras', 'dorks'],
    cards: [
      { name: 'Freed from the Real', role: 'enabler' },
      { name: 'Bloom Tender', role: 'payoff' },
    ],
  },
  // 40. Pemmin’s Aura + Bloom Tender
  {
    key: 'interaction-pemmins-aura-bloom-tender',
    name: 'Pemmin’s Aura + Bloom Tender',
    description: 'similar infinite-mana engine with protective modal aura.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-untaps', 'auras', 'protection'],
    cards: [
      { name: "Pemmin's Aura", role: 'enabler' },
      { name: 'Bloom Tender', role: 'payoff' },
    ],
  },
  // 41. Umbral Mantle + Priest of Titania
  {
    key: 'interaction-umbral-mantle-priest-of-titania',
    name: 'Umbral Mantle + Priest of Titania',
    description: 'enough Elves → infinite green mana and arbitrarily large Priest.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-power', 'elves', 'equipment'],
    cards: [
      { name: 'Umbral Mantle', role: 'enabler' },
      { name: 'Priest of Titania', role: 'payoff' },
    ],
  },
  // 42. Staff of Domination + Priest of Titania
  {
    key: 'interaction-staff-of-domination-priest-of-titania',
    name: 'Staff of Domination + Priest of Titania',
    description: 'enough Elves → infinite mana, life, and cards.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-life', 'infinite-draw', 'elves'],
    cards: [
      { name: 'Staff of Domination', role: 'enabler' },
      { name: 'Priest of Titania', role: 'payoff' },
    ],
  },
  // 43. Wirewood Channeler + Staff of Domination
  {
    key: 'interaction-wirewood-channeler-staff-of-domination',
    name: 'Wirewood Channeler + Staff of Domination',
    description: 'enough Elves → infinite mana/card draw in any color combination.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-draw', 'infinite-life', 'elves', 'color-fixing'],
    cards: [
      { name: 'Wirewood Channeler', role: 'payoff' },
      { name: 'Staff of Domination', role: 'enabler' },
    ],
  },
  // 44. Ashaya + Quirion Ranger
  {
    key: 'interaction-ashaya-quirion-ranger',
    name: 'Ashaya + Quirion Ranger',
    description: 'Ashaya, Soul of the Wild turns creatures into Forests, enabling powerful Ranger untap loops with suitable mana creatures.',
    folder: 'interactions',
    category: 'synergy',
    tags: ['untap-loops', 'bounce-loops', 'lands-matter', 'mana-dorks'],
    cards: [
      { name: 'Ashaya, Soul of the Wild', role: 'enabler' },
      { name: 'Quirion Ranger', role: 'piece' },
    ],
  },
  // 45. Ashaya + Argothian Elder
  {
    key: 'interaction-ashaya-argothian-elder',
    name: 'Ashaya + Argothian Elder',
    description: 'Elder can untap itself and another land/creature-land, enabling infinite mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'lands-matter', 'untap-loops'],
    cards: [
      { name: 'Ashaya, Soul of the Wild', role: 'enabler' },
      { name: 'Argothian Elder', role: 'payoff' },
    ],
  },
  // 46. Selvala + Staff of Domination
  {
    key: 'interaction-selvala-staff-of-domination',
    name: 'Selvala + Staff of Domination',
    description: 'sufficient Selvala mana production enables repeated untaps and potentially infinite mana/cards.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-draw', 'power-matters'],
    cards: [
      { name: 'Selvala, Heart of the Wilds', role: 'payoff' },
      { name: 'Staff of Domination', role: 'enabler' },
    ],
  },
  // 47. Selvala + Umbral Mantle
  {
    key: 'interaction-selvala-umbral-mantle',
    name: 'Selvala + Umbral Mantle',
    description: 'repeated untaps can create arbitrarily large mana and power.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-power', 'power-matters', 'equipment'],
    cards: [
      { name: 'Selvala, Heart of the Wilds', role: 'payoff' },
      { name: 'Umbral Mantle', role: 'enabler' },
    ],
  },
  // 48. Kinnan + Basalt Monolith
  {
    key: 'interaction-kinnan-basalt-monolith',
    name: 'Kinnan + Basalt Monolith',
    description: 'Kinnan, Bonder Prodigy makes Basalt produce more than it costs to untap → infinite colorless mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'mana-doubler', 'artifacts', 'colorless'],
    cards: [
      { name: 'Kinnan, Bonder Prodigy', role: 'enabler' },
      { name: 'Basalt Monolith', role: 'piece' },
    ],
  },
  // 49. Forsaken Monument + Basalt Monolith
  {
    key: 'interaction-forsaken-monument-basalt-monolith',
    name: 'Forsaken Monument + Basalt Monolith',
    description: 'extra mana production enables infinite colorless mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'colorless', 'artifacts'],
    cards: [
      { name: 'Forsaken Monument', role: 'enabler' },
      { name: 'Basalt Monolith', role: 'piece' },
    ],
  },
  // 50. Zirda + Basalt Monolith
  {
    key: 'interaction-zirda-basalt-monolith',
    name: 'Zirda + Basalt Monolith',
    description: 'reduced untap cost enables infinite colorless mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'cost-reduction', 'companion', 'colorless'],
    cards: [
      { name: 'Zirda, the Dawnwaker', role: 'enabler' },
      { name: 'Basalt Monolith', role: 'piece' },
    ],
  },
  // 51. Food Chain + Misthollow Griffin
  {
    key: 'interaction-food-chain-misthollow-griffin',
    name: 'Food Chain + Misthollow Griffin',
    description: 'exile Griffin for mana and recast it from exile → repeatable creature mana.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'cast-from-exile', 'creature-mana'],
    cards: [
      { name: 'Food Chain', role: 'enabler' },
      { name: 'Misthollow Griffin', role: 'payoff' },
    ],
  },
  // 52. Food Chain + Eternal Scourge
  {
    key: 'interaction-food-chain-eternal-scourge',
    name: 'Food Chain + Eternal Scourge',
    description: 'same basic creature mana engine with colorless castable creature.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'cast-from-exile', 'colorless', 'creature-mana'],
    cards: [
      { name: 'Food Chain', role: 'enabler' },
      { name: 'Eternal Scourge', role: 'payoff' },
    ],
  },
  // 53. Food Chain + Squee, the Immortal
  {
    key: 'interaction-food-chain-squee-the-immortal',
    name: 'Food Chain + Squee, the Immortal',
    description: 'same infinite creature mana engine with red legendary goblin.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'cast-from-exile', 'goblins', 'creature-mana'],
    cards: [
      { name: 'Food Chain', role: 'enabler' },
      { name: 'Squee, the Immortal', role: 'payoff' },
    ],
  },
  // 54. Aluren + Cavern Harpy
  {
    key: 'interaction-aluren-cavern-harpy',
    name: 'Aluren + Cavern Harpy',
    description: 'repeatedly cast/bounce Harpy, enabling ETB/cast-trigger combo engines.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-cast', 'bounce-loop', 'legacy-classic', 'etb-loop'],
    cards: [
      { name: 'Aluren', role: 'enabler' },
      { name: 'Cavern Harpy', role: 'piece' },
    ],
  },
  // 55. Aluren + Acererak
  {
    key: 'interaction-aluren-acererak',
    name: 'Aluren + Acererak',
    description: 'Acererak the Archlich can repeatedly venture through non–Tomb of Annihilation dungeons.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-dungeons', 'infinite-drain', 'infinite-draw', 'win-con'],
    cards: [
      { name: 'Aluren', role: 'enabler' },
      { name: 'Acererak the Archlich', role: 'payoff' },
    ],
  },
  // 56. Cloudstone Curio + Kobolds
  {
    key: 'interaction-cloudstone-curio-kobolds',
    name: 'Cloudstone Curio + Kobolds',
    description: 'zero-mana creatures can repeatedly bounce one another for cast/ETB engines.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-etb', 'infinite-storm', 'zero-cost', 'bounce-loop'],
    cards: [
      { name: 'Cloudstone Curio', role: 'enabler' },
      { name: 'Kobolds of Kher Keep', role: 'piece' },
      { name: 'Crimson Kobolds', role: 'piece' },
    ],
  },
  // 57. Cloudstone Curio + Elves
  {
    key: 'interaction-cloudstone-curio-elves',
    name: 'Cloudstone Curio + Elves',
    description: 'mana-positive Elves and ETB creatures can create loops.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-draw', 'elves', 'bounce-loop'],
    cards: [
      { name: 'Cloudstone Curio', role: 'enabler' },
      { name: 'Heritage Druid', role: 'piece' },
      { name: 'Nettle Sentinel', role: 'payoff' },
    ],
  },
  // 58. Temur Sabertooth + Dockside Extortionist
  {
    key: 'interaction-temur-sabertooth-dockside-extortionist',
    name: 'Temur Sabertooth + Dockside Extortionist',
    description: 'enough opposing artifacts/enchantments lets Dockside generate more Treasures than the bounce/recast costs.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-treasures', 'cedh-staple', 'bounce-loop'],
    cards: [
      { name: 'Temur Sabertooth', role: 'enabler' },
      { name: 'Dockside Extortionist', role: 'payoff' },
    ],
  },
  // 59. Emiel + Dockside Extortionist
  {
    key: 'interaction-emiel-dockside-extortionist',
    name: 'Emiel + Dockside Extortionist',
    description: 'enough Dockside Treasures → infinite blink/ETB/Treasure loops.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-treasures', 'blink', 'cedh-staple'],
    cards: [
      { name: 'Emiel the Blessed', role: 'enabler' },
      { name: 'Dockside Extortionist', role: 'payoff' },
    ],
  },
  // 60. Barrin + Dockside Extortionist
  {
    key: 'interaction-barrin-dockside-extortionist',
    name: 'Barrin + Dockside Extortionist',
    description: 'sufficient Treasure production can fuel repeated Dockside casts with the right setup.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-treasures', 'sacrifice', 'bounce-loop'],
    cards: [
      { name: 'Barrin, Master Wizard', role: 'enabler' },
      { name: 'Dockside Extortionist', role: 'payoff' },
    ],
  },
  // 61. Underworld Breach + Lion’s Eye Diamond + Brain Freeze
  {
    key: 'interaction-underworld-breach-led-brain-freeze',
    name: 'Underworld Breach + Lion’s Eye Diamond + Brain Freeze',
    description: 'repeatedly escape LED and Brain Freeze, generating storm and milling libraries.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['storm', 'escape', 'graveyard', 'mill', 'win-con', 'cedh-staple'],
    cards: [
      { name: 'Underworld Breach', role: 'enabler' },
      { name: "Lion's Eye Diamond", role: 'piece' },
      { name: 'Brain Freeze', role: 'payoff' },
    ],
  },
  // 62. Underworld Breach + Grinding Station + Mox Amber
  {
    key: 'interaction-underworld-breach-grinding-station-mox-amber',
    name: 'Underworld Breach + Grinding Station + Mox Amber',
    description: 'recursive artifact casts fuel Grinding Station and Breach.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['escape', 'artifacts', 'mill', 'graveyard', 'modern-classic'],
    cards: [
      { name: 'Underworld Breach', role: 'enabler' },
      { name: 'Grinding Station', role: 'piece' },
      { name: 'Mox Amber', role: 'payoff' },
    ],
  },
  // 63. Yawgmoth + Young Wolf + Strangleroot Geist
  {
    key: 'interaction-yawgmoth-undying-loop',
    name: 'Yawgmoth + Young Wolf + Strangleroot Geist',
    description: 'Yawgmoth, Thran Physician uses undying creatures to create repeatable sacrifice/counter loops.',
    folder: 'interactions',
    category: 'combo',
    tags: ['undying', 'sacrifice', 'card-draw', 'counters', 'modern-classic'],
    cards: [
      { name: 'Yawgmoth, Thran Physician', role: 'enabler' },
      { name: 'Young Wolf', role: 'piece' },
      { name: 'Strangleroot Geist', role: 'piece' },
    ],
  },
  // 64. Yawgmoth + Two Undying Creatures + Blood Artist
  {
    key: 'interaction-yawgmoth-undying-blood-artist',
    name: 'Yawgmoth + Two Undying Creatures + Blood Artist',
    description: 'repeatable sacrifices become lethal drain.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-drain', 'infinite-damage', 'undying', 'sacrifice', 'win-con'],
    cards: [
      { name: 'Yawgmoth, Thran Physician', role: 'enabler' },
      { name: 'Young Wolf', role: 'piece' },
      { name: 'Blood Artist', role: 'payoff' },
    ],
  },
  // 65. Mikaeus + Triskelion
  {
    key: 'interaction-mikaeus-triskelion',
    name: 'Mikaeus + Triskelion',
    description: 'Mikaeus, the Unhallowed + Triskelion → repeatable death/return and damage loop.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-damage', 'undying', 'counters', 'win-con', 'commander-classic'],
    cards: [
      { name: 'Mikaeus, the Unhallowed', role: 'enabler' },
      { name: 'Triskelion', role: 'payoff' },
    ],
  },
  // 66. Mikaeus + Walking Ballista
  {
    key: 'interaction-mikaeus-walking-ballista',
    name: 'Mikaeus + Walking Ballista',
    description: 'with an appropriate sacrifice outlet → repeatable undying/death loop.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-death-triggers', 'undying', 'sacrifice', 'counters'],
    cards: [
      { name: 'Mikaeus, the Unhallowed', role: 'enabler' },
      { name: 'Walking Ballista', role: 'piece' },
      { name: 'Viscera Seer', role: 'payoff' },
    ],
  },
  // 67. Mikaeus + Woodfall Primus
  {
    key: 'interaction-mikaeus-woodfall-primus',
    name: 'Mikaeus + Woodfall Primus',
    description: 'sacrifice loops can repeatedly destroy noncreature permanents.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-destruction', 'undying', 'persist', 'sacrifice', 'land-destruction'],
    cards: [
      { name: 'Mikaeus, the Unhallowed', role: 'enabler' },
      { name: 'Woodfall Primus', role: 'payoff' },
      { name: 'Viscera Seer', role: 'piece' },
    ],
  },
  // 68. Reveillark + Karmic Guide
  {
    key: 'interaction-reveillark-karmic-guide',
    name: 'Reveillark + Karmic Guide',
    description: 'recursion loop with a sacrifice outlet.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-recursion', 'evoke', 'sacrifice', 'death-triggers', 'commander-classic'],
    cards: [
      { name: 'Reveillark', role: 'piece' },
      { name: 'Karmic Guide', role: 'piece' },
      { name: 'Viscera Seer', role: 'enabler' },
    ],
  },
  // 69. Reveillark + Karmic Guide + Altar of Dementia
  {
    key: 'interaction-reveillark-karmic-guide-altar-of-dementia',
    name: 'Reveillark + Karmic Guide + Altar of Dementia',
    description: 'infinite mill via the recursion loop.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mill', 'recursion', 'sacrifice', 'win-con'],
    cards: [
      { name: 'Reveillark', role: 'piece' },
      { name: 'Karmic Guide', role: 'piece' },
      { name: 'Altar of Dementia', role: 'payoff' },
    ],
  },
  // 70. Sun Titan + Fiend Hunter
  {
    key: 'interaction-sun-titan-fiend-hunter',
    name: 'Sun Titan + Fiend Hunter',
    description: 'with a sacrifice outlet, creates repeatable death/ETB recursion.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-recursion', 'etb-loop', 'sacrifice', 'death-triggers'],
    cards: [
      { name: 'Sun Titan', role: 'piece' },
      { name: 'Fiend Hunter', role: 'piece' },
      { name: 'Viscera Seer', role: 'enabler' },
    ],
  },
  // 71. Leonin Relic-Warder + Animate Dead
  {
    key: 'interaction-leonin-relic-warder-animate-dead',
    name: 'Leonin Relic-Warder + Animate Dead',
    description: 'recurring enchantment/creature interaction can loop with sacrifice/death payoffs.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-death-triggers', 'infinite-etb', 'reanimation', 'enchantment-loop'],
    cards: [
      { name: 'Leonin Relic-Warder', role: 'piece' },
      { name: 'Animate Dead', role: 'enabler' },
    ],
  },
  // 72. Saffi Eriksdotter + Sun Titan
  {
    key: 'interaction-saffi-eriksdotter-sun-titan',
    name: 'Saffi Eriksdotter + Sun Titan',
    description: 'with a sacrifice outlet, repeatedly recur Saffi/Titan.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-recursion', 'sacrifice', 'death-triggers', 'etb-loop'],
    cards: [
      { name: 'Saffi Eriksdotter', role: 'enabler' },
      { name: 'Sun Titan', role: 'piece' },
      { name: 'Viscera Seer', role: 'payoff' },
    ],
  },
  // 73. Saffi + Renegade Rallier
  {
    key: 'interaction-saffi-renegade-rallier',
    name: 'Saffi + Renegade Rallier',
    description: 'with a sacrifice outlet and revolt, creates a recursion loop.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-recursion', 'revolt', 'sacrifice', 'death-triggers'],
    cards: [
      { name: 'Saffi Eriksdotter', role: 'enabler' },
      { name: 'Renegade Rallier', role: 'piece' },
      { name: 'Viscera Seer', role: 'payoff' },
    ],
  },
  // 74. Luminous Broodmoth + Solemnity
  {
    key: 'interaction-luminous-broodmoth-solemnity',
    name: 'Luminous Broodmoth + Solemnity',
    description: 'creatures without flying counters repeatedly return after dying, enabling loops with sacrifice outlets.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-recursion', 'counters', 'sacrifice', 'death-triggers'],
    cards: [
      { name: 'Luminous Broodmoth', role: 'enabler' },
      { name: 'Solemnity', role: 'piece' },
      { name: 'Viscera Seer', role: 'payoff' },
    ],
  },
  // 75. Murderous Redcap + Solemnity
  {
    key: 'interaction-murderous-redcap-solemnity',
    name: 'Murderous Redcap + Solemnity',
    description: 'persist creature returns without accumulating a -1/-1 counter.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-damage', 'persist', 'counters', 'sacrifice', 'win-con'],
    cards: [
      { name: 'Solemnity', role: 'enabler' },
      { name: 'Murderous Redcap', role: 'payoff' },
      { name: 'Viscera Seer', role: 'piece' },
    ],
  },
  // 76. Kitchen Finks + Solemnity
  {
    key: 'interaction-kitchen-finks-solemnity',
    name: 'Kitchen Finks + Solemnity',
    description: 'repeatable Finks recursion with a sacrifice outlet.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-life', 'persist', 'counters', 'sacrifice'],
    cards: [
      { name: 'Solemnity', role: 'enabler' },
      { name: 'Kitchen Finks', role: 'piece' },
      { name: 'Viscera Seer', role: 'piece' },
    ],
  },
  // 77. Putrid Goblin + First Day of Class
  {
    key: 'interaction-putrid-goblin-first-day-of-class',
    name: 'Putrid Goblin + First Day of Class',
    description: 'First Day’s counter cancels persist’s -1/-1 counter, enabling sacrifice loops.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-death-triggers', 'persist', 'counters', 'pauper-classic', 'goblins'],
    cards: [
      { name: 'Putrid Goblin', role: 'piece' },
      { name: 'First Day of Class', role: 'enabler' },
      { name: 'Viscera Seer', role: 'payoff' },
    ],
  },
  // 78. Gravecrawler + Phyrexian Altar
  {
    key: 'interaction-gravecrawler-phyrexian-altar',
    name: 'Gravecrawler + Phyrexian Altar',
    description: 'with another Zombie, repeatedly cast Gravecrawler; appropriate cost reduction/mana conversion can make the loop profitable.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-death-triggers', 'infinite-cast', 'zombies', 'sacrifice', 'mana-altar'],
    cards: [
      { name: 'Gravecrawler', role: 'piece' },
      { name: 'Phyrexian Altar', role: 'enabler' },
      { name: 'Carrion Feeder', role: 'payoff' },
    ],
  },
  // 79. Gravecrawler + Rooftop Storm
  {
    key: 'interaction-gravecrawler-rooftop-storm',
    name: 'Gravecrawler + Rooftop Storm',
    description: 'with another Zombie and a sacrifice outlet, repeatedly cast Gravecrawler for zero.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-cast', 'infinite-death-triggers', 'zombies', 'cost-reduction'],
    cards: [
      { name: 'Gravecrawler', role: 'piece' },
      { name: 'Rooftop Storm', role: 'enabler' },
      { name: 'Carrion Feeder', role: 'payoff' },
    ],
  },
  // 80. Gravecrawler + Warren Soultrader
  {
    key: 'interaction-gravecrawler-warren-soultrader',
    name: 'Gravecrawler + Warren Soultrader',
    description: 'repeated sacrifice/recast engine, with life as a resource and appropriate Zombie access.',
    folder: 'interactions',
    category: 'combo',
    tags: ['treasures', 'sacrifice', 'zombies', 'modern-classic'],
    cards: [
      { name: 'Gravecrawler', role: 'piece' },
      { name: 'Warren Soultrader', role: 'enabler' },
    ],
  },
  // 81. Sensei’s Divining Top + Future Sight + Etherium Sculptor
  {
    key: 'interaction-top-future-sight-sculptor',
    name: 'Sensei’s Divining Top + Future Sight + Etherium Sculptor',
    description: 'cast Top from library for free, draw with it, repeat.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-draw', 'infinite-storm', 'cost-reduction', 'artifacts', 'storm'],
    cards: [
      { name: "Sensei's Divining Top", role: 'piece' },
      { name: 'Future Sight', role: 'enabler' },
      { name: 'Etherium Sculptor', role: 'enabler' },
    ],
  },
  // 82. Sensei’s Divining Top + Mystic Forge + Foundry Inspector
  {
    key: 'interaction-top-mystic-forge-inspector',
    name: 'Sensei’s Divining Top + Mystic Forge + Foundry Inspector',
    description: 'similar artifact draw/cast engine.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-draw', 'infinite-storm', 'cost-reduction', 'artifacts', 'colorless'],
    cards: [
      { name: "Sensei's Divining Top", role: 'piece' },
      { name: 'Mystic Forge', role: 'enabler' },
      { name: 'Foundry Inspector', role: 'enabler' },
    ],
  },
  // 83. Sensei’s Divining Top + Bolas’s Citadel + Aetherflux Reservoir
  {
    key: 'interaction-top-citadel-reservoir',
    name: 'Sensei’s Divining Top + Bolas’s Citadel + Aetherflux Reservoir',
    description: 'Top repeatedly clears the library’s top card while increasing storm-like life-gain triggers.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-life', 'infinite-damage', 'infinite-draw', 'storm', 'win-con'],
    cards: [
      { name: "Sensei's Divining Top", role: 'piece' },
      { name: "Bolas's Citadel", role: 'enabler' },
      { name: 'Aetherflux Reservoir', role: 'payoff' },
    ],
  },
  // 84. Bolas’s Citadel + Sensei’s Top
  {
    key: 'interaction-bolas-citadel-top',
    name: 'Bolas’s Citadel + Sensei’s Top',
    description: 'even without Reservoir, creates a powerful pay-life/card-draw engine.',
    folder: 'interactions',
    category: 'synergy',
    tags: ['card-draw', 'storm', 'artifacts', 'life-as-resource'],
    cards: [
      { name: "Bolas's Citadel", role: 'enabler' },
      { name: "Sensei's Divining Top", role: 'payoff' },
    ],
  },
  // 85. Mystic Forge + Foundry Inspector + Top
  {
    key: 'interaction-mystic-forge-foundry-inspector-top',
    name: 'Mystic Forge + Foundry Inspector + Top',
    description: 'repeatable zero-cost Top casts/draws.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-draw', 'infinite-storm', 'artifacts', 'colorless'],
    cards: [
      { name: 'Mystic Forge', role: 'enabler' },
      { name: 'Foundry Inspector', role: 'piece' },
      { name: "Sensei's Divining Top", role: 'payoff' },
    ],
  },
  // 86. Aetherflux Reservoir + Bolas’s Citadel
  {
    key: 'interaction-aetherflux-reservoir-bolas-citadel',
    name: 'Aetherflux Reservoir + Bolas’s Citadel',
    description: 'casting many cards from the top converts life into spells and spells back into life.',
    folder: 'interactions',
    category: 'synergy',
    tags: ['storm', 'lifegain', 'storm-engine', 'win-con'],
    cards: [
      { name: "Bolas's Citadel", role: 'enabler' },
      { name: 'Aetherflux Reservoir', role: 'payoff' },
    ],
  },
  // 87. Paradox Engine + Mana Rocks
  {
    key: 'interaction-paradox-engine-mana-rocks',
    name: 'Paradox Engine + Mana Rocks',
    description: 'historically infamous engine: casting spells repeatedly untaps nonland mana sources.',
    folder: 'interactions',
    category: 'combo',
    tags: ['infinite-mana', 'infinite-untaps', 'artifacts', 'storm'],
    cards: [
      { name: 'Paradox Engine', role: 'enabler' },
      { name: 'Grim Monolith', role: 'payoff' },
    ],
  },
  // 88. Krark-Clan Ironworks + Scrap Trawler
  {
    key: 'interaction-kci-scrap-trawler',
    name: 'Krark-Clan Ironworks + Scrap Trawler',
    description: 'recursive artifacts can produce mana/card loops.',
    folder: 'interactions',
    category: 'combo',
    tags: ['recursion', 'mana-engine', 'artifacts', 'modern-classic'],
    cards: [
      { name: 'Krark-Clan Ironworks', role: 'enabler' },
      { name: 'Scrap Trawler', role: 'piece' },
    ],
  },
  // 89. Krark-Clan Ironworks + Myr Retriever + Scrap Trawler
  {
    key: 'interaction-kci-retriever-trawler',
    name: 'Krark-Clan Ironworks + Myr Retriever + Scrap Trawler',
    description: 'classic KCI recursive artifact engine.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-mana', 'infinite-recursion', 'artifacts', 'modern-classic'],
    cards: [
      { name: 'Krark-Clan Ironworks', role: 'enabler' },
      { name: 'Myr Retriever', role: 'piece' },
      { name: 'Scrap Trawler', role: 'payoff' },
    ],
  },
  // 90. Salvaging Station + Flayer Husk / zero-cost artifacts
  {
    key: 'interaction-salvaging-station-flayer-husk',
    name: 'Salvaging Station + Flayer Husk / zero-cost artifacts',
    description: 'repeatable artifact recursion engines with appropriate sacrifice outlets.',
    folder: 'interactions',
    category: 'synergy',
    tags: ['recursion', 'artifacts', 'sacrifice', 'death-triggers'],
    cards: [
      { name: 'Salvaging Station', role: 'enabler' },
      { name: 'Flayer Husk', role: 'piece' },
      { name: 'Lotus Petal', role: 'payoff' },
    ],
  },
  // 91. Time Vault + Voltaic Key
  {
    key: 'interaction-time-vault-voltaic-key',
    name: 'Time Vault + Voltaic Key',
    description: 'repeatedly untap Time Vault to generate extra turns.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-turns', 'vintage-classic', 'artifacts', 'win-con'],
    cards: [
      { name: 'Time Vault', role: 'piece' },
      { name: 'Voltaic Key', role: 'enabler' },
    ],
  },
  // 92. Time Vault + Manifold Key
  {
    key: 'interaction-time-vault-manifold-key',
    name: 'Time Vault + Manifold Key',
    description: 'same fundamental extra-turn engine with Manifold Key.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-turns', 'vintage-classic', 'artifacts', 'win-con'],
    cards: [
      { name: 'Time Vault', role: 'piece' },
      { name: 'Manifold Key', role: 'enabler' },
    ],
  },
  // 93. Time Vault + Tezzeret the Seeker
  {
    key: 'interaction-time-vault-tezzeret-the-seeker',
    name: 'Time Vault + Tezzeret the Seeker',
    description: 'Tezzeret can untap Vault, enabling repeated extra turns under the right setup.',
    folder: 'interactions',
    category: 'infinite',
    tags: ['infinite-turns', 'planeswalker', 'artifacts', 'win-con'],
    cards: [
      { name: 'Time Vault', role: 'piece' },
      { name: 'Tezzeret the Seeker', role: 'enabler' },
    ],
  },
  // 94. Knowledge Pool + Teferi, Mage of Zhalfir
  {
    key: 'interaction-knowledge-pool-teferi',
    name: 'Knowledge Pool + Teferi, Mage of Zhalfir',
    description: 'opponents become unable to successfully cast spells through Knowledge Pool.',
    folder: 'interactions',
    category: 'lock',
    tags: ['hard-lock', 'spell-denial', 'stax'],
    cards: [
      { name: 'Knowledge Pool', role: 'piece' },
      { name: 'Teferi, Mage of Zhalfir', role: 'enabler' },
    ],
  },
  // 95. Knowledge Pool + Drannith Magistrate
  {
    key: 'interaction-knowledge-pool-drannith-magistrate',
    name: 'Knowledge Pool + Drannith Magistrate',
    description: 'opponents’ spells get exiled by Pool but cannot be cast from exile.',
    folder: 'interactions',
    category: 'lock',
    tags: ['hard-lock', 'spell-denial', 'stax', 'commander-classic'],
    cards: [
      { name: 'Knowledge Pool', role: 'piece' },
      { name: 'Drannith Magistrate', role: 'enabler' },
    ],
  },
  // 96. Mycosynth Lattice + Karn, the Great Creator
  {
    key: 'interaction-mycosynth-lattice-karn',
    name: 'Mycosynth Lattice + Karn, the Great Creator',
    description: 'opponents’ lands become artifacts and Karn prevents their activated mana abilities.',
    folder: 'interactions',
    category: 'lock',
    tags: ['hard-lock', 'mana-denial', 'modern-classic', 'stax'],
    cards: [
      { name: 'Mycosynth Lattice', role: 'piece' },
      { name: 'Karn, the Great Creator', role: 'enabler' },
    ],
  },
  // 97. Mycosynth Lattice + Vandalblast
  {
    key: 'interaction-mycosynth-lattice-vandalblast',
    name: 'Mycosynth Lattice + Vandalblast',
    description: 'overloaded Vandalblast destroys essentially all opposing permanents once they’re artifacts.',
    folder: 'interactions',
    category: 'combo',
    tags: ['one-sided-wipe', 'board-wipe', 'land-destruction', 'artifacts'],
    cards: [
      { name: 'Mycosynth Lattice', role: 'enabler' },
      { name: 'Vandalblast', role: 'payoff' },
    ],
  },
  // 98. Enchanted Evening + Cleansing Meditation
  {
    key: 'interaction-enchanted-evening-cleansing-meditation',
    name: 'Enchanted Evening + Cleansing Meditation',
    description: 'with threshold, destroy all enchantments/permanents and return yours.',
    folder: 'interactions',
    category: 'combo',
    tags: ['one-sided-wipe', 'enchantress', 'board-wipe'],
    cards: [
      { name: 'Enchanted Evening', role: 'enabler' },
      { name: 'Cleansing Meditation', role: 'payoff' },
    ],
  },
  // 99. Solemnity + Decree of Silence
  {
    key: 'interaction-solemnity-decree-of-silence',
    name: 'Solemnity + Decree of Silence',
    description: 'Decree counters opposing spells without accumulating depletion counters, creating a casting lock.',
    folder: 'interactions',
    category: 'lock',
    tags: ['hard-lock', 'counter-all-spells', 'counters', 'stax'],
    cards: [
      { name: 'Solemnity', role: 'enabler' },
      { name: 'Decree of Silence', role: 'payoff' },
    ],
  },
  // 100. Possibility Storm + Drannith Magistrate
  {
    key: 'interaction-possibility-storm-drannith-magistrate',
    name: 'Possibility Storm + Drannith Magistrate',
    description: 'opponents’ hand-cast spells are exiled by Possibility Storm, while Magistrate prevents casting the replacement from exile.',
    folder: 'interactions',
    category: 'lock',
    tags: ['hard-lock', 'spell-denial', 'chaos', 'stax'],
    cards: [
      { name: 'Possibility Storm', role: 'piece' },
      { name: 'Drannith Magistrate', role: 'enabler' },
    ],
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Return map of canonical name -> scryfallId (newest cached printing). */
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

console.log(`Seeding ${INTERACTIONS.length} interactions…\n`);

// Fetch admin user to assign ownership if present
const adminUser = await db.user.findFirst({
  where: { email: 'joseph.andrew.hughes@gmail.com' },
});

let createdCount = 0;
let updatedCount = 0;

for (const interaction of INTERACTIONS) {
  process.stdout.write(`  ${interaction.name} — `);

  const cardNames = interaction.cards.map(c => c.name);
  const cardMap = await resolveCards(cardNames);

  const missing = cardNames.filter(n => !cardMap.has(n));
  if (missing.length) {
    process.stdout.write(`⚠ missing: ${missing.join(', ')} `);
  }

  const resolved = interaction.cards
    .filter(c => cardMap.has(c.name))
    .map((c, idx) => ({
      name: c.name,
      scryfallId: cardMap.get(c.name),
      role: c.role,
      position: idx,
    }));

  // Find or create CardList keyed by generatorKey
  let list = await db.cardList.findFirst({ where: { generatorKey: interaction.key } });
  if (!list) {
    list = await db.cardList.create({
      data: {
        name: interaction.name,
        description: interaction.description,
        folder: interaction.folder,
        category: interaction.category,
        tags: interaction.tags ?? [],
        source: 'manual',
        generatorKey: interaction.key,
        listType: 'interaction',
        visibility: 'PUBLIC',
        ownerId: adminUser ? adminUser.id : null,
      },
    });
    createdCount++;
  } else {
    list = await db.cardList.update({
      where: { id: list.id },
      data: {
        name: interaction.name,
        description: interaction.description,
        folder: interaction.folder,
        category: interaction.category,
        tags: interaction.tags ?? [],
        listType: 'interaction',
        visibility: 'PUBLIC',
        ownerId: adminUser ? adminUser.id : list.ownerId,
        updatedAt: new Date(),
      },
    });
    updatedCount++;
  }

  // Replace card list items
  await db.cardListItem.deleteMany({ where: { listId: list.id } });
  if (resolved.length > 0) {
    await db.cardListItem.createMany({
      data: resolved.map(c => ({
        listId: list.id,
        scryfallId: c.scryfallId,
        name: c.name,
        role: c.role,
        position: c.position,
      })),
    });
  }

  console.log(`✓ (${resolved.length} cards)`);
}

console.log(`\n🎉 Seeded ${INTERACTIONS.length} interactions (${createdCount} created, ${updatedCount} updated).`);

await db.$disconnect();
