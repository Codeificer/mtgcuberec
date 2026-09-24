/**
 * update-v2 — Set-Release Impact strategy.
 *
 * Produces structured SetImpactRecommendation objects with typed reason codes,
 * per-component evidence, caveats, confidence, and a responsible cut selection.
 *
 * Component weights (spec §10.2):
 *   Archetype synergy           25
 *   Role / interaction fit      20
 *   Color and fixing fit        15
 *   Curve fit                   10
 *   Power intent alignment      10
 *   Draft / performance evidence 10
 *   Budget fit                  10
 */

import type {
  SetImpactCard,
  SetImpactContext,
  SetImpactReport,
  SetImpactRecommendation,
  SetImpactReasonCode,
  SetImpactEvidenceItem,
} from './impact-lib';
import { isToken, isBasicLand, isNonPlayable, usdPrice } from './lib';
import type { SetUpdateCard } from './lib';

// ---------------------------------------------------------------------------
// Archetype signal keywords (subset of common cube archetypes / mechanics)
// ---------------------------------------------------------------------------

const ARCHETYPE_SIGNALS: Record<string, string[]> = {
  spells:        ['instant', 'sorcery', 'prowess', 'magecraft', 'cantrip', 'draw a card'],
  aggro:         ['haste', 'first strike', 'double strike', 'menace', 'trample', 'pump', 'attack'],
  sacrifice:     ['sacrifice', 'dies', 'when a creature dies', 'death trigger'],
  graveyard:     ['graveyard', 'flashback', 'unearth', 'delve', 'escape', 'reanimation', 'return from'],
  tokens:        ['create', 'token', 'populate', 'convoke', 'amass'],
  counters:      ['+1/+1 counter', 'proliferate', 'evolve', 'bolster', 'modular'],
  ramp:          ['add mana', 'search your library for a land', 'puts onto the battlefield', 'ramp'],
  control:       ['counter target', 'destroy target', 'exile target', 'tap target', 'return target'],
  artifacts:     ['artifact', 'metalcraft', 'affinity', 'improvise'],
  enchantments:  ['enchantment', 'constellation', 'aura', 'enchant'],
};

// Role categories with signal words
const ROLE_SIGNALS: Record<string, string[]> = {
  removal:       ['destroy', 'exile', 'deals damage to', 'damage to target'],
  interaction:   ['counter target spell', 'return target', 'tap target', 'regenerate'],
  draw:          ['draw a card', 'draw cards', 'look at the top'],
  ramp:          ['add mana', 'search for a land', 'land onto the battlefield'],
  threat:        ['flying', 'lifelink', 'haste', 'vigilance', 'trample'],
  fixing:        ['any color', 'color of your choice', 'two colors', 'search your library for a basic land'],
};

// ---------------------------------------------------------------------------
// Scoring helpers
// ---------------------------------------------------------------------------

function matchSignals(text: string, signals: string[]): number {
  const lower = text.toLowerCase();
  return signals.filter(s => lower.includes(s)).length;
}

function archetypeSynergyScore(
  card: SetImpactCard,
  cubeArchetypes: string[],
): { score: number; matchedArchetypes: string[] } {
  const text = ((card.oracleText ?? '') + ' ' + card.type + ' ' + (card.name ?? '')).toLowerCase();
  const matched: string[] = [];
  for (const arch of cubeArchetypes) {
    const signals = ARCHETYPE_SIGNALS[arch];
    if (signals && matchSignals(text, signals) > 0) matched.push(arch);
  }
  // Bonus per archetype matched, normalised to 0-25
  const score = Math.min(25, matched.length * 8 + (matched.length > 0 ? 5 : 0));
  return { score, matchedArchetypes: matched };
}

function roleFitScore(
  card: SetImpactCard,
  cubeRoleGaps: string[],
): { score: number; matchedRoles: string[] } {
  const text = ((card.oracleText ?? '') + ' ' + card.type).toLowerCase();
  const matched: string[] = [];
  for (const role of cubeRoleGaps) {
    const signals = ROLE_SIGNALS[role];
    if (signals && matchSignals(text, signals) > 0) matched.push(role);
  }
  const score = Math.min(20, matched.length * 7 + (matched.length > 0 ? 4 : 0));
  return { score, matchedRoles: matched };
}

function colorFitScore(
  card: SetImpactCard,
  cubeColorSet: Set<string>,
): { score: number; fits: boolean } {
  if (card.colorIdentity.length === 0) return { score: 15, fits: true }; // colorless always fits
  const fits = card.colorIdentity.every(c => cubeColorSet.has(c));
  return { score: fits ? 15 : 0, fits };
}

function curveFitScore(
  card: SetImpactCard,
  curveMap: Map<number, number>,
  totalCards: number,
): number {
  const cmc = Math.round(card.cmc);
  const density = (curveMap.get(cmc) ?? 0) / Math.max(totalCards, 1);
  // Under-represented slots score higher (the cube wants more at this cost)
  if (density < 0.08) return 10;
  if (density < 0.15) return 7;
  return 3;
}

function powerIntentScore(
  card: SetImpactCard,
  powerLevel: string,
): number {
  const rarity = card.rarity?.toLowerCase() ?? '';
  const isHighPower = ['mythic', 'rare'].includes(rarity);
  if (powerLevel === 'POWERED' || powerLevel === 'UNPOWERED') return isHighPower ? 10 : 4;
  if (powerLevel === 'BUDGET') return isHighPower ? 3 : 8;
  return 5; // CASUAL — neutral
}

function budgetFitScore(
  card: SetImpactCard,
  maxCardPrice: number | null,
): { score: number; caveats: string[] } {
  const price = usdPrice(card as SetUpdateCard);
  const caveats: string[] = [];
  if (maxCardPrice === null) {
    if (price === 0) caveats.push('Price not available; budget fit unconfirmed.');
    return { score: 10, caveats };
  }
  if (price === 0) {
    caveats.push('Price not available; assuming within budget.');
    return { score: 7, caveats };
  }
  if (price > maxCardPrice) {
    return { score: 0, caveats: [`Current price $${price.toFixed(2)} exceeds budget limit $${maxCardPrice.toFixed(2)}.`] };
  }
  return { score: 10, caveats };
}

// ---------------------------------------------------------------------------
// Confidence helpers
// ---------------------------------------------------------------------------

function computeConfidence(params: {
  hasOracleText: boolean;
  hasPrice: boolean;
  archetypeMatchCount: number;
  cubeSize: number;
  cutIsOnlyByCurve: boolean;
}): number {
  let conf = 1.0;
  if (!params.hasOracleText) conf -= 0.2;
  if (!params.hasPrice) conf -= 0.1;
  if (params.archetypeMatchCount === 0) conf -= 0.15;
  if (params.cubeSize < 180) conf -= 0.15;
  if (params.cutIsOnlyByCurve) conf -= 0.15;
  return Math.max(0, Math.min(1, conf));
}

// ---------------------------------------------------------------------------
// Cut selection
// ---------------------------------------------------------------------------

function selectCut(
  addCard: SetImpactCard,
  cubeScoredMap: Map<string, { score: number; card: SetImpactCard }>,
  isKeyCardSet: Set<string>,
): { cut: SetImpactCard | null; onlyByCurve: boolean; caveats: string[] } {
  const caveats: string[] = [];

  // Build candidates: same type family + color overlap or colorless + CMC within 2
  const type = addCard.type.toLowerCase();
  const isCreature = type.includes('creature');
  const isInstSorc = type.includes('instant') || type.includes('sorcery');

  const candidates = Array.from(cubeScoredMap.values()).filter(({ card }) => {
    const ct = card.type.toLowerCase();
    const typeFit = isCreature ? ct.includes('creature')
      : isInstSorc ? (ct.includes('instant') || ct.includes('sorcery'))
      : true; // for non-creature non-spell, relax type constraint
    const cmcFit = Math.abs(card.cmc - addCard.cmc) <= 2;
    const colorFit = addCard.colorIdentity.length === 0
      || card.colorIdentity.length === 0
      || addCard.colorIdentity.some(c => card.colorIdentity.includes(c));
    return typeFit && cmcFit && colorFit;
  });

  if (candidates.length === 0) return { cut: null, onlyByCurve: false, caveats };

  // Sort by ascending fit score (weakest first)
  candidates.sort((a, b) => a.score - b.score);

  // Skip key cards unless no alternative
  const nonKey = candidates.filter(({ card }) => !isKeyCardSet.has(card.oracleId ?? card.scryfallId));
  const chosen = nonKey.length > 0 ? nonKey[0] : candidates[0];

  if (!chosen) return { cut: null, onlyByCurve: false, caveats };

  if (nonKey.length === 0) {
    caveats.push('Only key card available as cut — review carefully before proceeding.');
  }

  // Detect curve-only match (no archetype/role overlap)
  const onlyByCurve = Math.abs(chosen.card.cmc - addCard.cmc) <= 1 &&
    chosen.card.colorIdentity.every(c => !addCard.colorIdentity.includes(c));

  if (onlyByCurve) {
    caveats.push('Suggested cut is based primarily on curve similarity; verify role match.');
  }

  return { cut: chosen.card, onlyByCurve, caveats };
}

// ---------------------------------------------------------------------------
// Detect archetypes and roles represented in the cube
// ---------------------------------------------------------------------------

function detectCubeArchetypes(cards: SetImpactCard[]): string[] {
  const freq: Record<string, number> = {};
  for (const c of cards) {
    const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
    for (const [arch, signals] of Object.entries(ARCHETYPE_SIGNALS)) {
      if (signals.some(s => text.includes(s))) {
        freq[arch] = (freq[arch] ?? 0) + 1;
      }
    }
  }
  // Include archetype if at least 10% of non-land cube has signals
  const threshold = Math.max(5, cards.length * 0.10);
  return Object.entries(freq).filter(([, v]) => v >= threshold).map(([k]) => k);
}

function detectCubeRoleGaps(cards: SetImpactCard[]): string[] {
  const freq: Record<string, number> = {};
  const total = Math.max(cards.length, 1);
  for (const c of cards) {
    const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
    for (const [role, signals] of Object.entries(ROLE_SIGNALS)) {
      if (signals.some(s => text.includes(s))) {
        freq[role] = (freq[role] ?? 0) + 1;
      }
    }
  }
  // "Gap" = role present in cube but fewer than 12% of cards
  return Object.entries(freq)
    .filter(([, v]) => v / total < 0.12 && v > 0)
    .map(([k]) => k);
}

// ---------------------------------------------------------------------------
// Main strategy export
// ---------------------------------------------------------------------------

export function setImpactV2(ctx: SetImpactContext): SetImpactReport {
  const {
    cubeCards,
    newSetCards,
    cubeConstraints,
    existingOracleIds,
    maxResults = 10,
  } = ctx;

  const powerLevel = cubeConstraints?.powerLevel ?? 'UNPOWERED';
  const maxCardPrice = cubeConstraints?.budgetLimit != null
    ? Number(cubeConstraints.budgetLimit) : null;

  // Build cube colour set
  const cubeColorSet = new Set<string>();
  for (const c of cubeCards) for (const col of c.colorIdentity) cubeColorSet.add(col);

  // Build CMC curve map from cube
  const curveMap = new Map<number, number>();
  for (const c of cubeCards) {
    const cmc = Math.round(c.cmc);
    curveMap.set(cmc, (curveMap.get(cmc) ?? 0) + 1);
  }

  const nonLandCube = cubeCards.filter(c => !c.type.toLowerCase().includes('land'));
  const archetypes = detectCubeArchetypes(nonLandCube);
  const roleGaps = detectCubeRoleGaps(nonLandCube);
  const isKeyCardSet = new Set(
    cubeCards.filter(c => (c as any).isKeyCard).map(c => c.oracleId ?? c.scryfallId)
  );

  // Score each cube card (for cut selection)
  const cubeScoredMap = new Map<string, { score: number; card: SetImpactCard }>();
  for (const card of nonLandCube) {
    const archScore = archetypeSynergyScore(card, archetypes).score;
    const roleScore = roleFitScore(card, roleGaps).score;
    cubeScoredMap.set(card.oracleId ?? card.scryfallId, {
      score: archScore + roleScore,
      card,
    });
  }

  // Exclusion counters
  let exAlreadyInCube = 0, exToken = 0, exBasicLand = 0, exNonPlayable = 0, exBudget = 0;

  // Evaluate candidates
  const recommendations: SetImpactRecommendation[] = [];

  for (const card of newSetCards) {
    // Pre-filter exclusions
    if (existingOracleIds.has(card.oracleId ?? '')) { exAlreadyInCube++; continue; }
    if (isToken(card as SetUpdateCard)) { exToken++; continue; }
    if (isBasicLand(card as SetUpdateCard)) { exBasicLand++; continue; }
    if (isNonPlayable(card as SetUpdateCard)) { exNonPlayable++; continue; }

    // Budget hard-filter
    const price = usdPrice(card as SetUpdateCard);
    if (maxCardPrice !== null && price > 0 && price > maxCardPrice) {
      exBudget++;
      continue;
    }

    // Score components
    const arch = archetypeSynergyScore(card, archetypes);
    const role = roleFitScore(card, roleGaps);
    const color = colorFitScore(card, cubeColorSet);
    const curve = curveFitScore(card, curveMap, nonLandCube.length);
    const power = powerIntentScore(card, powerLevel);
    const budget = budgetFitScore(card, maxCardPrice);

    // Skip cards that don't match color unless colorless
    if (!color.fits) continue;

    const fitScore = arch.score + role.score + color.score + curve + power + budget.score;

    // Cut selection
    const cutResult = selectCut(card, cubeScoredMap, isKeyCardSet);

    const confidence = computeConfidence({
      hasOracleText: !!card.oracleText,
      hasPrice: price > 0,
      archetypeMatchCount: arch.matchedArchetypes.length,
      cubeSize: cubeCards.length,
      cutIsOnlyByCurve: cutResult.onlyByCurve,
    });

    // Build reason codes
    const reasonCodes: SetImpactReasonCode[] = [];
    if (arch.matchedArchetypes.length > 0) reasonCodes.push('ARCHETYPE_MATCH');
    if (role.matchedRoles.length > 0) {
      if (role.matchedRoles.includes('removal')) reasonCodes.push('REMOVAL_UPGRADE');
      else if (role.matchedRoles.includes('interaction')) reasonCodes.push('INTERACTION_UPGRADE');
      else if (role.matchedRoles.includes('fixing')) reasonCodes.push('FIXING_UPGRADE');
      else reasonCodes.push('ROLE_MATCH');
    }
    if (curve > 5) reasonCodes.push('CURVE_FIT');
    if (color.fits) reasonCodes.push('COLOR_FIT');
    if (budget.score > 0) reasonCodes.push('BUDGET_FIT');
    if (reasonCodes.length === 0) reasonCodes.push('LOW_EVIDENCE');

    // Build evidence chips
    const evidence: SetImpactEvidenceItem[] = [
      { code: 'arch_synergy', label: 'Archetype synergy', value: arch.score, contribution: arch.score },
      { code: 'role_fit', label: 'Role/interaction fit', value: role.score, contribution: role.score },
      { code: 'color_fix', label: 'Color & fixing fit', value: color.score, contribution: color.score },
      { code: 'curve', label: 'Curve fit', value: curve, contribution: curve },
      { code: 'power_intent', label: 'Power intent', value: power, contribution: power },
      { code: 'budget', label: 'Budget fit', value: budget.score, contribution: budget.score },
    ];

    const caveats = [
      ...budget.caveats,
      ...cutResult.caveats,
      ...(reasonCodes.includes('LOW_EVIDENCE')
        ? ['Limited synergy evidence found; review manually.'] : []),
    ];

    const archLabel = arch.matchedArchetypes.length
      ? `Supports ${arch.matchedArchetypes.join(', ')} themes.`
      : 'No strong archetype match detected.';
    const roleLabel = role.matchedRoles.length
      ? `Fills ${role.matchedRoles.join(', ')} role(s).`
      : '';
    const explanation = [archLabel, roleLabel].filter(Boolean).join(' ')
      + ` Fit score: ${Math.round(fitScore)}/100.`;

    recommendations.push({
      addScryfallId: card.scryfallId,
      addOracleId: card.oracleId ?? card.scryfallId,
      suggestedCutScryfallId: cutResult.cut?.scryfallId,
      suggestedCutOracleId: cutResult.cut ? (cutResult.cut.oracleId ?? cutResult.cut.scryfallId) : undefined,
      fitScore: Math.min(100, Math.round(fitScore)),
      confidence: Math.round(confidence * 100) / 100,
      reasonCodes,
      evidence,
      caveats,
      explanation,
    });
  }

  // Sort by fitScore descending, stable
  recommendations.sort((a, b) => b.fitScore - a.fitScore || b.confidence - a.confidence);

  // Apply maxResults limit
  const trimmed = recommendations.slice(0, maxResults);

  const exclusionCounts: Record<string, number> = {
    already_in_cube: exAlreadyInCube,
    token: exToken,
    basic_land: exBasicLand,
    non_playable: exNonPlayable,
    budget_exceeded: exBudget,
  };
  const totalExcluded = exAlreadyInCube + exToken + exBasicLand + exNonPlayable + exBudget;

  return {
    evaluatedCount: newSetCards.length,
    eligibleCount: newSetCards.length - totalExcluded,
    qualifyingCount: trimmed.length,
    exclusionCounts,
    recommendations: trimmed,
    detectedArchetypes: archetypes,
    summary: `Evaluated ${newSetCards.length} cards; ${trimmed.length} recommendation(s) above threshold.`,
  };
}
