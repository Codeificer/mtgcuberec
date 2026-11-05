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
import { Trophy, Users, Plus, Search } from 'lucide-react';

export default function LeaguesPage() {
  const { data: session } = useSession();
  const [search, setSearch] = useState('');

  const { data, isLoading } = trpc.leagues.list.useQuery({ limit: 20 });
  const { data: myLeagues } = trpc.leagues.myLeagues.useQuery(undefined, { enabled: !!session });

  const filtered = data?.items.filter((l) =>
    l.name.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Leagues</h1>
          <p className="text-muted-foreground mt-1">Compete in organised cube leagues with seasons, standings, and champions.</p>
        </div>
        {session && (
          <Button asChild>
            <Link href="/leagues/new"><Plus className="mr-2 h-4 w-4" />New League</Link>
          </Button>
        )}
      </div>

      {session && myLeagues && myLeagues.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold mb-3">My Leagues</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {myLeagues.map((m) => (
              <Card key={m.league.id} className="hover:bg-muted/50 transition-colors">
                <CardContent className="p-4">
                  <Link href={`/leagues/${m.league.id}`} className="font-medium hover:underline">{m.league.name}</Link>
                  <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                    <Users className="h-3 w-3" /><span>{m.league._count.members} members</span>
                    <Badge variant="outline" className="ml-auto capitalize">{m.role}</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="flex items-center gap-3 mb-4">
          <h2 className="text-lg font-semibold">Public Leagues</h2>
          <div className="relative flex-1 max-w-xs ml-auto">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search leagues…" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-muted-foreground text-center py-12">No public leagues found.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {filtered.map((league) => (
              <Card key={league.id} className="hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    <Link href={`/leagues/${league.id}`} className="hover:underline">{league.name}</Link>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-2">
                  {league.description && <p className="text-sm text-muted-foreground line-clamp-2">{league.description}</p>}
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <Users className="h-3 w-3" /><span>{league._count.members}</span>
                    <Badge variant="secondary" className="capitalize">{league.format}</Badge>
                    <span className="ml-auto text-xs">by {league.organizer.name}</span>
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
