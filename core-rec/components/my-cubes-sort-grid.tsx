'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CubeCard } from '@/components/cube-card';
import { Button } from '@/components/ui/button';
import { PlusCircle } from 'lucide-react';
import type { CubeGridItem } from '@/components/cube-grid';

// ── Sort options ──────────────────────────────────────────────────────────────

type SortKey = 'updatedAt' | 'name' | 'favorites';

const SORTS: { label: string; key: SortKey }[] = [
  { label: 'Recently Updated', key: 'updatedAt' },
  { label: 'Name',             key: 'name' },
  { label: 'Most Drafted',     key: 'favorites' },
];

function sortCubes(cubes: CubeGridItem[], key: SortKey): CubeGridItem[] {
  return [...cubes].sort((a, b) => {
    switch (key) {
      case 'name':
        return (a.name ?? '').localeCompare(b.name ?? '');
      case 'favorites':
        return (b._count?.favorites ?? 0) - (a._count?.favorites ?? 0);
      case 'updatedAt':
      default:
        return (
          new Date(b.updatedAt ?? 0).getTime() -
          new Date(a.updatedAt ?? 0).getTime()
        );
    }
  });
}

// ── Component ─────────────────────────────────────────────────────────────────

interface MyCubesSortGridProps {
  cubes: CubeGridItem[];
  /** Href for "View all" link */
  viewAllHref?: string;
}

export function MyCubesSortGrid({ cubes, viewAllHref = '/my-cubes' }: MyCubesSortGridProps) {
  const [activeSort, setActiveSort] = useState<SortKey>('updatedAt');

  const sorted = sortCubes(cubes, activeSort);

  return (
    <section className="py-6">
      {/* Section header row */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: title + subtitle + New Cube button */}
        <div className="flex items-center gap-3">
          <div>
            <h2
              className="text-lg font-bold leading-tight"
              style={{ color: 'var(--cr-foreground)' }}
            >
              My Cubes
            </h2>
            <p className="text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
              Your cubes, all in one place.
            </p>
          </div>

          {/* New cube */}
          <Button
            asChild
            size="sm"
            style={{
              backgroundColor: 'var(--cr-primary)',
              color: 'var(--cr-primary-foreground)',
            }}
          >
            <Link href="/cubes/create">
              <PlusCircle className="mr-1.5 h-4 w-4" />
              New Cube
            </Link>
          </Button>
        </div>

        {/* Right: sort tabs + actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Sort tabs */}
          <div
            className="hidden items-center rounded-cr-md border sm:flex"
            style={{ borderColor: 'var(--cr-border)' }}
          >
            {SORTS.map(({ label, key }) => {
              const active = key === activeSort;
              return (
                <button
                  key={key}
                  onClick={() => setActiveSort(key)}
                  className="px-3 py-1.5 text-xs font-medium transition-colors first:rounded-l-[calc(var(--cr-radius-md)-1px)] last:rounded-r-[calc(var(--cr-radius-md)-1px)]"
                  style={{
                    color: active
                      ? 'var(--cr-primary-foreground)'
                      : 'var(--cr-foreground-muted)',
                    backgroundColor: active ? 'var(--cr-primary)' : 'transparent',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* View all */}
          <Link
            href={viewAllHref}
            className="flex items-center gap-1 text-sm font-medium transition-colors"
            style={{ color: 'var(--cr-primary)' }}
          >
            View all →
          </Link>
        </div>
      </div>

      {/* Grid */}
      <div
        className="grid sm:grid-cols-2 lg:grid-cols-3"
        style={{ gap: 'var(--cr-card-gap)' }}
      >
        {sorted.map((cube) => (
          <CubeCard key={cube.id} cube={cube as any} />
        ))}
      </div>
    </section>
  );
}
