'use client';

/**
 * CardVersionPicker — dialog for selecting a card printing.
 *
 * Data-agnostic: caller provides `versions`, `isLoading`, and an `onSelect`
 * callback so any data source (tRPC, fetch, mock) can be used.
 */

import { useState } from 'react';
import Image from 'next/image';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Badge } from './ui/badge';
import { Skeleton } from './ui/skeleton';
import { Input } from './ui/input';
import { Check, ImageOff, Search } from 'lucide-react';

export interface CardVersion {
  scryfallId: string;
  name: string;
  set: string;
  setName?: string | null;
  collectorNumber: string;
  rarity: string;
  imageUrl?: string | null;
}

export interface CardVersionPickerProps {
  cardName: string;
  currentScryfallId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** All available printings. Pass undefined while loading. */
  versions: CardVersion[] | undefined;
  isLoading: boolean;
  /** Called when the user picks a printing. The caller performs the actual swap. */
  onSelect: (scryfallId: string) => void;
  /** When true, the grid is disabled (e.g. a swap mutation is in flight) */
  isPending?: boolean;
}

export function CardVersionPicker({ cardName, currentScryfallId, open, onOpenChange, versions, isLoading, onSelect, isPending = false }: CardVersionPickerProps) {
  const [filter, setFilter] = useState('');

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) setFilter(''); onOpenChange(o); }}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col gap-0 p-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0">
          <DialogTitle>Change Version — {cardName}</DialogTitle>
          <DialogDescription>
            Select a printing to update the art. Gameplay data (oracle text, mana cost, etc.) is unchanged.
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 pb-3 shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input placeholder="Filter by set code or collector number…" value={filter}
              onChange={(e) => setFilter(e.target.value)} className="pl-9" />
          </div>
        </div>

        <div className="overflow-y-auto flex-1 px-6 pb-6">
          {isLoading ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-2">
              {[...Array(10)].map((_, i) => <Skeleton key={i} className="aspect-[5/7] rounded-lg" />)}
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
                return v.set.toLowerCase().includes(q) || v.collectorNumber.toLowerCase().includes(q) || (v.setName ?? '').toLowerCase().includes(q);
              }).map((v) => {
                const isCurrent = v.scryfallId === currentScryfallId;
                return (
                  <button
                    key={v.scryfallId}
                    disabled={isPending}
                    onClick={() => !isCurrent && onSelect(v.scryfallId)}
                    className={[
                      'relative rounded-lg overflow-hidden text-left transition-all select-none',
                      isCurrent ? 'ring-2 ring-primary ring-offset-2 cursor-default' : 'hover:opacity-90 hover:ring-2 hover:ring-muted-foreground hover:ring-offset-1 cursor-pointer',
                      isPending && !isCurrent ? 'opacity-40 pointer-events-none' : '',
                    ].join(' ')}
                  >
                    <div className="aspect-[5/7] bg-muted relative">
                      {v.imageUrl ? (
                        <Image src={v.imageUrl} alt={v.name} fill className="object-cover"
                          sizes="(max-width: 640px) 33vw, (max-width: 768px) 25vw, 20vw" unoptimized />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <ImageOff className="h-6 w-6 text-muted-foreground/40" />
                        </div>
                      )}
                      {isCurrent && (
                        <div className="absolute top-1.5 right-1.5 h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow">
                          <Check className="h-3 w-3" />
                        </div>
                      )}
                    </div>
                    <div className="pt-1 pb-0.5 px-0.5 space-y-0.5">
                      <p className="text-[10px] font-medium leading-tight truncate uppercase tracking-wide text-muted-foreground">
                        {v.set} #{v.collectorNumber}
                      </p>
                      {v.setName && <p className="text-[9px] leading-tight truncate text-muted-foreground/70">{v.setName}</p>}
                      <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 leading-none capitalize">{v.rarity}</Badge>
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
