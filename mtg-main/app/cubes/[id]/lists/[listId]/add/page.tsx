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

export default function AddCardsToListPage() {
  const params = useParams();
  const router = useRouter();
  const cubeId = params.id as string;
  const listId = params.listId as string;
  const { data: authSession } = useSession();
  const { toast } = useToast();

  const [selectedCards, setSelectedCards] = useState<Map<string, any>>(new Map());
  const [isAdding, setIsAdding] = useState(false);

  const { data: cube, isLoading: cubeLoading } = trpc.cubes.getById.useQuery({ id: cubeId });
  const { data: lists } = trpc.cubeLists.getLists.useQuery({ cubeId });
  const { data: listCards } = trpc.cubeLists.getListCards.useQuery({ listId });

  const utils = trpc.useUtils();
  const addCardToList = trpc.cubeLists.addCardToList.useMutation();

  const list = lists?.find((l: any) => l.id === listId);
  const existingCardIds = new Set<string>((listCards ?? []).map((c: any) => c.scryfallId));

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

  const handleAddCards = async () => {
    if (selectedCards.size === 0) return;
    setIsAdding(true);
    try {
      for (const card of selectedCards.values()) {
        await addCardToList.mutateAsync({ listId, cubeId, scryfallId: card.scryfallId });
      }
      await utils.cubeLists.getListCards.invalidate({ listId });
      toast({
        title: `${selectedCards.size} card${selectedCards.size !== 1 ? 's' : ''} added to "${list?.name}"`,
      });
      router.push(`/cubes/${cubeUrl(cube as any) || cubeId}?tab=list-${listId}`);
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
            <p className="text-muted-foreground">Only the cube owner can manage lists.</p>
            <Button onClick={() => router.push(`/cubes/${cubeId}`)} className="mt-4">
              Back to Cube
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const backHref = `/cubes/${cubeUrl(cube as any) || cubeId}?tab=list-${listId}`;

  return (
    <div className="container py-8">
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="mb-8">
        <Button variant="ghost" onClick={() => router.push(backHref)} className="mb-4">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to {list?.name ?? (cube as any).name}
        </Button>
        <h1 className="mb-2 text-4xl font-bold">Add Cards to "{list?.name}"</h1>
      </div>

      {/* ── Staged selection ────────────────────────────────────────── */}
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
                  disabled={isAdding}
                >
                  Clear All
                </Button>
                <Button onClick={handleAddCards} disabled={isAdding}>
                  <Plus className="mr-2 h-4 w-4" />
                  {isAdding
                    ? 'Adding…'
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

      {/* ── Card search ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Search Cards</CardTitle>
          <CardDescription>Cards already in this list are hidden.</CardDescription>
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
            excludeCards={existingCardIds}
          />
        </CardContent>
      </Card>
    </div>
  );
}
