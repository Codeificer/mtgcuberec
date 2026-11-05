'use client';

/**
 * QuickSearch — core-rec wrapper
 * Wires tRPC (cubes.search + users.search) and next/navigation to the
 * data-agnostic @repo/mtg-ui component.
 */

import { useRouter } from 'next/navigation';
import { QuickSearch as BaseQuickSearch } from '@repo/mtg-ui';
export type { QuickSearchProps, QuickSearchResults, QuickSearchCubeResult, QuickSearchUserResult } from '@repo/mtg-ui';

import { trpc } from '@/lib/trpc/client';
import { cubeUrl } from '@/lib/utils';

export function QuickSearch() {
  const router = useRouter();
  const utils = trpc.useUtils();

  async function handleSearch(query: string) {
    const [cubes, users] = await Promise.all([
      utils.cubes.search.fetch({
        query,
        page: 1,
        pageSize: 5,
        sortBy: 'updatedAt',
        sortOrder: 'desc',
      }),
      utils.users.search.fetch({ query, page: 1, pageSize: 5 }),
    ]);

    return {
      cubes: (cubes?.items ?? []).map((c: any) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        ownerName: c.owner?.name ?? null,
        href: `/cubes/${cubeUrl(c)}`,
      })),
      users: (users?.items ?? []).map((u: any) => ({
        id: u.id,
        name: u.name ?? '',
        slug: u.slug ?? u.id,
        image: u.image ?? null,
        href: `/profile/${u.slug ?? u.id}`,
      })),
    };
  }

  return (
    <BaseQuickSearch
      onSearch={handleSearch}
      onNavigate={(href) => router.push(href)}
      searchPagePath="/search"
    />
  );
}
