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

export default function AddToMaybeboardPage() {
  const params = useParams();
  const router = useRouter();
  const cubeId = params.id as string;
  const { data: authSession } = useSession();
  const [selectedCards, setSelectedCards] = useState<Map<string, any>>(new Map());

  const { data: cube, isLoading: cubeLoading } = trpc.cubes.getById.useQuery({ id: cubeId });
  const { data: existingCards } = trpc.cubes.getMaybeboard.useQuery({ cubeId });

  const bulkAdd = trpc.cubes.bulkAddToMaybeboard.useMutation();

  // Cards already on the maybeboard — exclude from search results
  const existingIds = new Set<string>(existingCards?.map((c: any) => c.scryfallId) ?? []);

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

  const handleAdd = async () => {
    try {
      await bulkAdd.mutateAsync({
        cubeId,
        cards: Array.from(selectedCards.values()).map((card) => ({
          scryfallId: card.scryfallId,
          name: card.name,
          manaCost: card.manaCost ?? null,
          cmc: card.cmc,
          colors: card.colors,
          colorIdentity: card.colorIdentity,
          type: card.type,
          rarity: card.rarity,
          set: card.set,
          collectorNumber: card.collectorNumber,
          imageUrl: card.imageUrl ?? null,
        })),
      });
      router.push(`/cubes/${cubeId}?tab=maybeboard`);
    } catch {
      // error shown via bulkAdd.error below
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
            <p className="text-muted-foreground">
              Only the cube owner can add cards to the maybeboard.
            </p>
            <Button onClick={() => router.push(`/cubes/${cubeId}?tab=maybeboard`)} className="mt-4">
              Back to Maybeboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container py-8">
      <div className="mb-8">
        <Button
          variant="ghost"
          onClick={() => router.push(`/cubes/${cubeId}?tab=maybeboard`)}
          className="mb-4"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Maybeboard
        </Button>
        <h1 className="mb-2 text-4xl font-bold">Add to Maybeboard</h1>
      </div>

      {selectedCards.size > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Selected Cards</CardTitle>
                <CardDescription>
                  {selectedCards.size} card{selectedCards.size !== 1 ? 's' : ''} selected
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setSelectedCards(new Map())}
                  disabled={bulkAdd.isLoading}
                >
                  Clear All
                </Button>
                <Button onClick={handleAdd} disabled={bulkAdd.isLoading}>
                  <Plus className="mr-2 h-4 w-4" />
                  {bulkAdd.isLoading
                    ? 'Adding...'
                    : `Add ${selectedCards.size} Card${selectedCards.size !== 1 ? 's' : ''}`}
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

      <Card>
        <CardHeader>
          <CardTitle>Search Cards</CardTitle>
          <CardDescription>Cards already on the maybeboard are hidden.</CardDescription>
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
            excludeCards={existingIds}
          />
        </CardContent>
      </Card>

      {bulkAdd.error && (
        <Card className="mt-6 border-destructive">
          <CardContent className="py-4">
            <p className="text-destructive">{bulkAdd.error.message}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
