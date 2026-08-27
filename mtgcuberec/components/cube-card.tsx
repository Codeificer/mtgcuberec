'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { cubeUrl, markdownToPlainText } from '@/lib/utils';
import { trpc } from '@/lib/trpc/client';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Heart, Users, ChevronLeft, ChevronRight, ImagePlus, Check, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CardImage {
  imageUrl: string | null;
  isKeyCard?: boolean;
  name?: string;
}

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
    /** Card images used as carousel fallback when no coverImage is set */
    cards?: CardImage[] | null;
  };
  /**
   * 'condensed' — fixed-height tile; image fills the card as background
   * 'expanded'  — stacked layout (default)
   */
  variant?: 'condensed' | 'expanded';
}

// ─── Carousel ─────────────────────────────────────────────────────────────────

// ─── Broken-image fallback ────────────────────────────────────────────────────

/**
 * Renders a card-art <img>. On load error it:
 *  1. Swaps the broken image for a muted placeholder showing the alt text.
 *  2. Fires a silent bug report so we know about the broken URL.
 */
function CardArtImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const reported = useRef(false);

  function handleError() {
    if (broken) return;
    setBroken(true);

    // Fire-and-forget bug report — never throws or blocks rendering.
    if (!reported.current) {
      reported.current = true;
      fetch('/api/bug-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Broken card image',
          description: `Card image failed to load.\n\nURL: ${src}\nAlt: ${alt}`,
          url: typeof window !== 'undefined' ? window.location.href : '',
          pathname: typeof window !== 'undefined' ? window.location.pathname : '',
        }),
      }).catch(() => {/* swallow — never surface to user */});
    }
  }

  if (broken) {
    return (
      <div
        className={`flex items-center justify-center bg-muted/80 ${className ?? ''}`}
        title={alt}
      >
        <span className="max-w-[80%] text-center text-[11px] leading-snug text-muted-foreground">
          {alt}
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      onError={handleError}
    />
  );
}

/**
 * Shows coverImage if present, otherwise cycles through card art.
 */
function CoverOrCarousel({
  coverImage,
  cards,
  className,
  cubeName,
  priority = false,
}: {
  coverImage?: string | null;
  cards?: CardImage[] | null;
  className?: string;
  cubeName: string;
  priority?: boolean;
}) {
  // Key cards first, then the rest; keep names in sync with slide order
  const slideData: { url: string; name?: string }[] = coverImage
    ? [{ url: coverImage }]
    : (cards ?? [])
        .filter((c) => c.imageUrl)
        .sort((a, b) => (a.isKeyCard === b.isKeyCard ? 0 : a.isKeyCard ? -1 : 1))
        .map((c) => ({ url: c.imageUrl as string, name: c.name }));

  const slides = slideData.map((s) => s.url);

  const [idx, setIdx] = useState(0);

  const prev = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIdx((i) => (i - 1 + slides.length) % slides.length);
    },
    [slides.length]
  );

  const next = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIdx((i) => (i + 1) % slides.length);
    },
    [slides.length]
  );

  if (slides.length === 0) return <div className={`bg-muted ${className ?? ''}`} />;

  return (
    <div className={`relative overflow-hidden ${className ?? ''}`}>
      {coverImage ? (
        // Cover images are our own hosted assets — safe to optimise via next/image
        <Image
          src={slides[idx]!}
          alt={`${cubeName} cover`}
          fill
          className="object-cover transition-opacity duration-500"
          sizes="(max-width: 768px) 100vw, 33vw"
          priority={priority}
        />
      ) : (
        // Card art from third-party CDNs — use CardArtImage so broken URLs
        // show a graceful fallback and auto-report.
        <CardArtImage
          src={slides[idx]!}
          alt={slideData[idx]?.name ?? `${cubeName} – card ${idx + 1}`}
          className="absolute inset-0 h-full w-full scale-[1.18] object-cover object-[center_25%] transition-opacity duration-500"
        />
      )}

      {/* Deeper gradient + card name — only for card-art slides */}
      {!coverImage && (
        <>
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
          {slideData[idx]?.name && (
            <div className="absolute bottom-0 left-0 right-0 z-10 flex items-end justify-center px-3 pb-3">
              <span className="rounded-full bg-black/50 px-3 py-1 text-center text-[11px] font-semibold leading-tight tracking-wide text-white/95 backdrop-blur-sm drop-shadow-sm">
                {slideData[idx].name}
              </span>
            </div>
          )}
        </>
      )}

      {slides.length > 1 && (
        <>
          <button
            onClick={prev}
            className="absolute left-1 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/40 p-0.5 text-white/80 transition hover:bg-black/70 hover:text-white"
            aria-label="Previous image"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={next}
            className="absolute right-1 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/40 p-0.5 text-white/80 transition hover:bg-black/70 hover:text-white"
            aria-label="Next image"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {/* Dots — pushed above the name pill */}
          <div className="absolute bottom-8 left-0 right-0 z-10 flex justify-center gap-1">
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIdx(i);
                }}
                className={`h-1.5 rounded-full transition-all ${
                  i === idx ? 'w-3 bg-white' : 'w-1.5 bg-white/50'
                }`}
                aria-label={`Go to image ${i + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Key-card picker dialog ────────────────────────────────────────────────────

function KeyCardPickerDialog({
  cubeId,
  open,
  onClose,
}: {
  cubeId: string;
  open: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const { data: allCards, isLoading } = trpc.cubes.getKeyCards.useQuery(
    { id: cubeId },
    { enabled: open }
  );

  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (allCards) {
      setSelected(new Set(allCards.filter((c) => c.isKeyCard).map((c) => c.id)));
    }
  }, [allCards]);

  const setKeyCards = trpc.cubes.setKeyCards.useMutation({
    onSuccess: () => {
      toast({ title: 'Key cards saved' });
      onClose();
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 8) next.add(id);
      return next;
    });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Choose Key Cards</DialogTitle>
          <DialogDescription>
            Select up to 8 cards to feature in the carousel when no cover image is set. Key cards
            appear first.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading cards…</p>
        ) : !allCards?.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Add cards to your cube first.
          </p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">{selected.size} / 8 selected</p>
            <div className="grid max-h-[50vh] grid-cols-3 gap-3 overflow-y-auto pr-1 sm:grid-cols-4">
              {allCards.map((card) => {
                const isSelected = selected.has(card.id);
                return (
                  <button
                    key={card.id}
                    onClick={() => toggle(card.id)}
                    disabled={!isSelected && selected.size >= 8}
                    className={`group relative overflow-hidden rounded-lg border-2 transition-all ${
                      isSelected
                        ? 'border-primary'
                        : 'border-transparent hover:border-muted-foreground/40'
                    } disabled:cursor-not-allowed disabled:opacity-40`}
                    title={card.name}
                  >
                    {card.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={card.imageUrl}
                        alt={card.name}
                        className="h-auto w-full object-cover"
                      />
                    )}
                    {isSelected && (
                      <div className="absolute inset-0 flex items-center justify-center bg-primary/30">
                        <Check className="h-8 w-8 text-white drop-shadow" />
                      </div>
                    )}
                    <p className="truncate px-1 py-0.5 text-center text-[10px] leading-tight text-muted-foreground">
                      {card.name}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={onClose}>
                <X className="mr-1.5 h-4 w-4" />
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={setKeyCards.isLoading}
                onClick={() => setKeyCards.mutate({ cubeId, cardIds: Array.from(selected) })}
              >
                <Check className="mr-1.5 h-4 w-4" />
                Save Key Cards
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── CubeCard ─────────────────────────────────────────────────────────────────

export function CubeCard({ cube, variant = 'expanded' }: CubeCardProps) {
  const { data: session } = useSession();
  const isOwner = session?.user?.id != null && session.user.id === cube.owner?.id;

  const [count, setCount] = useState(cube._count?.favorites ?? 0);
  const [liked, setLiked] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const { data: favData } = trpc.cubes.isFavorited.useQuery({ id: cube.id }, { retry: false });

  useEffect(() => {
    if (favData !== undefined) setLiked(favData.favorited);
  }, [favData]);

  const toggleFavorite = trpc.cubes.toggleFavorite.useMutation({
    onSuccess: (result) => setLiked(result.favorited),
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

  function handlePickerOpen(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setPickerOpen(true);
  }

  const hasMedia = !!(cube.coverImage || (cube.cards ?? []).some((c) => c.imageUrl));
  const cubeHref = `/cubes/${cubeUrl(cube)}`;

  // ── Condensed ──────────────────────────────────────────────────────────────
  if (variant === 'condensed') {
    return (
      <>
        <Card className="group relative flex h-52 flex-col justify-end overflow-hidden transition-shadow hover:shadow-lg">
          <Link href={cubeHref} className="absolute inset-0 z-0" aria-label={`View ${cube.name}`} />

          {hasMedia ? (
            <CoverOrCarousel
              coverImage={cube.coverImage}
              cards={cube.cards}
              cubeName={cube.name}
              className="absolute inset-0"
            />
          ) : (
            <div className="absolute inset-0 bg-muted" />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

          <div className="relative z-10 flex flex-col gap-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <Link
                href={cubeHref}
                className="line-clamp-1 font-semibold leading-tight text-white transition-colors hover:text-white/90"
              >
                {cube.name}
              </Link>
              <div className="flex shrink-0 items-center gap-2">
                {isOwner && (
                  <button
                    onClick={handlePickerOpen}
                    title="Choose key cards for carousel"
                    className="text-white/70 transition-colors hover:text-white"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  onClick={handleHeart}
                  disabled={toggleFavorite.isLoading}
                  title={liked ? 'Remove from favorites' : 'Add to favorites'}
                  className="flex items-center gap-1 text-xs text-white/70 transition-colors hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-red-400 text-red-400' : ''}`} />
                  <span className="tabular-nums">{count}</span>
                </button>
              </div>
            </div>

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

        {pickerOpen && (
          <KeyCardPickerDialog
            cubeId={cube.id}
            open={pickerOpen}
            onClose={() => setPickerOpen(false)}
          />
        )}
      </>
    );
  }

  // ── Expanded ───────────────────────────────────────────────────────────────
  return (
    <>
      <Card className="flex flex-col overflow-hidden transition-shadow hover:shadow-lg">
        {hasMedia && (
          <div className="relative h-56 w-full">
            <CoverOrCarousel
              coverImage={cube.coverImage}
              cards={cube.cards}
              cubeName={cube.name}
              className="h-56 w-full"
            />
            {isOwner && (
              <button
                onClick={handlePickerOpen}
                title="Choose key cards for carousel"
                className="absolute right-2 top-2 z-20 rounded-full bg-black/50 p-1.5 text-white/80 transition hover:bg-black/80 hover:text-white"
              >
                <ImagePlus className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        {/* No images yet — owner sees a prompt to pick key cards */}
        {!hasMedia && isOwner && (
          <div className="flex items-center justify-center border-b bg-muted/40 py-4">
            <button
              onClick={handlePickerOpen}
              className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ImagePlus className="h-4 w-4" />
              Choose key cards for carousel
            </button>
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
            <Link href={cubeHref}>View Cube</Link>
          </Button>
        </CardContent>
      </Card>

      {pickerOpen && (
        <KeyCardPickerDialog
          cubeId={cube.id}
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </>
  );
}
