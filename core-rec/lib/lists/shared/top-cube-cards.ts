/**
 * top-cube-cards — Top 500 most-added cards across all public cubes.
 *
 * Counts how many distinct cubes each card (by scryfallId) appears in,
 * then returns the top 500 sorted by that count descending.
 */

import type { ListGeneratorEntry } from '../lib';

export const topCubeCardsGenerator: ListGeneratorEntry = {
  key: 'top-cube-cards',
  version: 'v1',
  label: 'Top 500 Cube Cards',
  description: 'The 500 cards most frequently added to public cubes, ranked by cube count.',
  folder: 'shared',
  fn: async (db) => {
    // Group CubeCard rows by scryfallId, count distinct cubes
    const rows: { scryfallId: string; name: string; _count: number }[] =
      await db.cubeCard.groupBy({
        by: ['scryfallId', 'name'],
        _count: { cubeId: true },
        orderBy: { _count: { cubeId: 'desc' } },
        take: 500,
      });

    return {
      cards: rows.map((r, idx) => ({
        scryfallId: r.scryfallId,
        name: r.name,
        meta: { cubeCount: r._count, rank: idx + 1 },
      })),
    };
  },
};
