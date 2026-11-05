'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { cubeUrl } from '@/lib/utils';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CardSearch } from '@/components/card-search';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

// Token filter preset: show token type with includeTokens on
const TOKEN_FILTERS = { types: ['Token'], includeTokens: true };

export default function AddTokensPage() {
  const params = useParams();
  const router = useRouter();
  const cubeId = params.id as string;
  const { data: authSession } = useSession();
  const { toast } = useToast();

  const [selectedCards, setSelectedCards] = useState<Map<string, any>>(new Map());
  const [isAdding, setIsAdding] = useState(false);

  const { data: cube, isLoading: cubeLoading } = trpc.cubes.getById.useQuery({ id: cubeId });
  const { data: existingTokens } = trpc.cubes.getTokens.useQuery({ cubeId });

  const utils = trpc.useUtils();
  const addToken = trpc.cubes.addToken.useMutation();

  const existingTokenIds = new Set<string>((existingTokens ?? []).map((t: any) => t.scryfallId));

  const handleCardSelect = (card: any) => {
    setSelectedCards((prev) => {
      const next = new Map(prev);
      if (next.has(card.scryfallId)) {
        next.delete(card.scryfallId);
      } else {
        next.set(card.scryfallId, card);
      }
      return next;
    });
  };

  const handleAddTokens = async () => {
    if (selectedCards.size === 0) return;
    setIsAdding(true);
    try {
      // Add each token sequentially (addToken fetches Scryfall data server-side)
      for (const card of selectedCards.values()) {
        await addToken.mutateAsync({ cubeId, scryfallId: card.scryfallId });
      }
      await utils.cubes.getTokens.invalidate({ cubeId });
      toast({ title: `${selectedCards.size} token${selectedCards.size !== 1 ? 's' : ''} added` });
      router.push(`/cubes/${cubeUrl(cube as any)}?tab=tokens`);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setIsAdding(false);
    }
  };

  if (cubeLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-4 h-12 w-3/4" />
        <Skeleton className="mb-8 h-6 w-1/2" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {[...Array(12)].map((_, i) => (
            <Skeleton key={i} className="aspect-[5/7]" />
          ))}
        </div>
      </div>
    );
  }

  if (!cube) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">Cube not found</p>
            <Button onClick={() => router.push('/cubes')} className="mt-4">
              Back to Cubes
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isOwner = (cube as any).ownerId === authSession?.user?.id;
  if (!isOwner) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">Only the cube owner can manage tokens.</p>
            <Button onClick={() => router.push(`/cubes/${cubeId}`)} className="mt-4">
              Back to Cube
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container py-8">
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="mb-8">
        <Button
          variant="ghost"
          onClick={() => router.push(`/cubes/${cubeUrl(cube as any)}?tab=tokens`)}
          className="mb-4"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to {(cube as any).name}
        </Button>
        <h1 className="mb-2 text-4xl font-bold">Add Tokens</h1>
        <p className="text-muted-foreground">
          Search and select token cards to track for this cube. Filters are pre-set to tokens only.
        </p>
      </div>

      {/* ── Selected tokens staging area ───────────────────────────── */}
      {selectedCards.size > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Selected Tokens</CardTitle>
                <CardDescription>
                  {selectedCards.size} token{selectedCards.size !== 1 ? 's' : ''} selected
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setSelectedCards(new Map())}
                  disabled={isAdding}
                >
                  Clear All
                </Button>
                <Button onClick={handleAddTokens} disabled={isAdding}>
                  <Plus className="mr-2 h-4 w-4" />
                  {isAdding
                    ? 'Adding…'
                    : `Add ${selectedCards.size} Token${selectedCards.size !== 1 ? 's' : ''}`}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {Array.from(selectedCards.values()).map((card) => (
                <Badge
                  key={card.scryfallId}
                  variant="secondary"
                  className="cursor-pointer hover:bg-destructive hover:text-destructive-foreground"
                  onClick={() => handleCardSelect(card)}
                >
                  {card.name} ✕
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Card search (tokens-only preset) ───────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Search Tokens</CardTitle>
          <CardDescription>
            Filtered to token cards by default. Tokens already in this cube are hidden.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CardSearch
            onCardSelect={handleCardSelect}
            onAddAll={(cards) => {
              setSelectedCards((prev) => {
                const next = new Map(prev);
                cards.forEach((card) => next.set(card.scryfallId, card));
                return next;
              });
            }}
            selectedCards={new Set(selectedCards.keys())}
            excludeCards={existingTokenIds}
            initialFilters={TOKEN_FILTERS}
          />
        </CardContent>
      </Card>
    </div>
  );
}
