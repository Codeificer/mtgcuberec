import type { ReplacementCard } from './lib';
import { cubeColorFit, rarityRank, sharedKeywords, sharedSubtypes, usdPrice } from './lib';

export type AutomaticReplacementProposal = {
  source: ReplacementCard;
  replacement: ReplacementCard;
  sourceCubeCardId: string;
  priority: number;
  reason: string;
};

function oracleSignals(card: ReplacementCard): number {
  const text = (card.oracleText ?? '').toLowerCase();
  const signals = [
    'flying',
    'trample',
    'haste',
    'vigilance',
    'lifelink',
    'deathtouch',
    'first strike',
    'double strike',
    'flash',
    'menace',
    'ward',
    'draw a card',
    'sacrifice',
    'exile',
    'destroy',
    'discard',
    'add {',
    'counter',
    'token',
    'graveyard',
    'proliferate',
    'scry',
    'surveil',
  ];
  return signals.filter((signal) => text.includes(signal)).length;
}

function synergyFit(card: ReplacementCard, deck: ReplacementCard[]): number {
  if (!deck.length) return 0;

  let score = cubeColorFit(card, deck) * 8;
  for (const deckCard of deck) {
    score += sharedKeywords(card, deckCard) * 0.4;
    score += sharedSubtypes(card, deckCard) * 0.6;
  }
  return score / Math.sqrt(deck.length);
}

/**
 * Scores the value of making one complete source -> replacement change.
 *
 * Replacement strategies normally rank candidates for one preselected card.
 * Deck-level replacement needs a second, cross-card score so it can decide
 * which cards are most worth changing. A non-positive score means the change
 * is not meaningful enough to recommend automatically.
 */
export function automaticReplacementPriority(
  strategy: string,
  source: ReplacementCard,
  replacement: ReplacementCard,
  deck: ReplacementCard[]
): { priority: number; reason: string } {
  const keywordOverlap = sharedKeywords(source, replacement);
  const subtypeOverlap = sharedSubtypes(source, replacement);
  const cmcImprovement = source.cmc - replacement.cmc;

  if (strategy.startsWith('budget-')) {
    const sourcePrice = usdPrice(source);
    const replacementPrice = usdPrice(replacement);
    if (!Number.isFinite(sourcePrice) || !Number.isFinite(replacementPrice)) {
      return { priority: 0, reason: '' };
    }

    const savings = sourcePrice - replacementPrice;
    if (savings <= 0) return { priority: 0, reason: '' };

    const sameCard = source.name.toLowerCase() === replacement.name.toLowerCase();
    if (!sameCard && keywordOverlap === 0 && subtypeOverlap === 0) {
      return { priority: 0, reason: '' };
    }
    const roleFit =
      keywordOverlap * 2 + subtypeOverlap * 2 + (source.cmc === replacement.cmc ? 2 : 0);
    return {
      priority: savings * 100 + roleFit + (sameCard ? 1_000 : 0),
      reason: sameCard
        ? `Uses a cheaper printing and saves about $${savings.toFixed(2)}.`
        : `Saves about $${savings.toFixed(2)} while keeping a similar role.`,
    };
  }

  if (strategy === 'synergy-v1') {
    const sourceFit = synergyFit(
      source,
      deck.filter((card) => card.scryfallId !== source.scryfallId)
    );
    const replacementFit = synergyFit(
      replacement,
      deck.filter((card) => card.scryfallId !== source.scryfallId)
    );
    const gain = replacementFit - sourceFit;
    if (gain <= 0) return { priority: 0, reason: '' };
    return {
      priority: gain * 20 + keywordOverlap + subtypeOverlap,
      reason: 'Strengthens the deck’s existing themes, creature types, or rules-text synergies.',
    };
  }

  if (strategy === 'recolor-v1') {
    const sourceColors = source.colorIdentity.join('') || 'colorless';
    const replacementColors = replacement.colorIdentity.join('') || 'colorless';
    const roleFit = keywordOverlap * 5 + subtypeOverlap * 4;
    return {
      priority: 20 + roleFit + (source.cmc === replacement.cmc ? 10 : 2),
      reason: `Moves this ${source.cmc}-mana role from ${sourceColors} to ${replacementColors}.`,
    };
  }

  const rarityGain = rarityRank(replacement.rarity) - rarityRank(source.rarity);
  const abilityGain = oracleSignals(replacement) - oracleSignals(source);
  const roleFit = keywordOverlap * 4 + subtypeOverlap * 3;
  if (roleFit <= 0 || replacement.cmc > source.cmc) {
    return { priority: 0, reason: '' };
  }
  const priority = rarityGain * 20 + Math.max(0, cmcImprovement) * 8 + abilityGain * 4 + roleFit;

  if (priority <= 0) return { priority: 0, reason: '' };

  const improvements: string[] = [];
  if (rarityGain > 0) improvements.push('a stronger quality tier');
  if (cmcImprovement > 0) improvements.push(`${cmcImprovement} less mana`);
  if (abilityGain > 0) improvements.push('more useful abilities');
  if (keywordOverlap > 0 || subtypeOverlap > 0) improvements.push('the same functional role');

  return {
    priority,
    reason: `Offers ${improvements.length ? improvements.join(', ') : 'a stronger option'} for this slot.`,
  };
}

/** Greedily picks the highest-value non-conflicting deck changes. */
export function selectAutomaticReplacements(
  proposals: AutomaticReplacementProposal[],
  changeCount: number
): AutomaticReplacementProposal[] {
  const usedSources = new Set<string>();
  const usedReplacements = new Set<string>();
  const selected: AutomaticReplacementProposal[] = [];

  for (const proposal of [...proposals].sort((a, b) => b.priority - a.priority)) {
    if (proposal.priority <= 0) continue;
    if (usedSources.has(proposal.sourceCubeCardId)) continue;
    const replacementKey = proposal.replacement.name.trim().toLowerCase();
    if (usedReplacements.has(replacementKey)) continue;

    selected.push(proposal);
    usedSources.add(proposal.sourceCubeCardId);
    usedReplacements.add(replacementKey);
    if (selected.length >= changeCount) break;
  }

  return selected;
}
