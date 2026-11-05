'use client';

/**
 * CubeCardFilter — core-rec wrapper
 * Wires trpc.cards.getFilterOptions to the data-agnostic @repo/mtg-ui component.
 */

import { CubeCardFilter as BaseCubeCardFilter } from '@repo/mtg-ui';
export type { CubeCardFilters, CubeCardFilterOptions, CubeCardFilterProps } from '@repo/mtg-ui';
export { emptyFilters, applyFilters, countActiveFilters } from '@repo/mtg-ui';

import { trpc } from '@/lib/trpc/client';
import type { CubeCardFilterProps } from '@repo/mtg-ui';

export function CubeCardFilter(props: Omit<CubeCardFilterProps, 'filterOptions'>) {
  const { data: filterOptions } = trpc.cards.getFilterOptions.useQuery(undefined, {
    staleTime: Infinity,
  });

  return <BaseCubeCardFilter {...props} filterOptions={filterOptions as any} />;
}
