'use client';

/**
 * CardVersionPicker — core-rec wrapper
 * Wires tRPC (cubes.getCardVersions + cubes.swapCardVersion) to the
 * data-agnostic @repo/mtg-ui component.
 */

import { CardVersionPicker as BaseCardVersionPicker } from '@repo/mtg-ui';
export type { CardVersionPickerProps, CardVersion } from '@repo/mtg-ui';

import { trpc } from '@/lib/trpc/client';

interface CardVersionPickerProps {
  cubeCardId: string;
  cardName: string;
  currentScryfallId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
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
    },
  });

  return (
    <BaseCardVersionPicker
      cardName={cardName}
      currentScryfallId={currentScryfallId}
      open={open}
      onOpenChange={onOpenChange}
      versions={versions as any}
      isLoading={isLoading}
      onSelect={(scryfallId) => swapVersion.mutate({ cubeCardId, newScryfallId: scryfallId })}
      isPending={swapVersion.isPending}
    />
  );
}
