'use client';

/**
 * AdSlot — core-rec wrapper
 * Wires trpc.ads.getSlotAds (client-side fallback) to the
 * data-agnostic @repo/mtg-ui AdSlot component.
 *
 * Usage:
 *   // Server-prefetched (no client query):
 *   <AdSlot slotKey="homepage_banner" initialAds={ads} />
 *
 *   // Client-only (triggers tRPC query):
 *   <AdSlot slotKey="cube_page_footer" />
 */

import { AdSlot as BaseAdSlot } from '@repo/mtg-ui';
export type { AdSlotProps, AdUnitData } from '@repo/mtg-ui';

import { trpc } from '@/lib/trpc/client';
import type { AdUnitData } from '@repo/mtg-ui';

interface AdSlotProps {
  slotKey: string;
  initialAds?: AdUnitData[];
  className?: string;
  adClassName?: string;
}

export function AdSlot({ slotKey, initialAds, className, adClassName }: AdSlotProps) {
  const { data: fetchedAds } = trpc.ads.getSlotAds.useQuery(
    { slotKey },
    {
      enabled: initialAds === undefined,
      staleTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
    },
  );

  const ads = initialAds ?? (fetchedAds as AdUnitData[] | undefined);

  return <BaseAdSlot ads={ads} className={className} adClassName={adClassName} />;
}
