'use client';

import { useState } from 'react';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Bot, User, Layers, Calendar, Trash2, Star, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { DeckReplacer } from '@/components/deck-replacer';

const COLOR_LABELS: Record<string, string> = { W: 'W', U: 'U', B: 'B', R: 'R', G: 'G' };

type Filter = 'all' | 'human' | 'ai';

function parseScore(notes: string | null | undefined): number | null {
  if (!notes) return null;
  const matches = [...notes.matchAll(/:\s*(\d+)\/\d+/g)];
  if (!matches.length) return null;
  return matches.reduce((sum, m) => sum + parseInt(m[1]!), 0);
}

export default function SavedDecksPage() {
  const { toast } = useToast();
  const [filter, setFilter] = useState<Filter>('all');
  const [replacementDeck, setReplacementDeck] = useState<any | null>(null);

  const { data: decks, isLoading } = trpc.users.getSavedDecks.useQuery();
  const utils = trpc.useContext();

  const deleteDeck = trpc.users.deleteDeck.useMutation({
    onSuccess: () => {
      utils.users.getSavedDecks.invalidate();
      toast({ title: 'Deck Deleted' });
    },
    onError: (error: any) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // getSavedDecks returns all decks owned by the user (including AI decks linked to their sessions).
  // Determine AI vs human by whether the deck has an archetype that matches a deck-strategy name.
  // More reliably: check participant relation — but since getSavedDecks doesn't include participant,
  // we use the name pattern "AI Seat X —" as the signal for AI decks.
  const filteredDecks = (decks ?? []).filter((deck: any) => {
    if (filter === 'all') return true;
    const isAI = /^AI Seat \d+/.test(deck.name ?? '');
    return filter === 'ai' ? isAI : !isAI;
  });

  if (isLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-6 h-10 w-64" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container py-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="mb-2 text-4xl font-bold">Saved Decks</h1>
          <p className="text-muted-foreground">Your collection of draft decks</p>
        </div>

        {/* Filter toggle */}
        <div className="flex self-end overflow-hidden rounded-md border">
          {(['all', 'human', 'ai'] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                filter === f ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
              }`}
            >
              {f === 'ai' && <Bot className="h-3.5 w-3.5" />}
              {f === 'human' && <User className="h-3.5 w-3.5" />}
              {f === 'all' ? 'All' : f === 'ai' ? 'AI' : 'Human'}
            </button>
          ))}
        </div>
      </div>

      {filteredDecks.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredDecks.map((deck: any) => {
            const isAI = /^AI Seat \d+/.test(deck.name ?? '');
            const score = parseScore(deck.notes);
            const mainCount = Array.isArray(deck.mainboard)
              ? (deck.mainboard as any[]).reduce((s: number, c: any) => s + (c.quantity ?? 1), 0)
              : 0;
            return (
              <Card key={deck.id} className="transition-shadow hover:shadow-lg">
                <CardHeader>
                  <div className="flex items-start gap-2">
                    {isAI ? (
                      <Bot className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <User className="mt-1 h-4 w-4 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <CardTitle className="line-clamp-1">{deck.name}</CardTitle>
                      <CardDescription className="mt-0.5 line-clamp-2">
                        {deck.description ||
                          (deck.notes ? deck.notes.slice(0, 80) + '…' : 'No description')}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {/* Colors + archetype */}
                    <div className="flex flex-wrap gap-1.5">
                      {(deck.colors ?? []).map((c: string) => (
                        <Badge key={c} variant="outline" className="px-1.5 text-xs">
                          {COLOR_LABELS[c] ?? c}
                        </Badge>
                      ))}
                      {deck.archetype && (
                        <Badge variant="secondary" className="text-xs">
                          {deck.archetype}
                        </Badge>
                      )}
                    </div>

                    {/* Stats row */}
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Layers className="h-3.5 w-3.5" />
                        {mainCount} cards
                      </span>
                      {score !== null && (
                        <span className="flex items-center gap-1">
                          <Star className="h-3.5 w-3.5" />
                          {score}/100
                        </span>
                      )}
                      <span className="ml-auto flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(deck.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 pt-1">
                      <Button asChild variant="outline" className="flex-1">
                        <Link href={`/decks/${deck.id}`}>View Deck</Link>
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        title="Find automatic replacements"
                        onClick={() => setReplacementDeck(deck)}
                      >
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                      {!isAI && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (confirm('Delete this deck?')) deleteDeck.mutate({ id: deck.id });
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Layers className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">
              {filter === 'all'
                ? 'No Saved Decks'
                : filter === 'ai'
                  ? 'No AI Decks'
                  : 'No Human Decks'}
            </h3>
            <p className="mb-4 text-muted-foreground">
              {filter === 'all'
                ? 'Save decks from your draft sessions to view them here'
                : `No ${filter} decks found`}
            </p>
            {filter !== 'ai' && (
              <Button asChild>
                <Link href="/drafts">Start Drafting</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {replacementDeck && (
        <DeckReplacer
          deckId={replacementDeck.id}
          deckName={replacementDeck.name}
          open
          onClose={() => setReplacementDeck(null)}
        />
      )}
    </div>
  );
}
