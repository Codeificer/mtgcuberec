'use client';

import { useState } from 'react';
import Image from 'next/image';
import { trpc } from '@/lib/trpc/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Check, ImageOff, Search } from 'lucide-react';

interface CardVersionPickerProps {
  /** CubeCard row id */
  cubeCardId: string;
  /** Card name used to fetch all printings */
  cardName: string;
  /** Currently selected Scryfall ID — highlighted in the grid */
  currentScryfallId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after a version is successfully swapped */
  onSwapped?: () => void;
}

export function CardVersionPicker({
  cubeCardId,
  cardName,
  currentScryfallId,
  open,
  onOpenChange,
  onSwapped,
}: CardVersionPickerProps) {
  const [swappingId, setSwappingId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  const utils = trpc.useUtils();

  const { data: versions, isLoading } = trpc.cubes.getCardVersions.useQuery(
    { name: cardName },
    { enabled: open },
  );

  const swapVersion = trpc.cubes.swapCardVersion.useMutation({
    onSuccess: () => {
      utils.cubes.getCards.invalidate();
      onSwapped?.();
      onOpenChange(false);
      setSwappingId(null);
    },
    onError: () => {
      setSwappingId(null);
    },
  });

  function handleSelect(scryfallId: string) {
    if (scryfallId === currentScryfallId || swappingId) return;
    setSwappingId(scryfallId);
    swapVersion.mutate({ cubeCardId, newScryfallId: scryfallId });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) setFilter(''); onOpenChange(o); }}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col gap-0 p-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0">
          <DialogTitle>Change Version — {cardName}</DialogTitle>
          <DialogDescription>
            Select a printing to update the art. Gameplay data (oracle text, mana cost, etc.) is unchanged.
          </DialogDescription>
        </DialogHeader>

        {/* Filter input */}
        <div className="px-6 pb-3 shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Filter by set code or collector number…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <div className="overflow-y-auto flex-1 px-6 pb-6">
          {isLoading ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-2">
              {[...Array(10)].map((_, i) => (
                <Skeleton key={i} className="aspect-[5/7] rounded-lg" />
              ))}
            </div>
          ) : !versions?.length ? (
            <div className="py-12 text-center text-muted-foreground">
              <ImageOff className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">No other printings found in the card database.</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-2">
              {versions.filter((v) => {
                if (!filter.trim()) return true;
                const q = filter.trim().toLowerCase();
                return (
                  v.set.toLowerCase().includes(q) ||
                  v.collectorNumber.toLowerCase().includes(q) ||
                  (v.setName ?? '').toLowerCase().includes(q)
                );
              }).map((v) => {
                const isCurrent = v.scryfallId === currentScryfallId;
                const isSwapping = swappingId === v.scryfallId;
                return (
                  <button
                    key={v.scryfallId}
                    disabled={!!swappingId}
                    onClick={() => handleSelect(v.scryfallId)}
                    className={[
                      'relative rounded-lg overflow-hidden text-left transition-all select-none',
                      isCurrent
                        ? 'ring-2 ring-primary ring-offset-2 cursor-default'
                        : 'hover:opacity-90 hover:ring-2 hover:ring-muted-foreground hover:ring-offset-1 cursor-pointer',
                      swappingId && !isSwapping ? 'opacity-40 pointer-events-none' : '',
                    ].join(' ')}
                  >
                    {/* Card image */}
                    <div className="aspect-[5/7] bg-muted relative">
                      {v.imageUrl ? (
                        <Image
                          src={v.imageUrl}
                          alt={v.name}
                          fill
                          className="object-cover"
                          sizes="(max-width: 640px) 33vw, (max-width: 768px) 25vw, 20vw"
                          unoptimized
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <ImageOff className="h-6 w-6 text-muted-foreground/40" />
                        </div>
                      )}

                      {/* Current-selection checkmark */}
                      {isCurrent && (
                        <div className="absolute top-1.5 right-1.5 h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow">
                          <Check className="h-3 w-3" />
                        </div>
                      )}

                      {/* Loading spinner overlay */}
                      {isSwapping && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <div className="h-5 w-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                        </div>
                      )}
                    </div>

                    {/* Set + collector info */}
                    <div className="pt-1 pb-0.5 px-0.5 space-y-0.5">
                      <p className="text-[10px] font-medium leading-tight truncate uppercase tracking-wide text-muted-foreground">
                        {v.set} #{v.collectorNumber}
                      </p>
                      {v.setName && (
                        <p className="text-[9px] leading-tight truncate text-muted-foreground/70">
                          {v.setName}
                        </p>
                      )}
                      <Badge
                        variant="outline"
                        className="text-[9px] px-1 py-0 h-4 leading-none capitalize"
                      >
                        {v.rarity}
                      </Badge>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
