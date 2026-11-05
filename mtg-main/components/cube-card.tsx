'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ImageOff } from 'lucide-react';
import { cubeUrl, markdownToPlainText } from '@/lib/utils';
import { trpc } from '@/lib/trpc/client';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Heart, Users, ChevronLeft, ChevronRight, ImagePlus, Check, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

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

// ─── Broken-image fallback ────────────────────────────────────────────────────

function CardArtImage({
  src,
  alt,
  className,
  onBroken,
}: {
  src: string;
  alt: string;
  className?: string;
  onBroken?: () => void;
}) {
  const [broken, setBroken] = useState(false);

  function handleError() {
    if (broken) return;
    setBroken(true);
    onBroken?.();
  }

  if (broken) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} onError={handleError} />
  );
}

function ImagePlaceholder({ className, label }: { className?: string; label: string }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2',
        'bg-cr-surface-hover',
        className
      )}
      aria-label={label}
    >
      <ImageOff className="h-8 w-8 text-cr-foreground-disabled" />
      <span className="text-[11px] text-cr-foreground-muted">No image</span>
    </div>
  );
}

// ─── Cover / Carousel ─────────────────────────────────────────────────────────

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
  const [idx, setIdx] = useState(0);
  const [coverBroken, setCoverBroken] = useState(false);
  const [brokenUrls, setBrokenUrls] = useState<Set<string>>(() => new Set());

  const cardSlideData: { url: string; name?: string }[] = (cards ?? [])
    .filter((c) => c.imageUrl)
    .sort((a, b) => (a.isKeyCard === b.isKeyCard ? 0 : a.isKeyCard ? -1 : 1))
    .map((c) => ({ url: c.imageUrl as string, name: c.name }));

  const markBroken = useCallback((url: string) => {
    setBrokenUrls((prev) => new Set(prev).add(url));
  }, []);

  const usingCover = !!coverImage && !coverBroken;
  const workingSlides = cardSlideData.filter((s) => !brokenUrls.has(s.url));
  const showPlaceholder = !usingCover && workingSlides.length === 0;
  const safeIdx = Math.min(idx, Math.max(workingSlides.length - 1, 0));

  const prev = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIdx((i) => (i - 1 + workingSlides.length) % workingSlides.length);
    },
    [workingSlides.length]
  );

  const next = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIdx((i) => (i + 1) % workingSlides.length);
    },
    [workingSlides.length]
  );

  const handleCardBroken = useCallback(
    (url: string) => {
      markBroken(url);
      setIdx((i) => i);
    },
    [markBroken]
  );

  return (
    <div className={cn('relative overflow-hidden', className)}>
      {usingCover ? (
        <Image
          src={coverImage}
          alt={`${cubeName} cover`}
          fill
          className="object-cover transition-opacity duration-500"
          sizes="(max-width: 768px) 100vw, 33vw"
          priority={priority}
          onError={() => setCoverBroken(true)}
        />
      ) : showPlaceholder ? (
        <ImagePlaceholder className="absolute inset-0" label={`${cubeName} – no image`} />
      ) : (
        <CardArtImage
          key={workingSlides[safeIdx]!.url}
          src={workingSlides[safeIdx]!.url}
          alt={workingSlides[safeIdx]?.name ?? `${cubeName} – card ${safeIdx + 1}`}
          className="absolute inset-0 h-full w-full scale-[1.18] object-cover object-[center_25%] transition-opacity duration-500"
          onBroken={() => handleCardBroken(workingSlides[safeIdx]!.url)}
        />
      )}

      {/* Gradient + card name overlay — card-art only */}
      {!usingCover && !showPlaceholder && (
        <>
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
          {workingSlides[safeIdx]?.name && (
            <div className="absolute bottom-0 left-0 right-0 z-10 flex items-end justify-center px-3 pb-3">
              <span className="rounded-full bg-black/50 px-3 py-1 text-center text-[11px] font-semibold leading-tight tracking-wide text-white/95 backdrop-blur-sm drop-shadow-sm">
                {workingSlides[safeIdx].name}
              </span>
            </div>
          )}
        </>
      )}

      {workingSlides.length > 1 && !usingCover && (
        <>
          <button
            onClick={prev}
            className="absolute left-1.5 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/40 p-1 text-white/80 transition-cr-fast hover:bg-black/70 hover:text-white"
            aria-label="Previous image"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={next}
            className="absolute right-1.5 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/40 p-1 text-white/80 transition-cr-fast hover:bg-black/70 hover:text-white"
            aria-label="Next image"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {/* Dots */}
          <div className="absolute bottom-8 left-0 right-0 z-10 flex justify-center gap-1">
            {workingSlides.map((_, i) => (
              <button
                key={i}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIdx(i);
                }}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  i === safeIdx ? 'w-3 bg-white' : 'w-1.5 bg-white/50'
                )}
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
            Select up to 8 cards to feature in the carousel. Key cards appear first.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <p className="py-8 text-center text-sm text-cr-foreground-muted">Loading cards…</p>
        ) : !allCards?.length ? (
          <p className="py-8 text-center text-sm text-cr-foreground-muted">
            Add cards to your cube first.
          </p>
        ) : (
          <>
            <p className="text-xs text-cr-foreground-muted">{selected.size} / 8 selected</p>
            <div className="grid max-h-[50vh] grid-cols-3 gap-3 overflow-y-auto pr-1 sm:grid-cols-4">
              {allCards.map((card) => {
                const isSelected = selected.has(card.id);
                return (
                  <button
                    key={card.id}
                    onClick={() => toggle(card.id)}
                    disabled={!isSelected && selected.size >= 8}
                    className={cn(
                      'group relative overflow-hidden rounded-cr-md border-2 transition-all',
                      isSelected
                        ? 'border-cr-primary'
                        : 'border-transparent hover:border-cr-border-strong',
                      'disabled:cursor-not-allowed disabled:opacity-40'
                    )}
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
                      <div className="absolute inset-0 flex items-center justify-center bg-[var(--cr-primary-subtle)]">
                        <Check className="h-8 w-8 text-white drop-shadow" />
                      </div>
                    )}
                    <p className="truncate px-1 py-0.5 text-center text-[10px] leading-tight text-cr-foreground-muted">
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

  // ── Condensed ─────────────────────────────────────────────────────────────
  if (variant === 'condensed') {
    return (
      <>
        <div
          className={cn(
            'group relative flex h-52 flex-col justify-end overflow-hidden rounded-cr-lg',
            'border border-cr-card-border bg-cr-card-bg',
            'transition-[border-color,box-shadow] duration-200',
            'hover:border-cr-card-hover-border hover:shadow-cr-card-hover'
          )}
          style={{ boxShadow: 'var(--cr-card-shadow)' }}
        >
          <Link href={cubeHref} className="absolute inset-0 z-0" aria-label={`View ${cube.name}`} />

          {hasMedia ? (
            <CoverOrCarousel
              coverImage={cube.coverImage}
              cards={cube.cards}
              cubeName={cube.name}
              className="absolute inset-0"
            />
          ) : (
            <div className="absolute inset-0 bg-cr-surface-hover" />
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
                    className="text-white/70 transition-cr-fast hover:text-white"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  onClick={handleHeart}
                  disabled={toggleFavorite.isLoading}
                  title={liked ? 'Remove from favorites' : 'Add to favorites'}
                  className={cn(
                    'flex items-center gap-1 text-xs transition-cr-fast',
                    'text-white/70 hover:text-[var(--cr-favorite)]',
                    'disabled:cursor-not-allowed disabled:opacity-50'
                  )}
                >
                  <Heart
                    className={cn(
                      'h-3.5 w-3.5',
                      liked && 'fill-[var(--cr-favorite)] text-[var(--cr-favorite)]'
                    )}
                  />
                  <span className="tabular-nums">{count}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              <span className="rounded-full border border-white/30 bg-white/20 px-2 py-0.5 text-[11px] font-medium text-white">
                {cube.format}
              </span>
              <span className="rounded-full border border-white/30 bg-white/20 px-2 py-0.5 text-[11px] font-medium text-white">
                {cube.powerLevel}
              </span>
              <span className="rounded-full border border-white/30 bg-white/20 px-2 py-0.5 text-[11px] font-medium text-white">
                {cube.size} cards
              </span>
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
        </div>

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

  // ── Expanded ──────────────────────────────────────────────────────────────
  return (
    <>
      <div
        className={cn(
          'group flex flex-col overflow-hidden rounded-cr-lg',
          'border bg-cr-card-bg',
          'transition-[border-color,box-shadow,transform] duration-200',
          'hover:-translate-y-px hover:border-cr-card-hover-border'
        )}
        style={{
          borderColor: 'var(--cr-card-border)',
          boxShadow: 'var(--cr-card-shadow)',
        }}
      >
        {/* Artwork area — ~44% of card height */}
        {hasMedia && (
          <div className="relative h-48 w-full flex-shrink-0">
            <CoverOrCarousel
              coverImage={cube.coverImage}
              cards={cube.cards}
              cubeName={cube.name}
              className="h-48 w-full"
            />
            {isOwner && (
              <button
                onClick={handlePickerOpen}
                title="Choose key cards for carousel"
                className="absolute right-2 top-2 z-20 rounded-full bg-black/50 p-1.5 text-white/80 transition-cr-fast hover:bg-black/80 hover:text-white"
              >
                <ImagePlus className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        {/* Prompt to pick key cards when owner has no images */}
        {!hasMedia && isOwner && (
          <div
            className="flex items-center justify-center border-b py-4"
            style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-surface-hover)' }}
          >
            <button
              onClick={handlePickerOpen}
              className="flex items-center gap-2 text-sm text-cr-foreground-muted transition-cr-fast hover:text-cr-foreground"
            >
              <ImagePlus className="h-4 w-4" />
              Choose key cards for carousel
            </button>
          </div>
        )}

        {/* Card header: title + favorite */}
        <div className="flex items-start justify-between gap-2 px-5 pb-2 pt-4">
          <div className="min-w-0 flex-1">
            <p className="line-clamp-1 text-base font-semibold leading-tight text-cr-foreground">
              {cube.name}
            </p>
            <p className="mt-1 line-clamp-2 text-sm text-cr-foreground-muted">
              {markdownToPlainText(cube.description) || 'No description yet.'}
            </p>
          </div>
          <button
            onClick={handleHeart}
            disabled={toggleFavorite.isLoading}
            title={liked ? 'Remove from favorites' : 'Add to favorites'}
            className={cn(
              'flex shrink-0 items-center gap-1 text-sm transition-cr-fast',
              'text-cr-foreground-muted hover:text-[var(--cr-favorite)]',
              'disabled:cursor-not-allowed disabled:opacity-50'
            )}
          >
            <Heart
              className={cn(
                'h-4 w-4 transition-colors',
                liked && 'fill-[var(--cr-favorite)] text-[var(--cr-favorite)]'
              )}
            />
          </button>
        </div>

        {/* Badges + metadata + CTA */}
        <div className="flex flex-1 flex-col gap-3 px-5 pb-4 pt-1">
          {/* Format / power / size badges */}
          <div className="flex flex-wrap gap-1.5">
            <span
              className="rounded-cr-sm px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
              style={{
                backgroundColor: 'var(--cr-badge-background)',
                color: 'var(--cr-badge-foreground)',
                border: '1px solid var(--cr-badge-border)',
              }}
            >
              {cube.format}
            </span>
            <span
              className="rounded-cr-sm border px-2 py-0.5 text-[11px] font-medium"
              style={{
                borderColor: 'var(--cr-border)',
                color: 'var(--cr-foreground-secondary)',
              }}
            >
              {cube.powerLevel}
            </span>
            <span
              className="rounded-cr-sm border px-2 py-0.5 text-[11px] font-medium"
              style={{
                borderColor: 'var(--cr-border)',
                color: 'var(--cr-foreground-secondary)',
              }}
            >
              {cube.size} cards
            </span>
          </div>

          {/* Owner + community count */}
          <div
            className="mt-auto flex items-center justify-between text-xs"
            style={{ color: 'var(--cr-foreground-muted)' }}
          >
            {cube.owner?.id ? (
              <Link
                href={`/profile/${cube.owner.slug ?? cube.owner.id}`}
                className="flex items-center gap-1.5 transition-cr-fast hover:text-cr-foreground"
              >
                <div
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ backgroundColor: 'var(--cr-foreground-muted)' }}
                >
                  {(cube.owner.name || 'U')[0]?.toUpperCase()}
                </div>
                By {cube.owner.name || 'Unknown'}
              </Link>
            ) : (
              <span className="flex items-center gap-1.5">
                <div
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ backgroundColor: 'var(--cr-foreground-muted)' }}
                >
                  U
                </div>
                By Unknown
              </span>
            )}
            <span className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              {cube._count?.cards ?? 0}
            </span>
          </div>

          {/* View Cube CTA */}
          <Button
            asChild
            className="mt-1 w-full"
            variant="outline"
            size="sm"
            style={{
              borderColor: 'var(--cr-border)',
              color: 'var(--cr-foreground-secondary)',
            }}
          >
            <Link href={cubeHref}>View Cube</Link>
          </Button>
        </div>
      </div>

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
