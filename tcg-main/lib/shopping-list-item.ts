import type { ShoppingListItem } from "@repo/commerce-links";
import type { TcgCard } from "@/lib/card-search-client";
import type { Game } from "@/lib/site-data";

function priceMinor(value?: string | null): number | null {
  if (!value) return null;
  const amount = Number.parseFloat(value);
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : null;
}

export function shoppingItemFromCard(card: TcgCard, game: Game): ShoppingListItem {
  const regularPriceMinor = priceMinor(card.prices?.usd);
  const foilPriceMinor = priceMinor(card.prices?.usd_foil);
  return {
    gameSlug: game.slug,
    gameName: game.name,
    printingId: card.scryfallId,
    cardName: card.name,
    setCode: card.set,
    setName: card.setName ?? card.set.toUpperCase(),
    collectorNumber: card.collectorNumber ?? "",
    finish: "regular",
    condition: "any",
    quantity: 1,
    unitPriceMinor: regularPriceMinor,
    regularPriceMinor,
    foilPriceMinor,
    currency: "USD",
    imageUrl: card.previewImageUrl ?? card.imageUrl ?? null,
    priceSource: "MTGCubeRec CardCache",
  };
}
