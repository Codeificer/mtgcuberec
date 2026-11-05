'use client';

/**
 * ListCardVersionPicker — lightweight version picker used in list contexts.
 *
 * Data-agnostic: caller provides `versions`, `isLoading`, and callback props.
 */

import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { MTGCard } from './mtg-card';
import { Skeleton } from './ui/skeleton';

export interface ListCardVersion {
  scryfallId: string;
  name: string;
  set?: string | null;
  setName?: string | null;
  collectorNumber?: string | null;
  rarity: string;
  imageUrl?: string | null;
  previewImageUrl?: string | null;
  manaCost?: string | null;
  type: string;
  colors: string[];
}

export interface ListCardVersionPickerProps {
  cardName: string;
  currentScryfallId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  versions: ListCardVersion[] | undefined;
  isLoading: boolean;
  /** Called when the user picks a version. The caller performs the actual swap. */
  onSelect: (scryfallId: string) => void;
  isPending?: boolean;
}

export function ListCardVersionPicker({ cardName, currentScryfallId, open, onOpenChange, versions, isLoading, onSelect, isPending = false }: ListCardVersionPickerProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Choose a printing — {cardName}</DialogTitle>
        </DialogHeader>

        {isLoading && (
          <div className="flex gap-2 flex-wrap">
            {[...Array(6)].map((_, i) => <Skeleton key={i} className="aspect-[5/7] w-20" />)}
          </div>
        )}

        {versions && (
          <>
            <p className="text-xs text-muted-foreground -mt-2">
              {versions.length} printing{versions.length !== 1 ? 's' : ''} available
            </p>
            <div className="flex flex-wrap gap-2 max-h-[60vh] overflow-y-auto pb-1">
              {versions.map((v) => (
                <button
                  key={v.scryfallId}
                  type="button"
                  disabled={isPending}
                  onClick={() => onSelect(v.scryfallId)}
                  className={[
                    'relative w-20 rounded transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    v.scryfallId === currentScryfallId ? 'ring-2 ring-primary' : '',
                  ].join(' ')}
                  title={`${v.setName ?? ''} #${v.collectorNumber ?? ''} (${v.rarity})`}
                >
                  <MTGCard
                    name={v.name}
                    imageUrl={v.imageUrl ?? undefined}
                    previewImageUrl={v.previewImageUrl ?? undefined}
                    manaCost={v.manaCost ?? undefined}
                    type={v.type}
                    colors={v.colors}
                    rarity={v.rarity}
                  />
                  <p className="text-[9px] text-center text-muted-foreground mt-0.5 leading-tight truncate px-0.5">
                    {v.set?.toUpperCase()}
                  </p>
                </button>
              ))}
            </div>
            <div className="flex justify-end pt-1">
              <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
