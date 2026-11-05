'use client';

import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const COLOR_BG: Record<string, string> = {
  W: 'bg-yellow-50 text-yellow-800', U: 'bg-blue-100 text-blue-800',
  B: 'bg-gray-800 text-white', R: 'bg-red-100 text-red-800', G: 'bg-green-100 text-green-800',
};

function winRateColor(wr: number | null) {
  if (wr == null) return 'text-muted-foreground';
  if (wr >= 0.55) return 'text-green-600 font-semibold';
  if (wr <= 0.45) return 'text-red-500 font-semibold';
  return '';
}

function fmt(wr: number | null) {
  if (wr == null) return '—';
  return `${(wr * 100).toFixed(1)}%`;
}

export default function ArchetypeHeatmapPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const { toast } = useToast();

  const { data: hm, isLoading, refetch } = trpc.archetypeHeatmap.get.useQuery({ cubeId: id });
  const recompute = trpc.archetypeHeatmap.recompute.useMutation({
    onSuccess: () => { toast({ title: 'Heatmap recomputed!' }); refetch(); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const colorPairs = (hm?.colorPairs ?? {}) as Record<string, { draftCount: number; winRate: number | null }>;
  const archetypeStats = (hm?.archetypeStats ?? {}) as Record<string, { draftCount: number; winRate: number | null }>;
  const archetypeCards = (hm?.archetypeCards ?? {}) as Record<string, Record<string, number>>;

  const sortedPairs = Object.entries(colorPairs).sort((a, b) => b[1].draftCount - a[1].draftCount);
  const sortedArchetypes = Object.entries(archetypeStats).sort((a, b) => b[1].draftCount - a[1].draftCount);

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Archetype Heatmap</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Which colors and archetypes are being drafted — and winning.
            {hm && <span className="ml-2 text-xs">({hm.totalDrafts} drafts)</span>}
          </p>
        </div>
        {session && (
          <Button variant="outline" size="sm" onClick={() => recompute.mutate({ cubeId: id })} disabled={recompute.isLoading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${recompute.isLoading ? 'animate-spin' : ''}`} />
            Recompute
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : !hm || hm.totalDrafts === 0 ? (
        <p className="text-muted-foreground text-center py-16">
          No draft data yet. Complete some drafts and click Recompute.
        </p>
      ) : (
        <>
          {/* ── Color Pair Table ─────────────────────────────────────────────── */}
          <Card>
            <CardHeader><CardTitle className="text-base">Color Pairs</CardTitle></CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="p-3">Colors</th>
                    <th className="p-3 text-right">Drafts</th>
                    <th className="p-3 text-right">Share</th>
                    <th className="p-3 text-right">Win Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedPairs.map(([key, v]) => {
                    const total = Object.values(colorPairs).reduce((s, x) => s + x.draftCount, 0);
                    const share = total > 0 ? ((v.draftCount / total) * 100).toFixed(1) : '0';
                    return (
                      <tr key={key} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="p-3">
                          <div className="flex gap-1">
                            {key.split('').map((c) => (
                              <span key={c} className={`px-1.5 py-0.5 rounded text-xs font-bold ${COLOR_BG[c] ?? 'bg-gray-100 text-gray-700'}`}>
                                {c}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="p-3 text-right">{v.draftCount}</td>
                        <td className="p-3 text-right text-muted-foreground">{share}%</td>
                        <td className={`p-3 text-right ${winRateColor(v.winRate)}`}>{fmt(v.winRate)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* ── Archetype Table ───────────────────────────────────────────────── */}
          {sortedArchetypes.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-base">Archetypes</CardTitle></CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="p-3">Archetype</th>
                      <th className="p-3 text-right">Drafts</th>
                      <th className="p-3 text-right">Win Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedArchetypes.map(([arch, v]) => (
                      <tr key={arch} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="p-3 font-medium">{arch}</td>
                        <td className="p-3 text-right">{v.draftCount}</td>
                        <td className={`p-3 text-right ${winRateColor(v.winRate)}`}>{fmt(v.winRate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {/* ── Top Cards Per Archetype ───────────────────────────────────────── */}
          {Object.keys(archetypeCards).length > 0 && (
            <div>
              <h2 className="font-semibold mb-3">Top Cards by Archetype</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {Object.entries(archetypeCards).slice(0, 8).map(([arch, cards]) => (
                  <Card key={arch}>
                    <CardHeader className="pb-2"><CardTitle className="text-sm">{arch}</CardTitle></CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(cards)
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 12)
                          .map(([name, count]) => (
                            <Badge key={name} variant="outline" className="text-xs">
                              {name}
                              <span className="ml-1 text-muted-foreground">×{count}</span>
                            </Badge>
                          ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
