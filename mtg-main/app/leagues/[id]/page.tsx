'use client';

import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UserAvatar } from '@/components/user-avatar';
import { Trophy, Users, CalendarDays, Shield, Megaphone } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function LeaguePage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const { toast } = useToast();

  const { data: league, isLoading, refetch } = trpc.leagues.get.useQuery({ id });
  const { data: seasons } = trpc.leagues.getSeasons.useQuery({ leagueId: id });

  const joinMut = trpc.leagues.join.useMutation({ onSuccess: () => { toast({ title: 'Joined league!' }); refetch(); } });
  const leaveMut = trpc.leagues.leave.useMutation({ onSuccess: () => { toast({ title: 'Left league' }); refetch(); } });

  if (isLoading) return <div className="container py-8 space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>;
  if (!league) return <div className="container py-8"><p className="text-muted-foreground">League not found.</p></div>;

  const isMember = league.members.some((m: any) => m.userId === session?.user?.id);
  const isOrganizer = league.organizerId === session?.user?.id;

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-3xl font-bold truncate">{league.name}</h1>
            <Badge variant={league.visibility === 'PUBLIC' ? 'default' : 'secondary'}>{league.visibility}</Badge>
          </div>
          {league.description && <p className="text-muted-foreground">{league.description}</p>}
          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{league._count.members} members</span>
            <span className="capitalize">{league.format} format</span>
            <span>Organizer: {league.organizer.name}</span>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          {!isMember && session && (
            <Button onClick={() => joinMut.mutate({ leagueId: id })} disabled={joinMut.isLoading}>Join League</Button>
          )}
          {isMember && !isOrganizer && (
            <Button variant="outline" onClick={() => leaveMut.mutate({ leagueId: id })} disabled={leaveMut.isLoading}>Leave</Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="seasons">Seasons</TabsTrigger>
          <TabsTrigger value="members">Members ({league._count.members})</TabsTrigger>
          <TabsTrigger value="rules">Rules</TabsTrigger>
          {isOrganizer && <TabsTrigger value="manage">Manage</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {league.announcements.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Megaphone className="h-4 w-4" />Announcements</CardTitle></CardHeader>
              <CardContent className="divide-y">
                {league.announcements.map((a: any) => (
                  <div key={a.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium">{a.title}</span>
                      {a.pinned && <Badge variant="outline" className="text-xs">Pinned</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground">{a.body}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          {seasons && seasons.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Active Season</CardTitle></CardHeader>
              <CardContent>
                {seasons.find((s: any) => s.status === 'ACTIVE') ? (
                  <div>
                    <p className="font-medium">{seasons.find((s: any) => s.status === 'ACTIVE')?.name}</p>
                    <p className="text-sm text-muted-foreground">{seasons.find((s: any) => s.status === 'ACTIVE')?._count.matches} matches played</p>
                  </div>
                ) : <p className="text-muted-foreground text-sm">No active season.</p>}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="seasons" className="space-y-3">
          {seasons?.length === 0 ? (
            <p className="text-muted-foreground text-sm">No seasons yet.</p>
          ) : seasons?.map((s: any) => (
            <Card key={s.id}>
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-sm text-muted-foreground">{s._count.matches} matches · started {new Date(s.startDate).toLocaleDateString()}</p>
                  {s.champion && <p className="text-sm text-yellow-600">🏆 Champion awarded</p>}
                </div>
                <Badge variant={s.status === 'ACTIVE' ? 'default' : 'secondary'}>{s.status}</Badge>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="members" className="space-y-2">
          {league.members.map((m: any) => (
            <Card key={m.id}>
              <CardContent className="flex items-center gap-3 py-3">
                <UserAvatar user={m.user} size="sm" />
                <span className="font-medium">{m.user.name}</span>
                {m.role !== 'member' && <Badge variant="outline" className="capitalize ml-auto">{m.role}</Badge>}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="rules">
          {league.rules ? <div className="prose dark:prose-invert max-w-none"><p className="whitespace-pre-wrap">{league.rules}</p></div> : <p className="text-muted-foreground">No rules specified.</p>}
        </TabsContent>

        {isOrganizer && (
          <TabsContent value="manage" className="space-y-4">
            <Card>
              <CardHeader><CardTitle>Invite Code</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-2">Share this code for players to join a private league:</p>
                <code className="bg-muted px-3 py-1.5 rounded text-sm font-mono">{league.inviteCode ?? 'Not set'}</code>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
