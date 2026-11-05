'use client';

import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useState } from 'react';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

type SortKey = 'appearances' | 'maindeckCount' | 'firstPickCount' | 'gamesWonMaindeck' | 'trophyCount' | 'sideboardCount' | 'lastPickCount';

const SORT_LABELS: Record<SortKey, string> = {
  appearances: 'Most Drafted',
  maindeckCount: 'Most Maindecked',
  firstPickCount: 'Most First-Picked',
  gamesWonMaindeck: 'Most Games Won',
  trophyCount: 'Most Trophied',
  sideboardCount: 'Most Sideboarded',
  lastPickCount: 'Most Last-Picked',
};

export default function DraftAnalyticsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const { toast } = useToast();
  const [sort, setSort] = useState<SortKey>('appearances');

  const { data: summary } = trpc.draftAnalytics.cubeSummary.useQuery({ cubeId: id });
  const { data: cards, isLoading } = trpc.draftAnalytics.cardStats.useQuery({ cubeId: id, sort, limit: 50 });
  const { data: noData } = trpc.draftAnalytics.cardsWithNoData.useQuery({ cubeId: id });
  const recompute = trpc.draftAnalytics.recompute.useMutation({ onSuccess: () => toast({ title: 'Analytics recomputed!' }) });

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Draft Analytics</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Card-level data from completed drafts.</p>
        </div>
        {session && (
          <Button variant="outline" size="sm" onClick={() => recompute.mutate({ cubeId: id })} disabled={recompute.isLoading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${recompute.isLoading ? 'animate-spin' : ''}`} />Recompute
          </Button>
        )}
      </div>

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total Drafts', value: summary.totalDrafts },
            { label: 'Total Players', value: summary.totalPlayers },
            { label: 'Unique Drafters', value: summary.uniqueDrafters },
            { label: 'Avg Draft Size', value: summary.avgDraftSize.toFixed(1) },
          ].map(({ label, value }) => (
            <Card key={label}>
              <CardContent className="pt-4 pb-4 text-center">
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Card Statistics</h2>
        <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(SORT_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : !cards?.items.length ? (
        <p className="text-muted-foreground text-center py-10">No card data yet. Complete some drafts to generate analytics.</p>
      ) : (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="p-3">Card</th>
                  <th className="p-3 text-right">Drafted</th>
                  <th className="p-3 text-right">Maindeck</th>
                  <th className="p-3 text-right">Sideboard</th>
                  <th className="p-3 text-right">1st Picks</th>
                  <th className="p-3 text-right">Win Rate</th>
                  <th className="p-3 text-right">Trophies</th>
                </tr>
              </thead>
              <tbody>
                {cards.items.map((c: any) => {
                  const wr = c.gamesMaindeck > 0 ? ((c.gamesWonMaindeck / c.gamesMaindeck) * 100).toFixed(1) : '—';
                  const wrNum = c.gamesMaindeck > 0 ? c.gamesWonMaindeck / c.gamesMaindeck : null;
                  const wrColor = wrNum == null ? '' : wrNum >= 0.55 ? 'text-green-600' : wrNum <= 0.45 ? 'text-red-500' : '';
                  return (
                    <tr key={c.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="p-3 font-medium">{c.cardName}</td>
                      <td className="p-3 text-right">{c.appearances}</td>
                      <td className="p-3 text-right">{c.maindeckCount}</td>
                      <td className="p-3 text-right">{c.sideboardCount}</td>
                      <td className="p-3 text-right">{c.firstPickCount}</td>
                      <td className={`p-3 text-right font-medium ${wrColor}`}>{wr}{wr !== '—' ? '%' : ''}</td>
                      <td className="p-3 text-right">{c.trophyCount > 0 ? `🏆 ${c.trophyCount}` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {noData && noData.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Cards With No Draft Data ({noData.length})</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1.5">
              {noData.map((c: any) => <Badge key={c.scryfallId} variant="outline" className="text-xs">{c.name}</Badge>)}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
