/** @jest-environment node */

import { NextRequest } from 'next/server';

jest.mock('@/lib/api/scryfall', () => ({
  buildSearchQuery: jest.fn(() => 'Sol Ring r:rare'),
  scryfall: { searchCards: jest.fn() },
}));

import { GET } from '@/app/api/cards/search/route';
import { buildSearchQuery, scryfall } from '@/lib/api/scryfall';

const mockBuildSearchQuery = buildSearchQuery as jest.MockedFunction<typeof buildSearchQuery>;
const mockSearchCards = scryfall.searchCards as jest.MockedFunction<typeof scryfall.searchCards>;

describe('public card search exact-printing facets', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchCards.mockResolvedValue({
      cards: [
        {
          scryfallId: 'printing-one',
          name: 'Sol Ring',
          manaCost: '{1}',
          cmc: 1,
          colors: [],
          colorIdentity: [],
          type: 'Artifact',
          rarity: 'rare',
          set: 'cmm',
          setName: 'Commander Masters',
          collectorNumber: '396',
          prices: { usd_foil: '12.00' },
        },
      ],
      totalCards: 1,
      hasMore: false,
    });
  });

  it('preserves seller facets and returns the exact collector number', async () => {
    const request = new NextRequest(
      'http://localhost:3001/api/cards/search?q=Sol%20Ring&set=Commander%20Masters&collectorNumber=%23396&finish=foil&rarities=rare&includePrintings=true'
    );

    const response = await GET(request);
    const body = await response.json();

    expect(mockBuildSearchQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        query: 'Sol Ring',
        rarities: ['rare'],
      })
    );
    expect(mockSearchCards).toHaveBeenCalledWith(
      'Sol Ring r:rare',
      1,
      20,
      expect.objectContaining({
        oracleText: undefined,
        set: 'Commander Masters',
        collectorNumber: '396',
        finish: 'foil',
        includePrintings: true,
        scryfallId: undefined,
      })
    );
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      scryfallId: 'printing-one',
      set: 'cmm',
      collectorNumber: '396',
    });
  });

  it('passes advanced discovery facets through the public boundary', async () => {
    const response = await GET(
      new NextRequest(
        'http://localhost:3001/api/cards/search?colors=U,R&exactColors=true&supertypes=Legendary&types=Creature&subtypes=Wizard&keywords=Flying,Ward&formats=commander&powerMin=2&toughnessMax=5&priceMax=10&includeTokens=true'
      )
    );

    expect(response.status).toBe(200);
    expect(mockBuildSearchQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        colors: ['U', 'R'],
        exactColors: true,
        supertypes: ['Legendary'],
        types: ['Creature'],
        subtypes: ['Wizard'],
        powerMin: 2,
        toughnessMax: 5,
        includeTokens: true,
      })
    );
    expect(mockSearchCards).toHaveBeenCalledWith(
      'Sol Ring r:rare',
      1,
      20,
      expect.objectContaining({
        keywords: ['Flying', 'Ward'],
        formats: ['commander'],
        priceMax: 10,
      })
    );
  });

  it('passes a valid exact Scryfall printing ID to the catalog search', async () => {
    const scryfallId = '12345678-1234-4234-8234-123456789abc';
    const response = await GET(
      new NextRequest(
        `http://localhost:3001/api/cards/search?scryfallId=${scryfallId}&includePrintings=true`
      )
    );

    expect(response.status).toBe(200);
    expect(mockSearchCards).toHaveBeenCalledWith(
      'Sol Ring r:rare',
      1,
      20,
      expect.objectContaining({ scryfallId, includePrintings: true })
    );
  });

  it('rejects malformed exact printing IDs before searching', async () => {
    const response = await GET(
      new NextRequest('http://localhost:3001/api/cards/search?scryfallId=not-a-uuid')
    );

    expect(response.status).toBe(400);
    expect(mockSearchCards).not.toHaveBeenCalled();
  });
});
