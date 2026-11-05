'use client';

import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';

export default function TournamentPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const { toast } = useToast();
  const { data: t, isLoading, refetch } = trpc.tournaments.get.useQuery({ id });
  const { data: standings } = trpc.tournaments.getStandings.useQuery({ tournamentId: id });

  const register = trpc.tournaments.register.useMutation({ onSuccess: () => { toast({ title: 'Registered!' }); refetch(); } });
  const startRound = trpc.tournaments.startRound.useMutation({ onSuccess: () => { toast({ title: 'Round started!' }); refetch(); } });
  const complete = trpc.tournaments.completeTournament.useMutation({ onSuccess: () => { toast({ title: 'Tournament completed!' }); refetch(); } });

  if (isLoading) return <div className="container py-8 space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>;
  if (!t) return <div className="container py-8 text-muted-foreground">Tournament not found.</div>;

  const isOrganizer = t.organizerId === session?.user?.id;
  const isRegistered = t.players.some((p: any) => p.userId === session?.user?.id);
  const canRegister = !isRegistered && ['UPCOMING', 'REGISTRATION'].includes(t.status);

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{t.name}</h1>
          {t.description && <p className="text-muted-foreground mt-1">{t.description}</p>}
          <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground">
            <Badge>{t.format.replace(/_/g, ' ')}</Badge>
            <Badge variant="outline">{t.status}</Badge>
            <span>{t.players.length} players</span>
            {t.startDate && <span>{new Date(t.startDate).toLocaleDateString()}</span>}
          </div>
        </div>
        <div className="flex gap-2">
          {canRegister && session && (
            <Button onClick={() => register.mutate({ tournamentId: id })} disabled={register.isLoading}>Register</Button>
          )}
          {isOrganizer && t.status === 'IN_PROGRESS' && (
            <Button variant="outline" onClick={() => startRound.mutate({ tournamentId: id })} disabled={startRound.isLoading}>Start Round</Button>
          )}
          {isOrganizer && t.status === 'IN_PROGRESS' && (
            <Button variant="secondary" onClick={() => complete.mutate({ id })} disabled={complete.isLoading}>Complete</Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="rounds">
        <TabsList>
          <TabsTrigger value="rounds">Rounds ({t.rounds.length})</TabsTrigger>
          <TabsTrigger value="standings">Standings</TabsTrigger>
          <TabsTrigger value="players">Players ({t.players.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="rounds" className="space-y-4">
          {t.rounds.length === 0 ? (
            <p className="text-muted-foreground text-sm">{isOrganizer ? 'Start the first round when ready.' : 'No rounds yet.'}</p>
          ) : t.rounds.map((round: any) => (
            <Card key={round.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between">
                  Round {round.roundNumber} <Badge variant="outline">{round.status}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {round.matches.map((m: any) => (
                    <div key={m.id} className="flex items-center gap-3 text-sm">
                      <span className="w-6 text-muted-foreground text-xs">T{m.tableNumber ?? '-'}</span>
                      <span className={m.winnerId === m.player1Id ? 'font-semibold' : ''}>{m.player1Id ?? 'BYE'}</span>
                      <span className="text-muted-foreground">{m.player1Wins} – {m.player2Wins}</span>
                      <span className={m.winnerId === m.player2Id ? 'font-semibold' : ''}>{m.player2Id ?? 'BYE'}</span>
                      {m.isBye && <Badge variant="secondary" className="ml-auto">Bye</Badge>}
                      {!m.isBye && <Badge variant={m.status === 'confirmed' ? 'default' : 'outline'} className="ml-auto">{m.status}</Badge>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="standings">
          {!standings || standings.length === 0 ? (
            <p className="text-muted-foreground text-sm">No standings yet.</p>
          ) : (
            <Card>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-3 w-8">#</th>
                      <th className="p-3">Player</th>
                      <th className="p-3 text-right">Pts</th>
                      <th className="p-3 text-right">W-L-D</th>
                      <th className="p-3 text-right">MWP%</th>
                      <th className="p-3 text-right">GWP%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings.map((s: any, i: number) => (
                      <tr key={s.id} className="border-b last:border-0 hover:bg-muted/50">
                        <td className="p-3 text-muted-foreground">{i + 1}</td>
                        <td className="p-3">{s.userId ?? s.guestName ?? 'Unknown'}</td>
                        <td className="p-3 text-right font-semibold">{s.matchPoints}</td>
                        <td className="p-3 text-right">{s.wins}-{s.losses}-{s.draws}</td>
                        <td className="p-3 text-right">{(s.mwp * 100).toFixed(1)}%</td>
                        <td className="p-3 text-right">{(s.gwp * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="players">
          <div className="grid gap-2 sm:grid-cols-2">
            {t.players.map((p: any) => (
              <Card key={p.id}>
                <CardContent className="py-3 px-4 flex items-center justify-between">
                  <span>{p.userId ?? p.guestName ?? 'Unknown'}</span>
                  {p.dropped && <Badge variant="destructive">Dropped</Badge>}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
