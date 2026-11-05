import "server-only";
import { inventoryInputSchema } from "@repo/marketplace-contracts";
import { searchCards } from "@/lib/card-search-client";
import { cardSlug } from "@/lib/game-routes";
import { marketplacePhotoUrlsAreOwned } from "@/lib/listing-images";

/** Resolve every seller-supplied row against the read-only card catalog boundary. */
export async function resolveAuthoritativeInventoryInput(body: unknown) {
  const input = inventoryInputSchema.parse(body);
  const photoBase = (
    process.env.R2_PUBLIC_URL ??
    process.env.S3_PUBLIC_URL ??
    ""
  ).replace(/\/$/, "");
  if (!marketplacePhotoUrlsAreOwned(input.photoUrls, photoBase)) {
    throw new Error("invalid_photo_reference");
  }
  if (input.itemType === "ACCESSORY") return input;
  if (
    input.catalog.gameSlug !== "magic-the-gathering" ||
    input.catalog.catalogProvider !== "scryfall"
  ) {
    throw new Error("unsupported_catalog");
  }
  const result = await searchCards({
    q: input.catalog.cardName,
    set: input.catalog.setCode,
    collectorNumber: input.catalog.collectorNumber,
    includePrintings: true,
    pageSize: 100,
  });
  const card = result.items.find(
    (item) => item.scryfallId === input.catalog.providerPrintingId,
  );
  if (!card?.collectorNumber || !card.setName)
    throw new Error("printing_not_found");
  return {
    ...input,
    itemType: "CARD" as const,
    catalog: {
      itemType: "CARD" as const,
      gameSlug: "magic-the-gathering" as const,
      catalogProvider: "scryfall" as const,
      providerPrintingId: card.scryfallId,
      cardName: card.name,
      cardSlug: cardSlug(card.name),
      setCode: card.set.toLowerCase(),
      setName: card.setName,
      collectorNumber: card.collectorNumber,
      imageUrl: card.imageUrl ?? card.previewImageUrl ?? null,
    },
  };
}
