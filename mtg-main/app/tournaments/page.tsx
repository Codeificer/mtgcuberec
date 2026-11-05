'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Plus, Search, Swords } from 'lucide-react';

const FORMAT_LABELS: Record<string, string> = {
  SWISS: 'Swiss', SINGLE_ELIMINATION: 'Single Elim', DOUBLE_ELIMINATION: 'Double Elim',
  ROUND_ROBIN: 'Round Robin', TEAM: 'Team', CUSTOM: 'Custom',
};
const STATUS_COLORS: Record<string, string> = {
  UPCOMING: 'bg-blue-100 text-blue-800', REGISTRATION: 'bg-cyan-100 text-cyan-800',
  IN_PROGRESS: 'bg-green-100 text-green-800', PLAYOFFS: 'bg-orange-100 text-orange-800',
  COMPLETED: 'bg-gray-100 text-gray-700', CANCELLED: 'bg-red-100 text-red-700',
};

export default function TournamentsPage() {
  const { data: session } = useSession();
  const [search, setSearch] = useState('');
  const { data, isLoading } = trpc.tournaments.list.useQuery({ limit: 20 });
  const { data: myT } = trpc.tournaments.myTournaments.useQuery(undefined, { enabled: !!session });

  const filtered = data?.items.filter((t) => t.name.toLowerCase().includes(search.toLowerCase())) ?? [];

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Tournaments</h1>
          <p className="text-muted-foreground mt-1">Swiss, elimination, round robin — all formats supported.</p>
        </div>
        {session && (
          <Button asChild>
            <Link href="/tournaments/new"><Plus className="mr-2 h-4 w-4" />New Tournament</Link>
          </Button>
        )}
      </div>

      {session && myT && myT.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold mb-3">My Tournaments</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {myT.map((tp: any) => (
              <Card key={tp.tournament.id} className="hover:bg-muted/50 transition-colors">
                <CardContent className="p-4">
                  <Link href={`/tournaments/${tp.tournament.id}`} className="font-medium hover:underline">{tp.tournament.name}</Link>
                  <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                    <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLORS[tp.tournament.status] ?? ''}`}>{tp.tournament.status}</span>
                    <span className="ml-auto">{FORMAT_LABELS[tp.tournament.format]}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="flex items-center gap-3 mb-4">
          <h2 className="text-lg font-semibold">Public Tournaments</h2>
          <div className="relative flex-1 max-w-xs ml-auto">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search tournaments…" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}</div>
        ) : filtered.length === 0 ? (
          <p className="text-muted-foreground text-center py-12">No public tournaments found.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {filtered.map((t) => (
              <Card key={t.id} className="hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base"><Link href={`/tournaments/${t.id}`} className="hover:underline">{t.name}</Link></CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-2">
                  {t.description && <p className="text-sm text-muted-foreground line-clamp-2">{t.description}</p>}
                  <div className="flex items-center gap-2 text-sm">
                    <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLORS[t.status] ?? ''}`}>{t.status}</span>
                    <Badge variant="outline">{FORMAT_LABELS[t.format]}</Badge>
                    <span className="ml-auto text-muted-foreground text-xs">{t._count.players} players</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
