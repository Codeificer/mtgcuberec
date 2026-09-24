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
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft, Plus, AlertTriangle } from 'lucide-react';

export default function AddCardsPage() {
  const params = useParams();
  const router = useRouter();
  const cubeId = params.id as string;
  const { data: authSession } = useSession();
  const [selectedCards, setSelectedCards] = useState<Map<string, any>>(new Map());
  const [addWarning, setAddWarning] = useState<string | null>(null);

  const { data: cube, isLoading: cubeLoading } = trpc.cubes.getById.useQuery({ id: cubeId });
  const { data: existingCards } = trpc.cubes.getCards.useQuery({ id: cubeId });

  const utils = trpc.useUtils();
  const bulkAddCards = trpc.cubes.bulkAddCards.useMutation({
    onSuccess: () => {
      utils.cubes.getCards.invalidate({ id: cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
    },
  });

  const existingCardIds = new Set<string>(existingCards?.map((c: any) => c.scryfallId) || []);

  const handleCardSelect = (card: any) => {
    setSelectedCards((prev) => {
      const newMap = new Map(prev);
      if (newMap.has(card.scryfallId)) {
        newMap.delete(card.scryfallId);
      } else {
        newMap.set(card.scryfallId, card);
      }
      return newMap;
    });
  };

  const handleAddCards = async () => {
    try {
      const result = await bulkAddCards.mutateAsync({
        cubeId: (cube as any).id,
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
      if (result.warning) {
        // Cards were added successfully but the cube is now over its configured size.
        // Stay on the page and show the warning instead of navigating away.
        setAddWarning(result.warning);
        setSelectedCards(new Map());
      } else {
        router.push(`/cubes/${cubeUrl(cube as any)}`);
      }
    } catch (error) {
      // Error will be shown via bulkAddCards.error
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
            <p className="text-muted-foreground">Only the cube owner can add cards.</p>
            <Button onClick={() => router.push(`/cubes/${cubeId}`)} className="mt-4">
              Back to Cube
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Live over-size notice: how many cards the cube will have after this selection.
  const currentCount = (cube as any)._count?.cards ?? 0;
  const configuredSize = (cube as any).size ?? 0;
  const projectedCount = currentCount + selectedCards.size;
  const isOverSize = projectedCount > configuredSize;

  return (
    <div className="container py-8">
      <div className="mb-8">
        <Button variant="ghost" onClick={() => router.push(`/cubes/${cubeId}`)} className="mb-4">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to {(cube as any).name}
        </Button>
        <h1 className="mb-2 text-4xl font-bold">Add Cards</h1>
      </div>

      {/* Post-add over-size warning (cards were saved; cube now exceeds configured size) */}
      {addWarning && (
        <Alert className="mb-6 border-amber-300 bg-amber-50 text-amber-800 [&>svg]:text-amber-600">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{addWarning}</span>
            <div className="flex shrink-0 gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-7 border-amber-400 text-xs text-amber-800 hover:bg-amber-100"
                onClick={() => setAddWarning(null)}
              >
                Add more
              </Button>
              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={() => router.push(`/cubes/${cubeUrl(cube as any)}`)}
              >
                Back to cube
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {selectedCards.size > 0 && (
        <Card className={`mb-6 ${isOverSize ? 'border-amber-300' : ''}`}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Selected Cards</CardTitle>
                <CardDescription>
                  {selectedCards.size} card{selectedCards.size !== 1 ? 's' : ''} selected
                  {' · '}cube will have {projectedCount} / {configuredSize} cards
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setSelectedCards(new Map())}
                  disabled={bulkAddCards.isLoading}
                >
                  Clear All
                </Button>
                <Button
                  onClick={handleAddCards}
                  disabled={bulkAddCards.isLoading}
                  variant={isOverSize ? 'outline' : 'default'}
                  className={isOverSize ? 'border-amber-400 text-amber-800 hover:bg-amber-100' : ''}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {bulkAddCards.isLoading
                    ? 'Adding...'
                    : `Add ${selectedCards.size} Card${selectedCards.size !== 1 ? 's' : ''}`}
                </Button>
              </div>
            </div>
          </CardHeader>
          {isOverSize && (
            <div className="px-6 pb-4">
              <Alert className="border-amber-300 bg-amber-50 text-amber-800 [&>svg]:text-amber-600">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Adding {selectedCards.size} card{selectedCards.size !== 1 ? 's' : ''} will bring
                  your cube to <strong>{projectedCount}</strong> cards, over its configured size of{' '}
                  <strong>{configuredSize}</strong>. You can still add them.
                </AlertDescription>
              </Alert>
            </div>
          )}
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
          <CardDescription>
            Search for cards to add to your cube. Cards already in your cube are hidden.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CardSearch
              onCardSelect={handleCardSelect}
              onAddAll={(cards) => {
                setSelectedCards((prev) => {
                  const newMap = new Map(prev);
                  cards.forEach((card) => newMap.set(card.scryfallId, card));
                  return newMap;
                });
              }}
              selectedCards={new Set(selectedCards.keys())}
              excludeCards={existingCardIds}
              importTarget={{
                cubeDbId: (cube as any).id,
                cubeName: (cube as any).name,
                cubeSlug: cubeUrl(cube as any),
              }}
            />
        </CardContent>
      </Card>

      {bulkAddCards.error && (
        <Card className="mt-6 border-destructive">
          <CardContent className="py-4">
            <p className="text-destructive">{bulkAddCards.error.message}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
