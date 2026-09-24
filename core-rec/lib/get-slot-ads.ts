import { db } from '@/lib/db';
import type { AdUnitData } from '@/components/ad-unit';

/**
 * Server-side helper: fetch all active ad units for a named slot.
 * Call this from async Server Components and pass the result to <AdSlot>.
 */
export async function getSlotAds(slotKey: string): Promise<AdUnitData[]> {
  const placements = await db.adPlacement.findMany({
    where: { slotKey, isActive: true, adUnit: { isActive: true } },
    orderBy: { position: 'asc' },
    include: { adUnit: true },
  });
  return placements.map((p) => p.adUnit);
}
