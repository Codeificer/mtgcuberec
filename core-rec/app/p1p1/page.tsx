'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import {
  Calendar,
  Sparkles,
  TrendingUp,
  Vote,
  MessageSquare,
  CheckCircle2,
  Box,
  Flame,
  ArrowRight,
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';

export default function DailyP1P1HubPage() {
  const { data: session } = useSession();
  const { toast } = useToast();

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [rationale, setRationale] = useState('');
  const [hasVoted, setHasVoted] = useState(false);

  // Queries
  const { data: dailyData, isLoading: dailyLoading, refetch: refetchDaily } = trpc.p1p1.getDaily.useQuery({});
  const { data: recentCommunityPacks, isLoading: recentLoading } = trpc.p1p1.listRecent.useQuery({
    limit: 20,
  });

  const castVote = trpc.p1p1.vote.useMutation({
    onSuccess: () => {
      setHasVoted(true);
      refetchDaily();
      toast({ title: 'Daily P1P1 vote locked in!', description: 'Thanks for participating in today’s community pick!' });
    },
    onError: (err) => {
      toast({ title: 'Vote failed', description: err.message, variant: 'destructive' });
    },
  });

  const handleSelectCard = (card: any) => {
    if (hasVoted) return;
    setSelectedCardId(card.scryfallId);
  };

  const handleVoteSubmit = () => {
    if (!dailyData || !selectedCardId) return;
    const selectedCard = dailyData.cards.find((c: any) => c.scryfallId === selectedCardId);
    if (!selectedCard) return;

    castVote.mutate({
      packId: dailyData.id,
      scryfallId: selectedCard.scryfallId,
      cardName: selectedCard.name,
      rationale: rationale || undefined,
    });
  };

  return (
    <div className="container max-w-7xl py-8 space-y-8">
      {/* ── Page Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge className="bg-amber-500 hover:bg-amber-600 gap-1 text-white">
              <Calendar className="h-3.5 w-3.5" />
              Daily Challenge
            </Badge>
            <span className="text-sm font-medium text-muted-foreground">
              {format(new Date(), 'EEEE, MMMM do, yyyy')}
            </span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">Daily Pack 1, Pick 1</h1>
          <p className="text-muted-foreground mt-1">
            One pack every day from a community-featured cube. Vote for your top first pick and see how the global cube community ranks the pack!
          </p>
        </div>
      </div>

      <Separator />

      {/* ── Daily P1P1 Hero Section ── */}
      {dailyLoading ? (
        <Card className="p-8">
          <div className="space-y-4">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-96" />
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 mt-6">
              {[...Array(15)].map((_, i) => (
                <Skeleton key={i} className="aspect-[5/7] rounded-lg" />
              ))}
            </div>
          </div>
        </Card>
      ) : !dailyData ? (
        <Card className="p-12 text-center border-dashed">
          <Sparkles className="h-12 w-12 mx-auto mb-3 text-muted-foreground/40" />
          <h3 className="text-lg font-semibold">No Daily Pack available today yet</h3>
          <p className="text-sm text-muted-foreground mt-1">Check back soon or explore cubes in the community!</p>
          <Button asChild className="mt-4">
            <Link href="/cubes">Browse Cubes</Link>
          </Button>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Cube Banner */}
          <Card className="bg-gradient-to-r from-card to-accent/30 border-primary/20">
            <CardContent className="p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Today's Featured Cube
                </div>
                <h2 className="text-2xl font-bold mt-0.5">{dailyData.cube?.name}</h2>
                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-3">
                  <span>{dailyData.cube?.size} Cards</span>
                  <span>·</span>
                  <span>{dailyData.totalVotes} Community Vote{dailyData.totalVotes !== 1 ? 's' : ''}</span>
                </div>
              </div>

              {dailyData.cube && (
                <Button variant="outline" asChild className="gap-1.5">
                  <Link href={`/cubes/${dailyData.cube.id}`}>
                    <Box className="h-4 w-4" />
                    View Cube Details
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Cards Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500" />
                The Pack (15 Cards)
              </h3>
              {hasVoted && (
                <Badge variant="secondary" className="bg-green-100 text-green-800 gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Your vote is recorded
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {dailyData.cards.map((card: any) => {
                const isSelected = selectedCardId === card.scryfallId;
                const stat = dailyData.stats.find((s: any) => s.scryfallId === card.scryfallId);
                const pct = stat ? stat.percentage : 0;
                const votes = stat ? stat.votes : 0;

                return (
                  <div
                    key={card.scryfallId}
                    onClick={() => handleSelectCard(card)}
                    className={`group relative rounded-xl border-2 transition overflow-hidden cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-primary ring-2 ring-primary shadow-lg'
                        : 'border-transparent hover:border-primary/50'
                    }`}
                  >
                    {card.imageUrl ? (
                      <img
                        src={card.imageUrl}
                        alt={card.name}
                        className="aspect-[5/7] w-full rounded-lg object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="aspect-[5/7] w-full bg-muted rounded-lg flex items-center justify-center text-center p-2 text-xs font-semibold">
                        {card.name}
                      </div>
                    )}

                    {/* Vote consensus display */}
                    {hasVoted && (
                      <div className="mt-1 bg-background/90 p-1.5 rounded text-center border text-xs shadow-sm">
                        <div className="font-bold text-primary">{pct}%</div>
                        <div className="text-[10px] text-muted-foreground">{votes} pick{votes !== 1 ? 's' : ''}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Voting Action or Results BreakDown */}
          {!hasVoted ? (
            <Card className="border-primary/40 bg-primary/5">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Vote className="h-4 w-4 text-primary" />
                  Submit Your Pick for Today's P1P1
                </CardTitle>
                <CardDescription>
                  {selectedCardId
                    ? `Selected Pick: ${dailyData.cards.find((c: any) => c.scryfallId === selectedCardId)?.name}`
                    : 'Click any card in the pack above to cast your daily vote.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Your reasoning / draft plan (optional):
                  </label>
                  <Textarea
                    placeholder="Why this card? e.g. Sets up mono-red, most flexible piece, premier removal…"
                    value={rationale}
                    onChange={(e) => setRationale(e.target.value)}
                    rows={2}
                  />
                </div>
                <Button
                  onClick={handleVoteSubmit}
                  disabled={!selectedCardId || castVote.isLoading}
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  {castVote.isLoading ? 'Submitting…' : 'Vote Now'}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Vote Consensus list */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-green-600" />
                    Today's Community Vote Breakdown
                  </CardTitle>
                  <CardDescription>Consensus across {dailyData.totalVotes} total drafters</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {dailyData.stats
                    .sort((a: any, b: any) => b.votes - a.votes)
                    .map((s: any, idx: number) => (
                      <div key={s.scryfallId} className="flex items-center justify-between text-sm py-1.5 border-b last:border-0">
                        <div className="flex items-center gap-2 truncate">
                          <span className="text-xs font-semibold text-muted-foreground w-4">{idx + 1}.</span>
                          <span className="font-medium truncate">{s.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-muted-foreground">{s.votes} votes</span>
                          <Badge variant={idx === 0 ? 'default' : 'secondary'} className="text-xs">
                            {s.percentage}%
                          </Badge>
                        </div>
                      </div>
                    ))}
                </CardContent>
              </Card>

              {/* Discussion & Rationales */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    Community Rationales
                  </CardTitle>
                  <CardDescription>What drafters are thinking about today's pack</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 max-h-[380px] overflow-y-auto">
                  {dailyData.recentVotes.filter((v: any) => v.rationale).length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-6">No rationales submitted yet today.</p>
                  ) : (
                    dailyData.recentVotes
                      .filter((v: any) => v.rationale)
                      .map((v: any) => (
                        <div key={v.id} className="p-3 rounded-md bg-muted/40 border text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-primary">{v.cardName}</span>
                            <span className="text-muted-foreground text-[10px]">
                              {v.user?.name ?? 'Guest'} · {formatDistanceToNow(new Date(v.createdAt), { addSuffix: true })}
                            </span>
                          </div>
                          <p className="text-foreground/90 leading-relaxed">{v.rationale}</p>
                        </div>
                      ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* ── Community P1P1 Packs Grid ── */}
      <div className="space-y-4 pt-6">
        <div>
          <h3 className="text-xl font-bold flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-500" />
            Recent Community Packs
          </h3>
          <p className="text-xs text-muted-foreground">Practice drafting other community-generated booster packs</p>
        </div>

        {recentLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-lg" />
            ))}
          </div>
        ) : recentCommunityPacks && recentCommunityPacks.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {recentCommunityPacks.map((pack: any) => (
              <Card key={pack.id} className="hover:border-primary/50 transition">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="truncate">
                      <div className="font-semibold text-sm truncate">{pack.cube?.name}</div>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(pack.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                    {pack.isDaily && <Badge variant="secondary" className="text-[10px]">Daily</Badge>}
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs text-muted-foreground">{pack.totalVotes} votes</span>
                    <Button size="sm" variant="outline" asChild className="h-7 text-xs gap-1">
                      <Link href={`/cubes/${pack.cube?.id}/p1p1`}>
                        Open Pack
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
