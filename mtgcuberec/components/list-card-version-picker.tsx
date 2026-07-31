'use client';

import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { MTGCard } from '@/components/mtg-card';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';

interface ListCardVersionPickerProps {
  listItemId: string;
  cardName: string;
  currentScryfallId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSwapped: () => void;
}

export function ListCardVersionPicker({
  listItemId,
  cardName,
  currentScryfallId,
  open,
  onOpenChange,
  onSwapped,
}: ListCardVersionPickerProps) {
  const { toast } = useToast();
  const { data: versions, isLoading } = trpc.cards.getVersions.useQuery(
    { name: cardName },
    { enabled: open },
  );

  const swap = trpc.lists.swapCardVersion.useMutation({
    onSuccess: () => {
      toast({ title: 'Version updated' });
      onOpenChange(false);
      onSwapped();
    },
    onError: (e) =>
      toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            Choose a printing — {cardName}
          </DialogTitle>
        </DialogHeader>

        {isLoading && (
          <div className="flex gap-2 flex-wrap">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="aspect-[5/7] w-20" />
            ))}
          </div>
        )}

        {versions && (
          <>
            <p className="text-xs text-muted-foreground -mt-2">
              {versions.length} printing{versions.length !== 1 ? 's' : ''} available
            </p>
            <div className="flex flex-wrap gap-2 max-h-[60vh] overflow-y-auto pb-1">
              {versions.map((v: any) => (
                <button
                  key={v.scryfallId}
                  type="button"
                  disabled={swap.isLoading}
                  onClick={() =>
                    swap.mutate({ listItemId, newScryfallId: v.scryfallId })
                  }
                  className={[
                    'relative w-20 rounded transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    v.scryfallId === currentScryfallId
                      ? 'ring-2 ring-primary'
                      : '',
                  ].join(' ')}
                  title={`${v.setName} #${v.collectorNumber} (${v.rarity})`}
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
              <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
