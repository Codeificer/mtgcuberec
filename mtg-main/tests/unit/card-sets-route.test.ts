/** @jest-environment node */

import { NextRequest } from 'next/server';

jest.mock('@/lib/db', () => ({ db: { marker: 'db' } }));
jest.mock('@/lib/api/catalog-sets', () => ({ listCatalogSets: jest.fn() }));

import { GET } from '@/app/api/cards/sets/route';
import { listCatalogSets } from '@/lib/api/catalog-sets';
import { db } from '@/lib/db';

const mockListCatalogSets = listCatalogSets as jest.MockedFunction<typeof listCatalogSets>;

describe('public card set discovery', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListCatalogSets.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 24,
      totalPages: 1,
    });
  });

  it('normalizes bounded discovery filters', async () => {
    const response = await GET(
      new NextRequest(
        'http://localhost:3001/api/cards/sets?q=masters&sort=name&release=upcoming&page=2&pageSize=200'
      )
    );

    expect(response.status).toBe(200);
    expect(mockListCatalogSets).toHaveBeenCalledWith(db, {
      page: 2,
      pageSize: 48,
      query: 'masters',
      sort: 'name',
      release: 'upcoming',
    });
  });
});
