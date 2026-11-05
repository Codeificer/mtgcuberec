import "server-only";
import { unstable_noStore as noStore } from "next/cache";
import { getCoreDb } from "@repo/core-db";
import {
  normalizeTcgImageAd,
  type TcgAdSlotKey,
  type TcgImageAd,
} from "@repo/tcg-config";

export async function getTcgSlotAd(
  slotKey: TcgAdSlotKey,
): Promise<TcgImageAd | null> {
  noStore();
  try {
    const placement = await getCoreDb().adPlacement.findFirst({
      where: {
        slotKey,
        isActive: true,
        adUnit: {
          isActive: true,
          adType: { in: ["custom_image", "shop_cards"] },
        },
      },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      select: {
        adUnit: {
          select: {
            id: true,
            name: true,
            adType: true,
            imageUrl: true,
            linkUrl: true,
            altText: true,
            creativeData: true,
            isActive: true,
          },
        },
      },
    });
    return normalizeTcgImageAd(placement?.adUnit);
  } catch (error) {
    console.warn(`[TCGRec advertising] using house ad for ${slotKey}`, error);
    return null;
  }
}
