'use client';

import Link from 'next/link';
import { Users, Zap, Maximize2, Wallet, GitBranch } from 'lucide-react';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { cubeUrl } from '@/lib/utils';

interface Props {
  cubeId: string;
}

type SimilarCube = {
  id: string;
  name: string;
  slug: string | null;
  format: string | null;
  powerLevel: string | null;
  size: number | null;
  ownerName: string | null;
  cardCount: number;
  overlapCount: number;
  jaccard: number;
};

function pct(jaccard: number) {
  return `${Math.round(jaccard * 100)}%`;
}

/** A single cube row inside a bucket section */
function CubeRow({ cube }: { cube: SimilarCube }) {
  const href = cubeUrl({ id: cube.id, slug: cube.slug });
  return (
    <Link
      href={`/cubes/${href}`}
      className="group flex items-start gap-2 rounded-md px-1.5 py-1.5 transition-colors hover:bg-muted/60"
    >
      {/* overlap badge */}
      <span className="mt-0.5 shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-primary">
        {pct(cube.jaccard)}
      </span>

      {/* name + meta */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium leading-tight transition-colors group-hover:text-primary">
          {cube.name}
        </p>
        <p className="truncate text-[10px] text-muted-foreground">
          {cube.ownerName && `${cube.ownerName} · `}
          {cube.cardCount} cards
          {cube.overlapCount ? ` · ${cube.overlapCount} shared` : ''}
        </p>
      </div>

      {/* power / format badge */}
      {(cube.powerLevel || cube.format) && (
        <Badge variant="outline" className="shrink-0 text-[10px]">
          {cube.powerLevel ?? cube.format}
        </Badge>
      )}
    </Link>
  );
}

/** Section header + rows, renders nothing when list is empty */
function Bucket({
  icon: Icon,
  label,
  cubes,
}: {
  icon: React.ElementType;
  label: string;
  cubes: SimilarCube[];
}) {
  if (cubes.length === 0) return null;
  return (
    <div className="space-y-0.5">
      <p className="flex items-center gap-1.5 px-1.5 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3 w-3" />
        {label}
      </p>
      {cubes.map((c) => (
        <CubeRow key={c.id} cube={c} />
      ))}
    </div>
  );
}

/** Skeleton for the loading state */
function PanelSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <GitBranch className="h-4 w-4" />
          Similar Cubes
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pb-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="flex items-center gap-2">
            <Skeleton className="h-5 w-8 rounded" />
            <div className="flex-1 space-y-1">
              <Skeleton className="h-3 w-3/4" />
              <Skeleton className="h-2.5 w-1/2" />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function CubeSimilarityPanel({ cubeId }: Props) {
  const { data, isLoading } = trpc.cubes.getSimilar.useQuery(
    { cubeId },
    {
      staleTime: 10 * 60 * 1000, // 10 min — similarity doesn't change often
      refetchOnWindowFocus: false,
    },
  );

  if (isLoading) return <PanelSkeleton />;

  // Hide entirely when no results in any bucket
  const total =
    (data?.similar.length ?? 0) +
    (data?.power.length ?? 0) +
    (data?.size.length ?? 0) +
    (data?.budget.length ?? 0);
  if (!data || total === 0) return null;

  // Deduplicate across buckets so the same cube doesn't appear twice.
  // Priority: similar > power > size > budget
  const seen = new Set<string>();
  function dedup(cubes: SimilarCube[]): SimilarCube[] {
    const out: SimilarCube[] = [];
    for (const c of cubes) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        out.push(c);
      }
    }
    return out;
  }

  const similar = dedup(data.similar);
  const power   = dedup(data.power);
  const size    = dedup(data.size);
  const budget  = dedup(data.budget);

  const anyVisible = similar.length + power.length + size.length + budget.length > 0;
  if (!anyVisible) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <GitBranch className="h-4 w-4 text-primary" />
          Similar Cubes
          <Badge variant="secondary" className="ml-auto text-xs">
            {similar.length + power.length + size.length + budget.length}
          </Badge>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-3 px-3 pb-3">
        <Bucket icon={Users}     label="Most Similar" cubes={similar} />
        <Bucket icon={Zap}       label="Power Variants" cubes={power} />
        <Bucket icon={Maximize2} label="Size Variants"  cubes={size} />
        <Bucket icon={Wallet}    label="Budget Builds"  cubes={budget} />
      </CardContent>
    </Card>
  );
}
