'use client';

import { trpc } from '@/lib/trpc/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Heart, Star, TrendingUp, Users } from 'lucide-react';
import { CubeGrid } from '@/components/cube-grid';

export default function DiscoverPage() {
  const { data: stats } = trpc.cubes.getDiscoverStats.useQuery();

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="mb-2 text-4xl font-bold">Discover Cubes</h1>
        <p className="text-muted-foreground">
          Explore popular cubes, find inspiration, and connect with the community
        </p>
      </div>

      {/* Community stats */}
      <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-4">
        {[
          { icon: TrendingUp, label: 'Active cubes', value: stats?.totalCubes },
          { icon: Users, label: 'Cube designers', value: stats?.totalDesigners },
          { icon: Star, label: 'This week', value: stats?.thisWeek },
          { icon: Heart, label: 'Total favorites', value: stats?.totalFavorites },
        ].map(({ icon: Icon, label, value }) => (
          <Card key={label}>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Icon className="h-4 w-4" /> {label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{value ?? '—'}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <CubeGrid showSearch showFilters showViewToggle emptyMessage="No cubes found." />
    </div>
  );
}
