import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import SetsListPage, { getPageNumbers } from '@/app/cards/sets/page';
import { trpc } from '@/lib/trpc/client';

jest.mock('@/lib/trpc/client', () => ({
  trpc: {
    cards: {
      getSets: {
        useQuery: jest.fn(),
      },
    },
  },
}));

const useGetSetsQuery = trpc.cards.getSets.useQuery as jest.Mock;

function setResult(code: string, name: string, page: number) {
  return {
    data: {
      items: [
        {
          code,
          name,
          cardCount: 281,
          releasedAt: '2025-02-14T00:00:00.000Z',
          setType: 'expansion',
          digital: false,
          symbolUrl: `https://svgs.scryfall.io/sets/${code}.svg`,
          topCard: {
            scryfallId: `${code}-card-id`,
            name: `${name} Headliner`,
            imageUrl: `https://cards.example/${code}.jpg`,
            previewImageUrl: null,
            cubeCount: 42,
          },
        },
      ],
      total: 19,
      page,
      pageSize: 18,
      totalPages: 2,
    },
    isLoading: false,
    isFetching: false,
  };
}

describe('SetsListPage', () => {
  beforeEach(() => {
    useGetSetsQuery.mockImplementation(({ page }: { page: number }) =>
      page === 1 ? setResult('one', 'First Set', 1) : setResult('two', 'Second Set', 2)
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('renders set symbols, featured cards, and requests the next server page', async () => {
    const user = userEvent.setup();
    const { container } = render(<SetsListPage />);

    expect(screen.getByRole('heading', { name: 'First Set' })).toBeInTheDocument();
    expect(screen.getByText('First Set Headliner')).toBeInTheDocument();
    expect(
      container.querySelector('img[src="https://svgs.scryfall.io/sets/one.svg"]')
    ).not.toBeNull();
    expect(screen.getByRole('navigation', { name: 'Sets pagination' })).toHaveTextContent(
      'Page 1 of 2'
    );

    await user.click(screen.getByRole('button', { name: 'Next page' }));

    expect(screen.getByRole('heading', { name: 'Second Set' })).toBeInTheDocument();
    expect(useGetSetsQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, pageSize: 18 })
    );
  });

  it('keeps the page-number window compact near either end', () => {
    expect(getPageNumbers(1, 12)).toEqual([1, 2, 3, 4, 5]);
    expect(getPageNumbers(7, 12)).toEqual([5, 6, 7, 8, 9]);
    expect(getPageNumbers(12, 12)).toEqual([8, 9, 10, 11, 12]);
  });
});
