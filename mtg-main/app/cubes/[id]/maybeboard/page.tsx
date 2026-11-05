'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Plus, Trash2, ArrowRight, Search, Filter, SortAsc } from 'lucide-react';
import { MTGCard } from '@/components/mtg-card';

export default function MaybeboardPage() {
  const params = useParams();
  const router = useRouter();
  const cubeId = params.id as string;
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const { data: authSession } = useSession();

  const utils = trpc.useUtils();
  const { data: cube, isLoading: cubeLoading } = trpc.cubes.getById.useQuery({ id: cubeId });
  const { data: maybeboard, isLoading: maybeboardLoading } = trpc.cubes.getMaybeboard.useQuery({
    cubeId,
  });

  const removeFromMaybeboard = trpc.cubes.removeFromMaybeboard.useMutation({
    onSuccess: () => {
      utils.cubes.getMaybeboard.invalidate({ cubeId });
      toast({ title: 'Success', description: 'Card removed from maybeboard' });
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const moveToMainboard = trpc.cubes.moveToMainboard.useMutation({
    onSuccess: () => {
      utils.cubes.getMaybeboard.invalidate({ cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
      utils.cubes.getCards.invalidate({ id: cubeId });
      toast({ title: 'Success', description: 'Card moved to cube' });
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const isActualOwner = !!(cube as any)?.ownerId && (cube as any).ownerId === authSession?.user?.id;

  const filteredCards =
    maybeboard?.filter((card) => card.name.toLowerCase().includes(searchQuery.toLowerCase())) ?? [];

  if (cubeLoading || maybeboardLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-6 h-10 w-64" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-96" />
          ))}
        </div>
      </div>
    );
  }

  if (!cube) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">Cube not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container py-8">
      {/* Header */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="mb-2 text-4xl font-bold">{cube.name} — Maybeboard</h1>
          <p className="text-muted-foreground">Cards being considered for inclusion in the cube</p>
        </div>
        {isActualOwner && (
          <Button onClick={() => router.push(`/cubes/${cubeId}/maybeboard/add`)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Cards
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Total Cards</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{maybeboard?.length ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">High Priority</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {maybeboard?.filter((c) => c.priority === 2).length ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Medium Priority</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {maybeboard?.filter((c) => c.priority === 1).length ?? 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="mb-6 flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search maybeboard..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button variant="outline" size="icon">
          <Filter className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="icon">
          <SortAsc className="h-4 w-4" />
        </Button>
      </div>

      {/* Cards Grid */}
      {filteredCards.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {filteredCards.map((card) => (
            <div key={card.id} className="group relative">
              <MTGCard
                name={card.name}
                imageUrl={card.imageUrl || ''}
                manaCost={card.manaCost || ''}
                type={card.type}
                colors={card.colors}
                rarity={card.rarity}
                oracleText={card.oracleText || undefined}
                showDetails={true}
              />

              {/* Priority Badge */}
              <div className="absolute right-2 top-2">
                {card.priority === 2 && <Badge variant="destructive">High</Badge>}
                {card.priority === 1 && <Badge>Medium</Badge>}
                {card.priority === 0 && <Badge variant="outline">Low</Badge>}
              </div>

              {/* Hover actions */}
              {isActualOwner && (
                <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                  <Button
                    size="sm"
                    onClick={() => moveToMainboard.mutate({ cubeId, scryfallId: card.scryfallId })}
                    disabled={moveToMainboard.isLoading}
                  >
                    <ArrowRight className="mr-1 h-4 w-4" />
                    Move to Cube
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() =>
                      removeFromMaybeboard.mutate({ cubeId, scryfallId: card.scryfallId })
                    }
                    disabled={removeFromMaybeboard.isLoading}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}

              {card.notes && (
                <div className="mt-2 rounded-lg bg-secondary p-2">
                  <p className="line-clamp-2 text-xs text-muted-foreground">{card.notes}</p>
                </div>
              )}
              {card.reason && (
                <div className="mt-1">
                  <Badge variant="outline" className="text-xs">
                    {card.reason}
                  </Badge>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Plus className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No cards in maybeboard</h3>
            <p className="mb-4 text-muted-foreground">
              {searchQuery
                ? 'No cards match your search'
                : "Add cards you're considering for your cube"}
            </p>
            {!searchQuery && isActualOwner && (
              <Button onClick={() => router.push(`/cubes/${cubeId}/maybeboard/add`)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Cards
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
