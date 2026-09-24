'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { CubeGrid } from '@/components/cube-grid';
import { BarChart2, Boxes, Sparkles, PlusCircle } from 'lucide-react';

function CubesPageContent() {
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab') ?? undefined;

  return <CubeGrid showSearch showFilters showViewToggle defaultTab={tab} />;
}

export default function CubesPage() {
  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: 'var(--cr-background)' }}
    >
      {/* Page header */}
      <div
        className="border-b"
        style={{
          backgroundColor: 'var(--cr-background-subtle)',
          borderColor: 'var(--cr-border)',
        }}
      >
        <div
          className="mx-auto max-w-[var(--cr-content-max-width)] px-[var(--cr-page-padding)] py-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-cr-md"
                style={{ backgroundColor: 'var(--cr-primary-subtle)', color: 'var(--cr-primary)' }}
              >
                <Boxes className="h-5 w-5" />
              </div>
              <div>
                <h1
                  className="text-2xl font-bold leading-tight"
                  style={{ color: 'var(--cr-foreground)' }}
                >
                  Cubes
                </h1>
                <p
                  className="text-sm"
                  style={{ color: 'var(--cr-foreground-muted)' }}
                >
                  Browse all public Magic: The Gathering cubes
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/cubes/meta">
                  <BarChart2 className="mr-1.5 h-4 w-4" />
                  Cube Meta
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/cubes/generate">
                  <Sparkles className="mr-1.5 h-4 w-4" />
                  Generate Cube
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/cubes/create">
                  <PlusCircle className="mr-1.5 h-4 w-4" />
                  Create Cube
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Grid */}
      <div className="mx-auto max-w-[var(--cr-content-max-width)] px-[var(--cr-page-padding)] py-8">
        <Suspense fallback={<CubeGrid showSearch showFilters showViewToggle />}>
          <CubesPageContent />
        </Suspense>
      </div>
    </div>
  );
}
