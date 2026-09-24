'use client';

/**
 * CubePurchaseModal
 *
 * A two-tab modal for buying a cube:
 *   "Full Cube"    — buy all cards via TCGPlayer Mass Entry (public, no login needed)
 *   "Missing Only" — buy only the cards you don't own (requires login + collection data)
 *
 * Seller links:
 *   • TCGPlayer (Mass Entry) — pre-populated cart URL
 *   • Card Kingdom            — search by card name (individual card fallback)
 *   • Manapool                — per-card search URL
 */

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ShoppingCart, ExternalLink, Package, AlertCircle, ChevronDown, ChevronUp, Lock } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';

// ── Price formatting ──────────────────────────────────────────────────────────

function fmt(n: number | null | undefined): string {
  if (n == null) return '—';
  return `$${n.toFixed(2)}`;
}

// ── Sub-components ────────────────────────────────────────────────────────────

/** Summary stat box */
function Stat({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex flex-col items-center rounded-lg border bg-muted/30 px-4 py-3">
      <span className={`text-xl font-bold tabular-nums ${muted ? 'text-muted-foreground' : ''}`}>
        {value}
      </span>
      <span className="text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}

/** Individual card row in the shopping list */
function CardRow({
  name,
  imageUrl,
  price,
  owned,
}: {
  name: string;
  imageUrl?: string | null;
  price: number | null;
  owned?: boolean;
}) {
  return (
    <div className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 ${owned ? 'opacity-40' : 'hover:bg-muted/40'}`}>
      {/* Thumbnail */}
      <div className="relative h-9 w-6 shrink-0 overflow-hidden rounded-sm border bg-muted">
        {imageUrl ? (
          <Image src={imageUrl} alt="" fill className="object-cover" unoptimized />
        ) : (
          <div className="flex h-full items-center justify-center text-[8px] text-muted-foreground">
            MTG
          </div>
        )}
      </div>

      {/* Name */}
      <span className="min-w-0 flex-1 truncate text-xs">{name}</span>

      {/* Owned badge */}
      {owned && (
        <Badge variant="outline" className="shrink-0 text-[10px] text-green-600 border-green-300">
          owned
        </Badge>
      )}

      {/* Price */}
      <span className={`shrink-0 text-xs tabular-nums font-medium ${price == null ? 'text-muted-foreground' : ''}`}>
        {fmt(price)}
      </span>

      {/* Per-card TCGPlayer link */}
      <a
        href={`https://www.tcgplayer.com/search/magic/product?q=${encodeURIComponent(name)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="shrink-0 text-muted-foreground hover:text-primary"
        title="TCGPlayer"
      >
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </div>
  );
}

/** Skeleton placeholder for loading states */
function LoadingSkeleton() {
  return (
    <div className="space-y-2 p-2">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="flex items-center gap-2.5 px-2">
          <Skeleton className="h-9 w-6 rounded-sm shrink-0" />
          <Skeleton className="h-3.5 flex-1" />
          <Skeleton className="h-3.5 w-12 shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** Seller action buttons row */
function SellerButtons({
  massEntryUrl,
  cards,
  label,
}: {
  massEntryUrl: string;
  cards: { name: string }[];
  label: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">Buy {label} at:</p>
      <div className="flex flex-wrap gap-2">
        <a
          href={massEntryUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#E35A1B] px-3 py-2
                     text-sm font-semibold text-white transition-colors hover:bg-[#c94e17]"
        >
          <ShoppingCart className="h-4 w-4" />
          TCGPlayer Mass Entry
          <ExternalLink className="h-3.5 w-3.5 opacity-70" />
        </a>

        <a
          href="https://www.cardkingdom.com/builder"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-2
                     text-sm font-semibold transition-colors hover:bg-muted"
        >
          <Package className="h-4 w-4" />
          Card Kingdom
          <ExternalLink className="h-3.5 w-3.5 opacity-50" />
        </a>

        <a
          href={`https://manapool.com/magic/cards?q=${encodeURIComponent(cards.map(c => c.name).join(' OR '))}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-2
                     text-sm font-semibold transition-colors hover:bg-muted"
        >
          Mana Pool
          <ExternalLink className="h-3.5 w-3.5 opacity-50" />
        </a>
      </div>
    </div>
  );
}

// ── Full cube tab ─────────────────────────────────────────────────────────────

function FullCubeTab({ cubeId }: { cubeId: string }) {
  const [showAll, setShowAll] = useState(false);
  const { data, isLoading } = trpc.shopping.buildCost.useQuery(
    { cubeId },
    { staleTime: 5 * 60 * 1000 },
  );

  if (isLoading) return <LoadingSkeleton />;
  if (!data) return <p className="p-4 text-sm text-muted-foreground">Unable to load pricing data.</p>;

  const displayItems = showAll ? data.topExpensive : data.topExpensive.slice(0, 5);

  return (
    <div className="space-y-4">
      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Est. Total" value={fmt(data.totalCost)} />
        <Stat label="Avg / Card" value={fmt(data.avgCardCost)} />
        <Stat label="Priced" value={`${data.pricedCards}/${data.totalCards}`} muted />
      </div>

      {data.unpricedCards > 0 && (
        <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {data.unpricedCards} card{data.unpricedCards !== 1 ? 's' : ''} have no price data — actual cost may be higher.
        </div>
      )}

      <Separator />

      {/* Most expensive cards */}
      <div>
        <p className="mb-1.5 px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Most Expensive Cards
        </p>
        <ScrollArea className="max-h-48">
          <div className="space-y-0.5">
            {displayItems.map((card) => (
              <CardRow
                key={card.scryfallId}
                name={card.name}
                imageUrl={card.imageUrl}
                price={card.price}
              />
            ))}
          </div>
        </ScrollArea>
        {data.topExpensive.length > 5 && (
          <button
            onClick={() => setShowAll((v) => !v)}
            className="mt-1 flex w-full items-center justify-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            {showAll ? (
              <><ChevronUp className="h-3.5 w-3.5" />Show less</>
            ) : (
              <><ChevronDown className="h-3.5 w-3.5" />Show all {data.topExpensive.length} most expensive</>
            )}
          </button>
        )}
      </div>

      <Separator />

      {/* Seller buttons */}
      <SellerButtons
        massEntryUrl={data.massEntryUrl}
        cards={[]}
        label={`all ${data.totalCards} cards`}
      />
    </div>
  );
}

// ── Missing cards tab ─────────────────────────────────────────────────────────

function MissingCardsTab({ cubeId }: { cubeId: string }) {
  const { status } = useSession();
  const [showAll, setShowAll] = useState(false);

  const { data, isLoading } = trpc.shopping.buyMissing.useQuery(
    { cubeId },
    {
      enabled: status === 'authenticated',
      staleTime: 5 * 60 * 1000,
    },
  );

  if (status === 'unauthenticated') {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
        <Lock className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm font-medium">Sign in to see your missing cards</p>
        <p className="text-xs text-muted-foreground max-w-xs">
          Once you&apos;ve marked cards as owned in your collection, we&apos;ll show only what you still need to buy.
        </p>
        <Button asChild size="sm" className="mt-1">
          <Link href="/auth/signin">Sign In</Link>
        </Button>
      </div>
    );
  }

  if (status === 'loading' || isLoading) return <LoadingSkeleton />;
  if (!data) return <p className="p-4 text-sm text-muted-foreground">Unable to load collection data.</p>;

  if (data.missingCount === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <ShoppingCart className="h-8 w-8 text-green-500" />
        <p className="text-sm font-medium">You own all cards in this cube! 🎉</p>
        <p className="text-xs text-muted-foreground">Your collection is complete for this cube.</p>
      </div>
    );
  }

  const displayItems = showAll ? data.items : data.items.slice(0, 8);

  return (
    <div className="space-y-4">
      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Missing" value={String(data.missingCount)} />
        <Stat label="Est. Cost" value={fmt(data.totalCost)} />
        <Stat
          label="Owned"
          value={`${(data.items.length === 0 ? 0 : 100 - Math.round((data.missingCount / (data.missingCount + (data.items.length - data.missingCount))) * 100))}%`}
          muted
        />
      </div>

      <Separator />

      {/* Missing card list */}
      <div>
        <p className="mb-1.5 px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Cards to Buy ({data.missingCount})
        </p>
        <ScrollArea className="max-h-52">
          <div className="space-y-0.5">
            {displayItems.map((card) => (
              <CardRow
                key={card.scryfallId}
                name={card.name}
                imageUrl={card.imageUrl}
                price={card.price}
              />
            ))}
          </div>
        </ScrollArea>
        {data.items.length > 8 && (
          <button
            onClick={() => setShowAll((v) => !v)}
            className="mt-1 flex w-full items-center justify-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            {showAll ? (
              <><ChevronUp className="h-3.5 w-3.5" />Show less</>
            ) : (
              <><ChevronDown className="h-3.5 w-3.5" />Show all {data.missingCount} missing cards</>
            )}
          </button>
        )}
      </div>

      <Separator />

      {/* Seller buttons — missing only */}
      <SellerButtons
        massEntryUrl={data.massEntryUrl}
        cards={data.items}
        label={`${data.missingCount} missing cards`}
      />

      <p className="text-center text-[11px] text-muted-foreground">
        Based on your{' '}
        <Link href="/profile" className="underline hover:text-foreground">
          collection
        </Link>
        . Mark cards as owned there to keep this list accurate.
      </p>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

interface Props {
  cubeId: string;
  cubeName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CubePurchaseModal({ cubeId, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-[#E35A1B]" />
            Purchase This Cube
          </DialogTitle>
          <DialogDescription>
            Estimated prices from{' '}
            <a
              href="https://scryfall.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Scryfall
            </a>{' '}
            market data. Actual prices may vary.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="full">
          <TabsList className="w-full">
            <TabsTrigger value="full" className="flex-1">
              Full Cube
            </TabsTrigger>
            <TabsTrigger value="missing" className="flex-1">
              Missing Cards Only
            </TabsTrigger>
          </TabsList>

          <TabsContent value="full" className="mt-4">
            <FullCubeTab cubeId={cubeId} />
          </TabsContent>

          <TabsContent value="missing" className="mt-4">
            <MissingCardsTab cubeId={cubeId} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
