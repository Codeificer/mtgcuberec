import {
  tcgPlayerCardUrl,
  tcgPlayerMassEntryPayload,
  tcgPlayerMassEntryUrl,
} from '@/lib/tcgplayer';

describe('TCGPlayer links', () => {
  it('keeps card searches and attribution parameters stable', () => {
    const url = new URL(tcgPlayerCardUrl('Black Lotus'));
    expect(url.origin + url.pathname).toBe(
      'https://www.tcgplayer.com/search/magic/product'
    );
    expect(url.searchParams.get('q')).toBe('Black Lotus');
    expect(url.searchParams.get('utm_medium')).toBe('affiliate');
    expect(url.searchParams.get('utm_source')).toBe('mtgcuberec');
  });

  it('keeps mass-entry quantities and card names intact', () => {
    const cards = [
      { name: 'Lightning Bolt', quantity: 4 },
      { name: 'Mountain' },
    ];
    expect(tcgPlayerMassEntryPayload(cards)).toBe('4 Lightning Bolt||1 Mountain');
    expect(new URL(tcgPlayerMassEntryUrl(cards)).searchParams.get('c')).toBe(
      '4 Lightning Bolt||1 Mountain'
    );
  });
});
