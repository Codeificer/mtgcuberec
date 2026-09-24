'use client';

import { trpc } from '@/lib/trpc/client';
import { Heart, Star, TrendingUp, Users } from 'lucide-react';
import { CubeGrid } from '@/components/cube-grid';
import { AdSlot } from '@/components/ad-slot';
import { Skeleton } from '@/components/ui/skeleton';

// ── Stat tile ────────────────────────────────────────────────────────────────

function StatTile({
  icon: Icon,
  label,
  value,
  iconColor,
}: {
  icon: React.ElementType;
  label: string;
  value: number | string | undefined;
  iconColor?: string;
}) {
  return (
    <div
      className="rounded-cr-lg border p-5"
      style={{
        backgroundColor: 'var(--cr-surface)',
        borderColor: 'var(--cr-card-border)',
        boxShadow: 'var(--cr-card-shadow)',
      }}
    >
      <div className="mb-3 flex items-center gap-2">
        <div
          className="flex h-8 w-8 items-center justify-center rounded-cr-md"
          style={{
            backgroundColor: iconColor ? `${iconColor}1A` : 'var(--cr-primary-subtle)',
            color: iconColor ?? 'var(--cr-primary)',
          }}
        >
          <Icon className="h-4 w-4" />
        </div>
        <span className="text-sm font-medium" style={{ color: 'var(--cr-foreground-muted)' }}>
          {label}
        </span>
      </div>
      {value !== undefined ? (
        <p className="text-2xl font-bold tabular-nums" style={{ color: 'var(--cr-foreground)' }}>
          {value}
        </p>
      ) : (
        <Skeleton className="h-8 w-20" />
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function DiscoverPage() {
  const { data: stats } = trpc.cubes.getDiscoverStats.useQuery();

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
        <div className="mx-auto max-w-[var(--cr-content-max-width)] px-[var(--cr-page-padding)] py-8">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-cr-md"
              style={{ backgroundColor: 'var(--cr-primary-subtle)', color: 'var(--cr-primary)' }}
            >
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <h1
                className="text-2xl font-bold leading-tight"
                style={{ color: 'var(--cr-foreground)' }}
              >
                Discover Cubes
              </h1>
              <p className="text-sm" style={{ color: 'var(--cr-foreground-muted)' }}>
                Explore popular cubes, find inspiration, and connect with the community
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[var(--cr-content-max-width)] px-[var(--cr-page-padding)] py-8 space-y-8">
        {/* Ad slot */}
        <AdSlot slotKey="discover_banner" adClassName="overflow-hidden rounded-cr-lg" />

        {/* Community stats */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatTile icon={TrendingUp} label="Active cubes"    value={stats?.totalCubes}     />
          <StatTile icon={Users}      label="Cube designers"  value={stats?.totalDesigners}  />
          <StatTile icon={Star}       label="New this week"   value={stats?.thisWeek}        />
          <StatTile icon={Heart}      label="Total favorites" value={stats?.totalFavorites}  iconColor="var(--cr-favorite)" />
        </div>

        {/* Cube grid */}
        <CubeGrid showSearch showFilters showViewToggle emptyMessage="No cubes found." />
      </div>
    </div>
  );
}
