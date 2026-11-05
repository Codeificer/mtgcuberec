'use client';

/**
 * ListCardVersionPicker — core-rec wrapper
 * Wires tRPC (cards.getVersions + lists.swapCardVersion) to the
 * data-agnostic @repo/mtg-ui component.
 */

import { ListCardVersionPicker as BaseListCardVersionPicker } from '@repo/mtg-ui';
export type { ListCardVersionPickerProps, ListCardVersion } from '@repo/mtg-ui';

import { trpc } from '@/lib/trpc/client';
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
    <BaseListCardVersionPicker
      cardName={cardName}
      currentScryfallId={currentScryfallId}
      open={open}
      onOpenChange={onOpenChange}
      versions={versions as any}
      isLoading={isLoading}
      onSelect={(scryfallId) => swap.mutate({ listItemId, newScryfallId: scryfallId })}
      isPending={swap.isPending}
    />
  );
}
