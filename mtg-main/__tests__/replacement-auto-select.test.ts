import {
  automaticReplacementPriority,
  selectAutomaticReplacements,
  type AutomaticReplacementProposal,
} from '@/lib/strategies/replacement-strategies/auto-select';
import type { ReplacementCard } from '@/lib/strategies/replacement-strategies';

function card(name: string, overrides: Partial<ReplacementCard> = {}): ReplacementCard {
  return {
    scryfallId: name.toLowerCase().replaceAll(' ', '-'),
    name,
    manaCost: '{2}{R}',
    cmc: 3,
    colors: ['R'],
    colorIdentity: ['R'],
    type: 'Creature — Goblin',
    oracleText: null,
    rarity: 'common',
    set: 'TST',
    imageUrl: null,
    previewImageUrl: null,
    prices: { usd: '1.00' },
    ...overrides,
  };
}

describe('deck-level replacement selection', () => {
  it('prioritizes the largest meaningful budget savings', () => {
    const expensive = card('Expensive Goblin', { prices: { usd: '12.00' } });
    const cheap = card('Cheap Goblin', { prices: { usd: '1.00' } });
    const modest = card('Modest Goblin', { prices: { usd: '3.00' } });

    const largeSaving = automaticReplacementPriority('budget-v3', expensive, cheap, [expensive]);
    const smallSaving = automaticReplacementPriority('budget-v3', modest, cheap, [modest]);

    expect(largeSaving.priority).toBeGreaterThan(smallSaving.priority);
    expect(largeSaving.reason).toContain('$11.00');
  });

  it('does not automatically recommend a non-improving upgrade', () => {
    const source = card('Source', { rarity: 'rare', cmc: 2 });
    const downgrade = card('Downgrade', { rarity: 'common', cmc: 4 });

    expect(automaticReplacementPriority('upgrade-v1', source, downgrade, [source]).priority).toBe(
      0
    );
  });

  it('honors the requested change count and avoids duplicate additions', () => {
    const replacement = card('Shared Best Card', { rarity: 'mythic' });
    const otherPrinting = card('Shared Best Card', {
      scryfallId: 'shared-best-card-other-printing',
      rarity: 'mythic',
    });
    const alternate = card('Alternate Card', { rarity: 'rare' });
    const sourceA = card('Source A');
    const sourceB = card('Source B');
    const proposals: AutomaticReplacementProposal[] = [
      {
        source: sourceA,
        replacement,
        sourceCubeCardId: 'source-a',
        priority: 100,
        reason: 'Best',
      },
      {
        source: sourceB,
        replacement: otherPrinting,
        sourceCubeCardId: 'source-b',
        priority: 90,
        reason: 'Duplicate',
      },
      {
        source: sourceB,
        replacement: alternate,
        sourceCubeCardId: 'source-b',
        priority: 80,
        reason: 'Next best',
      },
    ];

    const selected = selectAutomaticReplacements(proposals, 2);

    expect(selected).toHaveLength(2);
    expect(selected.map((change) => change.replacement.name)).toEqual([
      'Shared Best Card',
      'Alternate Card',
    ]);
  });
});
