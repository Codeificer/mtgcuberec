'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { createPortal } from 'react-dom';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Image as ImageIcon, AlignLeft, BarChart2, Layers } from 'lucide-react';
import { CARD_PREVIEW_W, CARD_PREVIEW_H } from '@/components/card-display-controls';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
export type ViewMode = 'image' | 'text' | 'curve-text' | 'curve-cards';

interface MTGCardProps {
  name: string;
  imageUrl?: string;
  /** Small preview image (146×204px) from R2. Used instead of imageUrl when present. */
  previewImageUrl?: string;
  manaCost?: string;
  type?: string;
  colors?: string[];
  rarity?: string;
  power?: string;
  toughness?: string;
  loyalty?: string;
  oracleText?: string;
  set?: string;
  collectorNumber?: string;
  onClick?: () => void;
  className?: string;
  /** @deprecated No longer used in image mode — cards render art only. Kept for API compatibility. */
  showDetails?: boolean;
  /**
   * Show a large floating card-image preview on hover so you can read the card
   * text. Defaults true. Set false when the card is already large enough that
   * reading the image directly is fine (e.g. deck-builder XL size).
   */
  showHoverPreview?: boolean;
  /** @deprecated use showHoverPreview instead */
  hoverTooltip?: boolean;
  /** 'image' (default) renders the card art; 'text' renders the text-frame facsimile. */
  viewMode?: ViewMode;
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────
const RARITY_COLOR: Record<string, string> = {
  common: 'text-gray-400',
  uncommon: 'text-slate-300',
  rare: 'text-yellow-300',
  mythic: 'text-orange-400',
};

/** Tailwind bg+border colours for each card colour identity. */
const FRAME_CLASSES: Record<string, { bg: string; border: string; header: string }> = {
  W: { bg: 'bg-amber-50', border: 'border-amber-200', header: 'bg-amber-100' },
  U: { bg: 'bg-blue-50', border: 'border-blue-300', header: 'bg-blue-200' },
  B: { bg: 'bg-gray-900', border: 'border-gray-600', header: 'bg-gray-800' },
  R: { bg: 'bg-red-50', border: 'border-red-300', header: 'bg-red-200' },
  G: { bg: 'bg-green-50', border: 'border-green-300', header: 'bg-green-200' },
  MULTI: { bg: 'bg-yellow-50', border: 'border-yellow-400', header: 'bg-yellow-200' },
  LAND: { bg: 'bg-stone-100', border: 'border-stone-400', header: 'bg-stone-200' },
  ARTIFACT: { bg: 'bg-slate-100', border: 'border-slate-400', header: 'bg-slate-200' },
  COLORLESS: { bg: 'bg-slate-50', border: 'border-slate-300', header: 'bg-slate-100' },
};

function getFrame(colors: string[], type: string): { bg: string; border: string; header: string } {
  const t = type.toLowerCase();
  if (t.includes('land')) return FRAME_CLASSES.LAND!;
  if (colors.length > 1) return FRAME_CLASSES.MULTI!;
  if (colors.length === 1) return FRAME_CLASSES[colors[0]!] ?? FRAME_CLASSES.COLORLESS!;
  if (t.includes('artifact')) return FRAME_CLASSES.ARTIFACT!;
  return FRAME_CLASSES.COLORLESS!;
}

const RARITY_BADGE: Record<string, string> = {
  common: 'bg-gray-200 text-gray-700',
  uncommon: 'bg-slate-300 text-slate-800',
  rare: 'bg-yellow-200 text-yellow-800',
  mythic: 'bg-orange-200 text-orange-800',
};

const R2_BASE = (
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL ??
  process.env.NEXT_PUBLIC_CDN_URL ??
  ''
).replace(/\/$/, '');

/** True when the URL is served from our own R2 bucket — safe to proxy via Next.js Image. */
function isOwnedUrl(url: string): boolean {
  if (!url) return false;
  if (R2_BASE && url.startsWith(R2_BASE)) return true;
  return url.includes('.r2.dev/') || url.includes('.r2.cloudflarestorage.com/');
}

// ─────────────────────────────────────────────────────────────────────────────
// Hover preview portal
// ─────────────────────────────────────────────────────────────────────────────
const GUTTER = 10;

interface PreviewPortalProps {
  name: string;
  imageUrl: string;
  manaCost?: string;
  type?: string;
  rarity?: string;
  anchorRect: DOMRect;
}

function PreviewPortal({ name, imageUrl, manaCost, type, rarity, anchorRect }: PreviewPortalProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = anchorRect.right + GUTTER;
  if (left + CARD_PREVIEW_W > vw - 8) left = anchorRect.left - CARD_PREVIEW_W - GUTTER;

  let top = anchorRect.top + anchorRect.height / 2 - CARD_PREVIEW_H / 2;
  top = Math.max(8, Math.min(top, vh - CARD_PREVIEW_H - 8));

  const useNext = isOwnedUrl(imageUrl);

  return createPortal(
    <div
      className="pointer-events-none fixed z-[9999] overflow-hidden rounded-xl border border-white/10 shadow-2xl"
      style={{ top, left, width: CARD_PREVIEW_W }}
    >
      <div className="relative" style={{ width: CARD_PREVIEW_W, height: CARD_PREVIEW_H }}>
        {useNext ? (
          <Image
            src={imageUrl}
            alt={name}
            fill
            className="object-cover"
            sizes={`${CARD_PREVIEW_W}px`}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={name} className="h-full w-full object-cover" />
        )}
      </div>
      <div className="space-y-0.5 bg-gray-900/95 px-3 py-2">
        <p className="text-[13px] font-semibold leading-snug text-white">{name}</p>
        {manaCost && (
          <p className="font-mono text-[11px] leading-tight text-gray-300">{manaCost}</p>
        )}
        {type && <p className="text-[11px] leading-tight text-gray-400">{type}</p>}
        {rarity && (
          <p
            className={cn(
              'text-[11px] font-medium capitalize leading-tight',
              RARITY_COLOR[rarity.toLowerCase()] ?? 'text-gray-400'
            )}
          >
            {rarity}
          </p>
        )}
      </div>
    </div>,
    document.body
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Text-frame card facsimile
// ─────────────────────────────────────────────────────────────────────────────
interface CardTextViewProps {
  name: string;
  manaCost?: string;
  type?: string;
  colors?: string[];
  rarity?: string;
  power?: string;
  toughness?: string;
  loyalty?: string;
  oracleText?: string;
  set?: string;
  collectorNumber?: string;
  onClick?: () => void;
  className?: string;
}

export function CardTextView({
  name,
  manaCost,
  type = '',
  colors = [],
  rarity = '',
  power,
  toughness,
  loyalty,
  oracleText,
  set,
  collectorNumber,
  onClick,
  className,
}: CardTextViewProps) {
  const frame = getFrame(colors, type);
  const rarityKey = rarity.toLowerCase();
  const isCreature = type.toLowerCase().includes('creature');
  const isPlaneswalker = type.toLowerCase().includes('planeswalker');
  const hasPT = isCreature && power != null && toughness != null;
  const hasLoyalty = isPlaneswalker && loyalty != null;

  // Colour pips — up to 5
  const pips = colors.slice(0, 5);

  // Rarity initial badge
  const rarityInitial = rarity ? rarity[0]!.toUpperCase() : null;
  const rarityBadgeClass = RARITY_BADGE[rarityKey] ?? 'bg-gray-200 text-gray-700';

  // Whether text is dark (for contrast on light frames)
  const isDarkFrame = colors[0] === 'B';

  return (
    <div
      onClick={onClick}
      className={cn(
        'flex aspect-[5/7] cursor-pointer flex-col overflow-hidden rounded-lg border-2',
        'select-none transition-all hover:shadow-lg',
        frame.bg,
        frame.border,
        onClick && 'hover:scale-105',
        className
      )}
    >
      {/* ── Name bar ────────────────────────────────────────────────────── */}
      <div
        className={cn(
          'flex items-center justify-between gap-1 border-b px-2 py-1',
          frame.border,
          frame.header
        )}
      >
        <span
          className={cn(
            'line-clamp-1 min-w-0 flex-1 text-[11px] font-bold leading-tight',
            isDarkFrame ? 'text-gray-100' : 'text-gray-900'
          )}
        >
          {name}
        </span>
        {manaCost && (
          <span
            className={cn(
              'shrink-0 whitespace-nowrap font-mono text-[9px] font-semibold leading-tight',
              isDarkFrame ? 'text-gray-300' : 'text-gray-600'
            )}
          >
            {manaCost}
          </span>
        )}
      </div>

      {/* ── Art area — colour pips ───────────────────────────────────────── */}
      <div
        className={cn(
          'flex flex-1 flex-col items-center justify-center gap-1.5 border-b',
          frame.border,
          'bg-black/5'
        )}
      >
        {pips.length > 0 ? (
          <div className="flex gap-1.5">
            {pips.map((c) => (
              <div
                key={c}
                className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-white/40 text-[9px] font-bold shadow-sm"
                style={{
                  background: PIP_COLORS[c] ?? '#aaa',
                  color: c === 'W' ? '#4a3000' : '#fff',
                  textShadow: c === 'W' ? 'none' : '0 1px 2px rgba(0,0,0,0.6)',
                }}
              >
                {c}
              </div>
            ))}
          </div>
        ) : (
          <div className="border-current/20 bg-current/10 flex h-7 w-7 items-center justify-center rounded-full border-2">
            <span className="text-[10px] opacity-40">✦</span>
          </div>
        )}
        {/* Rarity gem */}
        {rarityInitial && (
          <span className={cn('rounded-full px-1.5 py-0 text-[9px] font-bold', rarityBadgeClass)}>
            {rarity.charAt(0).toUpperCase() + rarity.slice(1, 3)}
          </span>
        )}
      </div>

      {/* ── Type line ────────────────────────────────────────────────────── */}
      <div
        className={cn(
          'flex items-center justify-between border-b px-2 py-0.5',
          frame.border,
          frame.header
        )}
      >
        <span
          className={cn(
            'line-clamp-1 flex-1 text-[9px] font-medium leading-tight',
            isDarkFrame ? 'text-gray-300' : 'text-gray-700'
          )}
        >
          {type || '—'}
        </span>
      </div>

      {/* ── Text box ─────────────────────────────────────────────────────── */}
      <div className="flex min-h-0 flex-grow items-start overflow-hidden bg-white/20 px-2 py-1">
        <p
          className={cn(
            'line-clamp-[8] text-[9px] font-medium leading-snug',
            isDarkFrame ? 'text-gray-300' : 'text-gray-700'
          )}
        >
          {oracleText ?? ''}
        </p>
      </div>

      {/* ── Footer: set/collector left · P/T or Loyalty right ────────────── */}
      <div
        className={cn(
          'flex items-center justify-between border-t px-2 py-0.5',
          frame.border,
          frame.header
        )}
      >
        {/* Set · collector number */}
        <span
          className={cn(
            'font-mono text-[8px] leading-tight opacity-60',
            isDarkFrame ? 'text-gray-300' : 'text-gray-700'
          )}
        >
          {[set?.toUpperCase(), collectorNumber].filter(Boolean).join(' · ')}
        </span>

        {/* P/T or Loyalty */}
        {hasPT ? (
          <span
            className={cn(
              'rounded border-2 px-1.5 py-0 text-[10px] font-bold tabular-nums',
              frame.border,
              isDarkFrame ? 'bg-gray-700 text-gray-100' : 'bg-white/70 text-gray-900'
            )}
          >
            {power}/{toughness}
          </span>
        ) : hasLoyalty ? (
          <span className="rounded-full bg-blue-600 px-2 py-0 text-[10px] font-bold tabular-nums text-white">
            {loyalty}
          </span>
        ) : null}
      </div>
    </div>
  );
}

// Solid colour hex for mana pips
const PIP_COLORS: Record<string, string> = {
  W: '#f9f1dc',
  U: '#1e5fa8',
  B: '#160d0d',
  R: '#d3202a',
  G: '#00733e',
};

// ─────────────────────────────────────────────────────────────────────────────
// View-mode toggle button — exported so pages can place it in their toolbar
// ─────────────────────────────────────────────────────────────────────────────
export function CardViewToggle({
  mode,
  onChange,
  className,
}: {
  mode: ViewMode;
  onChange: (m: ViewMode) => void;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center overflow-hidden rounded-md border', className)}>
      <button
        type="button"
        onClick={() => onChange('image')}
        title="Card image view"
        className={cn(
          'flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors',
          mode === 'image'
            ? 'bg-primary text-primary-foreground'
            : 'bg-background text-muted-foreground hover:bg-muted'
        )}
      >
        <ImageIcon className="h-3.5 w-3.5" />
        Image
      </button>
      <button
        type="button"
        onClick={() => onChange('text')}
        title="Card text view"
        className={cn(
          'flex items-center gap-1.5 border-l px-2.5 py-1 text-xs font-medium transition-colors',
          mode === 'text'
            ? 'bg-primary text-primary-foreground'
            : 'bg-background text-muted-foreground hover:bg-muted'
        )}
      >
        <AlignLeft className="h-3.5 w-3.5" />
        Text
      </button>
      <button
        type="button"
        onClick={() => onChange('curve-text')}
        title="Curve view (text)"
        className={cn(
          'flex items-center gap-1.5 border-l px-2.5 py-1 text-xs font-medium transition-colors',
          mode === 'curve-text'
            ? 'bg-primary text-primary-foreground'
            : 'bg-background text-muted-foreground hover:bg-muted'
        )}
      >
        <BarChart2 className="h-3.5 w-3.5" />
        Curve
      </button>
      <button
        type="button"
        onClick={() => onChange('curve-cards')}
        title="Curve view (cards)"
        className={cn(
          'flex items-center gap-1.5 border-l px-2.5 py-1 text-xs font-medium transition-colors',
          mode === 'curve-cards'
            ? 'bg-primary text-primary-foreground'
            : 'bg-background text-muted-foreground hover:bg-muted'
        )}
      >
        <Layers className="h-3.5 w-3.5" />
        Curve Cards
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main MTGCard component
// ─────────────────────────────────────────────────────────────────────────────
export function MTGCard({
  name,
  imageUrl,
  previewImageUrl,
  manaCost,
  type,
  colors = [],
  rarity,
  power,
  toughness,
  loyalty,
  oracleText,
  set,
  collectorNumber,
  onClick,
  className,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  showDetails: _showDetails,
  showHoverPreview = true,
  hoverTooltip,
  viewMode = 'image',
}: MTGCardProps) {
  // Honour legacy prop: hoverTooltip=false → showHoverPreview=false
  const wantsPreview = hoverTooltip === false ? false : showHoverPreview;

  const displayUrl = previewImageUrl ?? imageUrl;
  const useNextImage = !!displayUrl && isOwnedUrl(displayUrl);
  // Preview always uses the full imageUrl — text view falls back to imageUrl too
  const previewUrl = imageUrl ?? previewImageUrl;
  // Image mode: show preview portal when imageUrl exists
  // Text mode: show preview portal when imageUrl exists (shows the real card art)
  const canPreview = wantsPreview && !!previewUrl;

  const [hovered, setHovered] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const handleMouseEnter = useCallback(() => {
    if (!canPreview) return;
    const el = rootRef.current;
    if (el) setAnchorRect(el.getBoundingClientRect());
    setHovered(true);
  }, [canPreview]);

  const handleMouseLeave = useCallback(() => {
    setHovered(false);
    setAnchorRect(null);
  }, []);

  // ── Text view — CardTextView + hover portal showing the real card image ──
  if (viewMode === 'text') {
    return (
      <>
        <div ref={rootRef as any} onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
          <CardTextView
            name={name}
            manaCost={manaCost}
            type={type}
            colors={colors}
            rarity={rarity}
            power={power}
            toughness={toughness}
            loyalty={loyalty}
            oracleText={oracleText}
            set={set}
            collectorNumber={collectorNumber}
            onClick={onClick}
            className={className}
          />
        </div>
        {hovered && anchorRect && previewUrl && (
          <PreviewPortal
            name={name}
            imageUrl={previewUrl}
            manaCost={manaCost}
            type={type}
            rarity={rarity}
            anchorRect={anchorRect}
          />
        )}
      </>
    );
  }

  // ── Image view ────────────────────────────────────────────────────────────

  // When we have an actual image URL: render a borderless rounded image with no
  // card shell or text — the card art speaks for itself.
  if (displayUrl) {
    return (
      <>
        <div
          ref={rootRef as any}
          className={cn(
            'aspect-[5/7] w-full overflow-hidden rounded-[inherit]',
            onClick && 'cursor-pointer transition-transform hover:scale-105',
            className
          )}
          onClick={onClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {useNextImage ? (
            <div className="relative h-full w-full">
              <Image
                src={displayUrl}
                alt={name}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              />
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={displayUrl}
              alt={name}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          )}
        </div>

        {hovered && anchorRect && previewUrl && (
          <PreviewPortal
            name={name}
            imageUrl={previewUrl}
            manaCost={manaCost}
            type={type}
            rarity={rarity}
            anchorRect={anchorRect}
          />
        )}
      </>
    );
  }

  // No image URL: fall back to the card-shell placeholder with text.
  return (
    <Card
      ref={rootRef as any}
      className={cn(
        'cursor-pointer overflow-hidden transition-all hover:shadow-lg',
        onClick && 'hover:scale-105',
        className
      )}
      onClick={onClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <CardContent className="p-0">
        <div className="flex aspect-[5/7] w-full items-center justify-center bg-muted p-4">
          <p className="text-center text-sm font-semibold">{name}</p>
        </div>
      </CardContent>
    </Card>
  );
}
