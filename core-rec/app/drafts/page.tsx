'use client';

import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Play, Users, Clock, Trophy, Trash2, Globe, Lock } from 'lucide-react';
import { AdSlot } from '@/components/ad-slot';

export default function DraftsPage() {
  const utils = trpc.useUtils();
  const { toast } = useToast();

  const { data: activeSessions, isLoading: activeLoading } =
    trpc.drafts.getActiveSessions.useQuery();
  const { data: completedSessions, isLoading: completedLoading } =
    trpc.drafts.getCompletedSessions.useQuery();

  const deleteDraft = trpc.drafts.delete.useMutation({
    onSuccess: () => {
      utils.drafts.getActiveSessions.invalidate();
      utils.drafts.getCompletedSessions.invalidate();
      toast({ title: 'Draft deleted' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const setVisibility = trpc.drafts.setVisibility.useMutation({
    onSuccess: (data) => {
      utils.drafts.getCompletedSessions.invalidate();
      toast({ title: data.isPublic ? 'Draft is now public' : 'Draft is now private' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  if (activeLoading || completedLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-6 h-10 w-64" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="mb-2 text-4xl font-bold">Draft Sessions</h1>
        <p className="text-muted-foreground">
          Continue an existing session or start a new draft from a cube page
        </p>
      </div>

      {/* Drafts footer ad slot */}
      <AdSlot slotKey="drafts_footer" className="mb-8" adClassName="overflow-hidden rounded-lg" />

      {/* Active Sessions */}
      <div className="mb-12">
        <h2 className="mb-4 text-2xl font-bold">Active Sessions</h2>
        {activeSessions && activeSessions.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {activeSessions.map((session: any) => (
              <Card key={session.id} className="transition-shadow hover:shadow-lg">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="line-clamp-1">{session.cube.name}</CardTitle>
                      <CardDescription className="mt-1">
                        {session.cube.format} • {session.cube.size} cards
                      </CardDescription>
                    </div>
                    <Badge variant="default" className="ml-2 shrink-0">
                      Active
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Users className="h-4 w-4" />
                      <span>{session.participants?.length || 0} players</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      <span>Started {new Date(session.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button asChild className="flex-1">
                        <Link href={`/drafts/${session.id}`}>
                          <Play className="mr-2 h-4 w-4" />
                          Continue
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        disabled={deleteDraft.isLoading}
                        onClick={() => {
                          if (confirm('Delete this draft? This cannot be undone.')) {
                            deleteDraft.mutate({ id: session.id });
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <Play className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
              <h3 className="mb-2 text-lg font-semibold">No active drafts</h3>
              <p className="text-muted-foreground">Start a draft from any cube page</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Completed Sessions */}
      <div>
        <h2 className="mb-4 text-2xl font-bold">Completed Sessions</h2>
        {completedSessions && completedSessions.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {completedSessions.map((session: any) => (
              <Card key={session.id} className="transition-shadow hover:shadow-lg">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="line-clamp-1">{session.cube.name}</CardTitle>
                      <CardDescription className="mt-1">
                        {session.cube.format} • {session.cube.size} cards
                      </CardDescription>
                    </div>
                    <div className="ml-2 flex shrink-0 items-center gap-1">
                      <Badge variant="secondary">Done</Badge>
                      {session.isPublic ? (
                        <Globe className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Lock className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Users className="h-4 w-4" />
                      <span>{session.participants?.length || 0} players</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Trophy className="h-4 w-4" />
                      <span>Completed {new Date(session.completedAt).toLocaleDateString()}</span>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button asChild variant="outline" className="flex-1">
                        <Link href={`/drafts/${session.id}/results`}>View Results</Link>
                      </Button>
                      {/* Visibility toggle */}
                      <Button
                        variant="outline"
                        size="icon"
                        title={session.isPublic ? 'Make private' : 'Make public'}
                        disabled={setVisibility.isLoading}
                        onClick={() =>
                          setVisibility.mutate({ id: session.id, isPublic: !session.isPublic })
                        }
                      >
                        {session.isPublic ? (
                          <Lock className="h-4 w-4" />
                        ) : (
                          <Globe className="h-4 w-4" />
                        )}
                      </Button>
                      {/* Delete */}
                      <Button
                        variant="outline"
                        size="icon"
                        disabled={deleteDraft.isLoading}
                        onClick={() => {
                          if (confirm('Delete this draft? This cannot be undone.')) {
                            deleteDraft.mutate({ id: session.id });
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <Trophy className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
              <p className="text-muted-foreground">No completed drafts yet</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
