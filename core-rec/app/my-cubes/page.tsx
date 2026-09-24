'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { CubeGrid } from '@/components/cube-grid';
import { BarChart2 } from 'lucide-react';

export default function MyCubesPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/signin');
  }, [status, router]);

  const { data: cubes, isLoading } = trpc.cubes.getMyCubes.useQuery(undefined, {
    enabled: status === 'authenticated',
  });

  // Shape cube data to match CubeGrid's expected type — getMyCubes doesn't include owner
  const cubeItems = (cubes ?? []).map((cube) => ({
    ...cube,
    owner: session?.user
      ? { id: session.user.id, name: session.user.name ?? null, slug: null }
      : null,
  }));

  return (
    <div className="container py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="mb-2 text-4xl font-bold">My Cubes</h1>
          <p className="text-muted-foreground">
            Manage and organise your Magic: The Gathering cubes
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/cubes/create">Create Cube</Link>
        </Button>
      </div>

      <CubeGrid
        cubes={cubeItems}
        isLoading={isLoading}
        showSearch
        showFilters
        showViewToggle
        emptyMessage="You haven't created any cubes yet."
        emptyAction={
          <Button asChild>
            <Link href="/cubes/create">Create Your First Cube</Link>
          </Button>
        }
      />

      {/* Analytics quick-links — one per cube */}
      {cubes && cubes.length > 0 && (
        <div className="mt-6 border-t pt-4">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Analytics</p>
          <div className="flex flex-wrap gap-2">
            {cubes.map((cube) => (
              <Button key={cube.id} variant="outline" size="sm" asChild>
                <Link href={`/cubes/${cube.id}/analytics`}>
                  <BarChart2 className="mr-1.5 h-3.5 w-3.5" />
                  {cube.name}
                </Link>
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
