'use client';

import Link from 'next/link';
import { cubeUrl, markdownToPlainText } from '@/lib/utils';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Heart, ExternalLink, Layers, Trash2 } from 'lucide-react';

export default function FavoritesPage() {
  const { data: favorites, isLoading } = trpc.cubes.getFavorites.useQuery();
  const utils = trpc.useContext();

  const toggleFavorite = trpc.cubes.toggleFavorite.useMutation({
    onSuccess: () => {
      utils.cubes.getFavorites.invalidate();
    },
  });

  const handleRemove = (cubeId: string) => {
    if (confirm('Remove this cube from favorites?')) {
      toggleFavorite.mutate({ id: cubeId });
    }
  };

  if (isLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-6 h-12 w-64" />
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
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold">Favorite Cubes</h1>
        <p className="text-muted-foreground">Cubes you've bookmarked for quick access</p>
      </div>

      {favorites && favorites.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {favorites.map((cube: any) => (
            <Card key={cube.id} className="transition-shadow hover:shadow-lg">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="line-clamp-1">{cube.name}</CardTitle>
                    <CardDescription className="line-clamp-2">
                      {markdownToPlainText(cube.description) || 'No description'}
                    </CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemove(cube.id)}
                    disabled={toggleFavorite.isLoading}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Badge>{cube.format}</Badge>
                    <Badge variant="outline">{cube.powerLevel}</Badge>
                    <Badge variant="outline">
                      <Layers className="mr-1 h-3 w-3" />
                      {cube.size} cards
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">by {cube.owner.name}</span>
                    <span className="text-muted-foreground">
                      {cube._count?.followers || 0} followers
                    </span>
                  </div>

                  <Button asChild className="w-full">
                    <Link href={`/cubes/${cubeUrl(cube)}`}>
                      <ExternalLink className="mr-2 h-4 w-4" />
                      View Cube
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Heart className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="mb-4 text-muted-foreground">No favorite cubes yet</p>
            <p className="mb-6 text-sm text-muted-foreground">
              Browse cubes and click the heart icon to add them to your favorites
            </p>
            <Button asChild>
              <Link href="/discover">
                <Layers className="mr-2 h-4 w-4" />
                Discover Cubes
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
