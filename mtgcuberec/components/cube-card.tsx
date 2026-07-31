'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { cubeUrl, markdownToPlainText } from '@/lib/utils';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Heart, Users } from 'lucide-react';

interface CubeCardProps {
  cube: {
    id: string;
    slug?: string | null;
    name: string;
    description?: string | null;
    coverImage?: string | null;
    format: string;
    powerLevel: string;
    size: number;
    owner?: { id?: string | null; name?: string | null; slug?: string | null } | null;
    _count?: { favorites?: number; cards?: number } | null;
  };
  /**
   * 'condensed' — fixed-height tile; cover image fills the card as background
   *               with a dark gradient overlay; text sits on top.
   * 'expanded'  — stacked layout (default); image banner above the text content,
   *               slightly taller than before.
   */
  variant?: 'condensed' | 'expanded';
}

export function CubeCard({ cube, variant = 'expanded' }: CubeCardProps) {
  const [count, setCount] = useState(cube._count?.favorites ?? 0);
  const [liked, setLiked] = useState(false);

  const { data: favData } = trpc.cubes.isFavorited.useQuery({ id: cube.id }, { retry: false });

  useEffect(() => {
    if (favData !== undefined) setLiked(favData.favorited);
  }, [favData]);

  const toggleFavorite = trpc.cubes.toggleFavorite.useMutation({
    onSuccess: (result) => {
      // Only sync the liked boolean from the server — count was already updated
      // optimistically in handleHeart so we must not increment/decrement again.
      setLiked(result.favorited);
    },
  });

  function handleHeart(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (toggleFavorite.isLoading) return;
    const prevLiked = liked;
    const prevCount = count;
    setLiked(!prevLiked);
    setCount(prevLiked ? prevCount - 1 : prevCount + 1);
    toggleFavorite.mutate(
      { id: cube.id },
      {
        onError: () => {
          setLiked(prevLiked);
          setCount(prevCount);
        },
      }
    );
  }

  // ── Condensed: image fills card as background ───────────────────────────────
  if (variant === 'condensed') {
    const cubeHref = `/cubes/${cubeUrl(cube)}`;
    return (
      <Card className="group relative flex h-52 flex-col justify-end overflow-hidden transition-shadow hover:shadow-lg">
        {/* Invisible full-card link behind everything else */}
        <Link href={cubeHref} className="absolute inset-0 z-0" aria-label={`View ${cube.name}`} />

        {/* Background image or muted fallback */}
        {cube.coverImage ? (
          <Image
            src={cube.coverImage}
            alt={`${cube.name} cover`}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, 33vw"
          />
        ) : (
          <div className="absolute inset-0 bg-muted" />
        )}

        {/* Dark gradient so text is always legible */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

        {/* Content pinned to bottom — z-10 sits above the full-card link */}
        <div className="relative z-10 flex flex-col gap-2 p-4">
          {/* Name + heart */}
          <div className="flex items-start justify-between gap-2">
            <Link
              href={cubeHref}
              className="line-clamp-1 font-semibold leading-tight text-white transition-colors hover:text-white/90"
            >
              {cube.name}
            </Link>
            <button
              onClick={handleHeart}
              disabled={toggleFavorite.isLoading}
              title={liked ? 'Remove from favorites' : 'Add to favorites'}
              className="flex shrink-0 items-center gap-1 text-xs text-white/70 transition-colors hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-red-400 text-red-400' : ''}`} />
              <span className="tabular-nums">{count}</span>
            </button>
          </div>

          {/* Badges */}
          <div className="flex flex-wrap gap-1">
            <Badge className="border-white/30 bg-white/20 px-1.5 py-0 text-xs text-white hover:bg-white/20">
              {cube.format}
            </Badge>
            <Badge className="border-white/30 bg-white/20 px-1.5 py-0 text-xs text-white hover:bg-white/20">
              {cube.powerLevel}
            </Badge>
            <Badge className="border-white/30 bg-white/20 px-1.5 py-0 text-xs text-white hover:bg-white/20">
              {cube.size} cards
            </Badge>
          </div>

          {/* Owner + card count */}
          <div className="flex items-center justify-between text-xs text-white/60">
            {cube.owner?.id ? (
              <Link
                href={`/profile/${cube.owner.slug ?? cube.owner.id}`}
                className="truncate transition-colors hover:text-white"
              >
                By {cube.owner.name || 'Unknown'}
              </Link>
            ) : (
              <span className="truncate">By {cube.owner?.name || 'Unknown'}</span>
            )}
            <span className="flex flex-shrink-0 items-center gap-1">
              <Users className="h-3 w-3" />
              {cube._count?.cards ?? 0}
            </span>
          </div>
        </div>
      </Card>
    );
  }

  // ── Expanded: stacked layout, taller image ──────────────────────────────────
  return (
    <Card className="flex flex-col overflow-hidden transition-shadow hover:shadow-lg">
      {cube.coverImage && (
        <div className="relative h-44 w-full bg-muted">
          <Image
            src={cube.coverImage}
            alt={`${cube.name} cover`}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 33vw"
          />
        </div>
      )}

      <div className="flex items-start justify-between gap-2 p-6 pb-3">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 text-lg font-semibold leading-tight">{cube.name}</p>
          <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">
            {markdownToPlainText(cube.description) || 'No description'}
          </p>
        </div>
        <button
          onClick={handleHeart}
          disabled={toggleFavorite.isLoading}
          title={liked ? 'Remove from favorites' : 'Add to favorites'}
          className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Heart
            className={`h-4 w-4 transition-colors ${liked ? 'fill-red-500 text-red-500' : ''}`}
          />
          <span className="tabular-nums">{count}</span>
        </button>
      </div>

      <CardContent className="flex flex-1 flex-col gap-3 pt-0">
        <div className="flex flex-wrap gap-2">
          <Badge>{cube.format}</Badge>
          <Badge variant="outline">{cube.powerLevel}</Badge>
          <Badge variant="outline">{cube.size} cards</Badge>
        </div>

        <div className="mt-auto flex items-center justify-between text-sm text-muted-foreground">
          {cube.owner?.id ? (
            <Link
              href={`/profile/${cube.owner.slug ?? cube.owner.id}`}
              className="transition-colors hover:text-foreground"
            >
              By {cube.owner.name || 'Unknown'}
            </Link>
          ) : (
            <span>By {cube.owner?.name || 'Unknown'}</span>
          )}
          <span className="flex items-center gap-1">
            <Users className="h-3 w-3" />
            {cube._count?.cards ?? 0}
          </span>
        </div>

        <Button asChild className="w-full" variant="outline" size="sm">
          <Link href={`/cubes/${cubeUrl(cube)}`}>View Cube</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
