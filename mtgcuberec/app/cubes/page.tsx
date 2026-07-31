'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { CubeGrid } from '@/components/cube-grid';
import { BarChart2, Sparkles } from 'lucide-react';

export default function CubesPage() {
  return (
    <div className="container py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="mb-2 text-4xl font-bold">Cubes</h1>
          <p className="text-muted-foreground">Browse all public Magic: The Gathering cubes</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="lg">
            <Link href="/cubes/meta">
              <BarChart2 className="mr-2 h-4 w-4" />
              Cube Meta
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/cubes/generate">
              <Sparkles className="mr-2 h-4 w-4" />
              Generate Cube
            </Link>
          </Button>
          <Button asChild size="lg">
            <Link href="/cubes/create">Create Cube</Link>
          </Button>
        </div>
      </div>

      <CubeGrid showSearch showFilters showViewToggle />
    </div>
  );
}
