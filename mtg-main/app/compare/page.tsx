'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { cubeUrl, markdownToPlainText } from '@/lib/utils';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { CompareCubeModal } from '@/components/compare-cube-modal';
import { ArrowLeft, Plus, X } from 'lucide-react';

// ── Card-level stat helpers ────────────────────────────────────────────────────

const RARITY_STYLES: Record<string, string> = {
  common: 'bg-gray-400',
  uncommon: 'bg-slate-500',
  rare: 'bg-yellow-500',
  mythic: 'bg-orange-500',
};

const COLOR_LABEL: Record<string, string> = {
  W: 'White',
  U: 'Blue',
  B: 'Black',
  R: 'Red',
  G: 'Green',
  C: 'Colorless',
};

// Shared horizontal bar used in comparison rows.
// `value` is compared against the `max` across all cubes in the same row.
function MiniBar({
  value,
  max,
  barClass,
}: {
  value: number;
  max: number;
  barClass?: string;
}) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-3 w-24 shrink-0 overflow-hidden rounded-sm bg-muted">
        <div
          className={`h-full rounded-sm transition-all ${barClass ?? 'bg-primary'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-8 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
        {value}
      </span>
    </div>
  );
}

// A single section in the card-stats comparison table.
function CompareStatSection({
  title,
  rows,
  cubeNames,
  statsByIds,
  cubeIds,
  accessor,
  keys,
  keyLabel,
  barClass,
}: {
  title: string;
  rows: string[];
  cubeNames: Record<string, string>;
  statsByIds: Record<string, any> | null | undefined;
  cubeIds: string[];
  accessor: (stats: any, key: string) => number;
  keys?: string[];
  keyLabel?: (k: string) => string;
  barClass?: (k: string) => string | undefined;
}) {
  const displayKeys = keys ?? rows;

  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-3 py-2 text-left font-medium text-muted-foreground">Metric</th>
              {cubeIds.map((id) => (
                <th key={id} className="px-3 py-2 text-left font-medium">
                  {cubeNames[id] ?? id.slice(0, 8)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayKeys.map((key) => {
              // Global max across all cubes for this key — used to scale bars
              const values = cubeIds.map((id) =>
                statsByIds?.[id] ? accessor(statsByIds[id], key) : 0
              );
              const maxVal = Math.max(...values, 1);

              return (
                <tr key={key} className="border-t">
                  <td className="px-3 py-2 font-medium text-muted-foreground">
                    {keyLabel ? keyLabel(key) : key}
                  </td>
                  {cubeIds.map((id, ci) => (
                    <td key={id} className="px-3 py-2">
                      {statsByIds?.[id] ? (
                        <MiniBar
                          value={values[ci]!}
                          max={maxVal}
                          barClass={barClass ? barClass(key) : undefined}
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function CompareCubesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [cubeIds, setCubeIds] = useState<string[]>(
    searchParams.get('ids')?.split(',').filter(Boolean) || []
  );
  const [showAddModal, setShowAddModal] = useState(false);

  const { data: cubes, isLoading } = trpc.cubes.getByIds.useQuery(
    { ids: cubeIds },
    { enabled: cubeIds.length > 0 }
  );

  const { data: statsByIds, isLoading: statsLoading } = trpc.cubes.getCardStatsByIds.useQuery(
    { ids: cubeIds },
    { enabled: cubeIds.length > 0 }
  );

  const handleAddCube = (id: string) => {
    if (!cubeIds.includes(id)) {
      const updated = [...cubeIds, id];
      setCubeIds(updated);
      router.push(`/compare?ids=${updated.join(',')}`);
    }
  };

  const handleRemoveCube = (id: string) => {
    const updated = cubeIds.filter((cid) => cid !== id);
    setCubeIds(updated);
    if (updated.length > 0) {
      router.push(`/compare?ids=${updated.join(',')}`);
    } else {
      router.push('/compare');
    }
  };

  if (cubeIds.length === 0) {
    return (
      <div className="container py-8">
        <div className="mb-6">
          <Button variant="ghost" asChild>
            <Link href="/discover">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Discover
            </Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Compare Cubes</CardTitle>
            <CardDescription>
              Search for a cube to start comparing
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setShowAddModal(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Cube
            </Button>
          </CardContent>
        </Card>

        <CompareCubeModal
          open={showAddModal}
          onClose={() => setShowAddModal(false)}
          currentCubeId=""
          excludeIds={cubeIds}
          onSelect={handleAddCube}
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-6 h-12 w-64" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(cubeIds.length)].map((_, i) => (
            <Skeleton key={i} className="h-96" />
          ))}
        </div>
      </div>
    );
  }

  const validCubes = cubes || [];

  // Build a quick name map for the diff tables
  const cubeNames: Record<string, string> = {};
  for (const c of validCubes as any[]) cubeNames[c.id] = c.name;

  // Top types across all cubes (union, sorted by total)
  const allTypeCounts: Record<string, number> = {};
  if (statsByIds) {
    for (const stats of Object.values(statsByIds) as any[]) {
      for (const [type, count] of Object.entries(stats.typeCounts ?? {})) {
        allTypeCounts[type] = (allTypeCounts[type] ?? 0) + (count as number);
      }
    }
  }
  const topTypes = Object.entries(allTypeCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([t]) => t);

  return (
    <div className="container py-8">
      <div className="mb-6 flex items-center justify-between">
        <Button variant="ghost" asChild>
          <Link href="/discover">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Discover
          </Link>
        </Button>
        <h1 className="text-3xl font-bold">Compare Cubes</h1>
        <div className="w-32" />
      </div>

      {/* Add Cube */}
      {cubeIds.length < 5 && (
        <div className="mb-6">
          <Button variant="outline" onClick={() => setShowAddModal(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Cube
          </Button>
        </div>
      )}
      {cubeIds.length >= 5 && (
        <p className="mb-6 text-sm text-muted-foreground">Maximum 5 cubes can be compared</p>
      )}

      {/* Cube summary cards */}
      <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {(validCubes as any[]).map((cube: any) => (
          <Card key={cube.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="line-clamp-1">{cube.name}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {markdownToPlainText(cube.description) || 'No description'}
                  </CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => handleRemoveCube(cube.id)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h4 className="mb-2 text-sm font-medium">Basic Info</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Format:</span>
                      <Badge>{cube.format}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Size:</span>
                      <span>{cube.size} cards</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Power Level:</span>
                      <Badge variant="outline">{cube.powerLevel}</Badge>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-sm font-medium">Statistics</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total Cards:</span>
                      <span>{cube._count?.cards || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Drafts:</span>
                      <span>{cube._count?.draftSessions || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Followers:</span>
                      <span>{cube._count?.followers || 0}</span>
                    </div>
                    {statsByIds?.[cube.id] && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Avg. CMC:</span>
                        <span>{(statsByIds[cube.id]?.avgCmc as number).toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                </div>

                <Button asChild className="w-full" variant="outline">
                  <Link href={`/cubes/${cubeUrl(cube)}`}>View Full Cube</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Side-by-side tables */}
      {validCubes.length > 1 && (
        <div className="space-y-6">
          {/* ── Metadata table ─────────────────────────────────────────── */}
          <Card>
            <CardHeader>
              <CardTitle>Side-by-Side Comparison</CardTitle>
              <CardDescription>Metadata and draft activity</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="px-4 py-3 text-left font-medium">Attribute</th>
                      {(validCubes as any[]).map((cube: any) => (
                        <th key={cube.id} className="px-4 py-3 text-left font-medium">
                          {cube.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        label: 'Format',
                        render: (c: any) => <Badge>{c.format}</Badge>,
                      },
                      { label: 'Size', render: (c: any) => c.size },
                      {
                        label: 'Power Level',
                        render: (c: any) => <Badge variant="outline">{c.powerLevel}</Badge>,
                      },
                      { label: 'Cards', render: (c: any) => c._count?.cards || 0 },
                      {
                        label: 'Avg. CMC',
                        render: (c: any) =>
                          statsByIds?.[c.id]
                            ? (statsByIds[c.id]?.avgCmc as number).toFixed(2)
                            : '—',
                      },
                      { label: 'Drafts Played', render: (c: any) => c._count?.draftSessions || 0 },
                      {
                        label: 'Visibility',
                        render: (c: any) => (
                          <Badge variant={c.isPublic ? 'default' : 'secondary'}>
                            {c.isPublic ? 'Public' : 'Private'}
                          </Badge>
                        ),
                      },
                      {
                        label: 'Last Updated',
                        render: (c: any) => new Date(c.updatedAt).toLocaleDateString(),
                      },
                    ].map(({ label, render }) => (
                      <tr key={label} className="border-b last:border-0">
                        <td className="px-4 py-3 text-muted-foreground">{label}</td>
                        {(validCubes as any[]).map((cube: any) => (
                          <td key={cube.id} className="px-4 py-3">
                            {render(cube)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* ── Card-level diff ─────────────────────────────────────────── */}
          {statsLoading ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-64" />
              ))}
            </div>
          ) : statsByIds && Object.keys(statsByIds).length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Card Composition</CardTitle>
                <CardDescription>
                  Mana curve, color identity, card types, and rarity breakdown derived from each
                  cube's card list
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-8">
                {/* Mana curve */}
                <CompareStatSection
                  title="Mana Curve (non-land)"
                  rows={['0', '1', '2', '3', '4', '5', '6', '7']}
                  cubeNames={cubeNames}
                  statsByIds={statsByIds}
                  cubeIds={cubeIds}
                  accessor={(stats, key) => stats.manaCurve?.[key] ?? 0}
                  keyLabel={(k) => (k === '7' ? '7+' : k)}
                />

                {/* Color identity */}
                <CompareStatSection
                  title="Color Identity"
                  rows={['W', 'U', 'B', 'R', 'G', 'C']}
                  cubeNames={cubeNames}
                  statsByIds={statsByIds}
                  cubeIds={cubeIds}
                  accessor={(stats, key) => stats.colorCounts?.[key] ?? 0}
                  keyLabel={(k) => COLOR_LABEL[k] ?? k}
                />

                {/* Card types */}
                {topTypes.length > 0 && (
                  <CompareStatSection
                    title="Card Types (top 8)"
                    rows={topTypes}
                    cubeNames={cubeNames}
                    statsByIds={statsByIds}
                    cubeIds={cubeIds}
                    accessor={(stats, key) => stats.typeCounts?.[key] ?? 0}
                  />
                )}

                {/* Rarity */}
                <CompareStatSection
                  title="Rarity"
                  rows={['common', 'uncommon', 'rare', 'mythic']}
                  cubeNames={cubeNames}
                  statsByIds={statsByIds}
                  cubeIds={cubeIds}
                  accessor={(stats, key) => stats.rarityCounts?.[key] ?? 0}
                  keyLabel={(k) => k.charAt(0).toUpperCase() + k.slice(1)}
                  barClass={(k) => RARITY_STYLES[k]}
                />
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}

      <CompareCubeModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        currentCubeId=""
        excludeIds={cubeIds}
        onSelect={handleAddCube}
      />
    </div>
  );
}
