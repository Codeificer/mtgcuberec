'use client';

/**
 * AdSlot
 * Renders active ad units for a named placement slot.
 *
 * Two usage patterns:
 *
 * 1. Server-component pages — pass `initialAds` fetched server-side so the ad
 *    renders immediately without a client round-trip:
 *
 *      const ads = await getSlotAds('homepage_banner');
 *      <AdSlot slotKey="homepage_banner" initialAds={ads} />
 *
 * 2. Client-only pages — omit `initialAds` and the component fetches via tRPC:
 *
 *      <AdSlot slotKey="cube_page_footer" />
 */

import { trpc } from '@/lib/trpc/client';
import { AdUnit, type AdUnitData } from '@/components/ad-unit';

interface AdSlotProps {
  slotKey: string;
  /** Pre-fetched ads from a server component — skips the client fetch. */
  initialAds?: AdUnitData[];
  /** Wrapper class for the slot container */
  className?: string;
  /** Class forwarded to each AdUnit */
  adClassName?: string;
}

export function AdSlot({ slotKey, initialAds, className, adClassName }: AdSlotProps) {
  // Only run the client query when no server-prefetched ads were supplied.
  const { data: fetchedAds } = trpc.ads.getSlotAds.useQuery(
    { slotKey },
    {
      enabled: initialAds === undefined,
      staleTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
    },
  );

  const ads = initialAds ?? fetchedAds;

  if (!ads || ads.length === 0) return null;

  return (
    <div className={className}>
      {ads.map((ad) => (
        <AdUnit key={ad.id} ad={ad} className={adClassName} />
      ))}
    </div>
  );
}
