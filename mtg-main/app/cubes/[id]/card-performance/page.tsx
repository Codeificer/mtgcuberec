'use client';

import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useState } from 'react';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RefreshCw, TrendingUp, TrendingDown, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

type SortKey = 'pickRate' | 'wheelRate' | 'maindeckRate' | 'cutsRate' | 'winRateDelta' | 'sampleSize';

const SORT_LABELS: Record<SortKey, string> = {
  pickRate: 'Pick Rate',
  wheelRate: 'Wheel Rate',
  maindeckRate: 'Maindeck Rate',
  cutsRate: 'Cuts Rate',
  winRateDelta: 'Win Impact',
  sampleSize: 'Sample Size',
};

function pct(v: number) { return `${(v * 100).toFixed(1)}%`; }
function delta(v: number | null) {
  if (v == null) return '—';
  const s = (v * 100).toFixed(1);
  return v > 0 ? `+${s}%` : `${s}%`;
}
function deltaColor(v: number | null) {
  if (v == null) return 'text-muted-foreground';
  return v > 0.05 ? 'text-green-600 font-semibold' : v < -0.05 ? 'text-red-500 font-semibold' : '';
}

function CardRow({ c }: { c: any }) {
  return (
    <tr className="border-b last:border-0 hover:bg-muted/40">
      <td className="p-3 font-medium">{c.cardName}</td>
      <td className="p-3 text-right">{pct(c.pickRate)}</td>
      <td className="p-3 text-right">{pct(c.wheelRate)}</td>
      <td className="p-3 text-right">{pct(c.maindeckRate)}</td>
      <td className="p-3 text-right">{pct(c.cutsRate)}</td>
      <td className={`p-3 text-right ${deltaColor(c.winRateDelta)}`}>{delta(c.winRateDelta)}</td>
      <td className="p-3 text-right text-muted-foreground text-xs">{c.sampleSize}</td>
    </tr>
  );
}

const TABLE_HEADERS = (
  <tr className="border-b text-left text-xs text-muted-foreground">
    <th className="p-3">Card</th>
    <th className="p-3 text-right">Pick %</th>
    <th className="p-3 text-right">Wheel %</th>
    <th className="p-3 text-right">Maindeck %</th>
    <th className="p-3 text-right">Cuts %</th>
    <th className="p-3 text-right">Win Δ</th>
    <th className="p-3 text-right">n</th>
  </tr>
);

export default function CardPerformancePage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const { toast } = useToast();
  const [sort, setSort] = useState<SortKey>('pickRate');

  const { data: cards, isLoading } = trpc.cardPerformance.list.useQuery({ cubeId: id, sort, limit: 100, minSampleSize: 2 });
  const { data: rarely } = trpc.cardPerformance.rarelyPlayed.useQuery({ cubeId: id, minSampleSize: 3 });
  const { data: over } = trpc.cardPerformance.overperformers.useQuery({ cubeId: id, minSampleSize: 5 });
  const { data: under } = trpc.cardPerformance.underperformers.useQuery({ cubeId: id, minSampleSize: 5 });

  const recompute = trpc.cardPerformance.recompute.useMutation({
    onSuccess: (d) => toast({ title: `Updated ${d.updated} card stats` }),
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const isEmpty = !isLoading && (!cards?.items || cards.items.length === 0);

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Card Performance</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Pick rates, wheel rates, maindeck rates, and win impact.</p>
        </div>
        {session && (
          <Button variant="outline" size="sm" onClick={() => recompute.mutate({ cubeId: id })} disabled={recompute.isLoading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${recompute.isLoading ? 'animate-spin' : ''}`} />
            Recompute
          </Button>
        )}
      </div>

      {isEmpty ? (
        <p className="text-muted-foreground text-center py-16">
          No performance data yet. Complete drafts and click Recompute.
        </p>
      ) : (
        <Tabs defaultValue="all">
          <TabsList>
            <TabsTrigger value="all">All Cards</TabsTrigger>
            <TabsTrigger value="over">
              <TrendingUp className="mr-1.5 h-3.5 w-3.5" />Overperformers
            </TabsTrigger>
            <TabsTrigger value="under">
              <TrendingDown className="mr-1.5 h-3.5 w-3.5" />Underperformers
            </TabsTrigger>
            <TabsTrigger value="rarely">
              <AlertCircle className="mr-1.5 h-3.5 w-3.5" />Rarely Played
            </TabsTrigger>
          </TabsList>

          {/* All Cards */}
          <TabsContent value="all" className="space-y-3 mt-4">
            <div className="flex items-center gap-3">
              <p className="text-sm text-muted-foreground">Sort by</p>
              <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
                <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(SORT_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {isLoading ? (
              <div className="space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
            ) : (
              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead>{TABLE_HEADERS}</thead>
                    <tbody>{cards?.items.map((c: any) => <CardRow key={c.id} c={c} />)}</tbody>
                  </table>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Overperformers */}
          <TabsContent value="over" className="mt-4">
            <p className="text-sm text-muted-foreground mb-3">Cards with a positive win-rate delta — they make decks win more than average.</p>
            {!over?.length ? <p className="text-muted-foreground text-sm">Not enough data.</p> : (
              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead>{TABLE_HEADERS}</thead>
                    <tbody>{over.map((c: any) => <CardRow key={c.id} c={c} />)}</tbody>
                  </table>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Underperformers */}
          <TabsContent value="under" className="mt-4">
            <p className="text-sm text-muted-foreground mb-3">Cards with negative win-rate delta — potential cuts or role-players that deserve review.</p>
            {!under?.length ? <p className="text-muted-foreground text-sm">Not enough data.</p> : (
              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead>{TABLE_HEADERS}</thead>
                    <tbody>{under.map((c: any) => <CardRow key={c.id} c={c} />)}</tbody>
                  </table>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Rarely Played */}
          <TabsContent value="rarely" className="mt-4">
            <p className="text-sm text-muted-foreground mb-3">
              Cards frequently drafted but almost never maindecked — likely overrated by drafters or wrong role-fit.
            </p>
            {!rarely?.length ? <p className="text-muted-foreground text-sm">Not enough data.</p> : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {rarely.map((c: any) => (
                    <Badge key={c.id} variant="outline" className="text-xs">
                      {c.cardName}
                      <span className="ml-1.5 text-muted-foreground">{pct(c.cutsRate)} cut rate</span>
                    </Badge>
                  ))}
                </div>
                <Card>
                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-sm min-w-[640px]">
                      <thead>{TABLE_HEADERS}</thead>
                      <tbody>{rarely.map((c: any) => <CardRow key={c.id} c={c} />)}</tbody>
                    </table>
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
