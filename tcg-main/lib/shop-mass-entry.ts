import type { ShoppingListItem } from "@repo/commerce-links";
import type { DeckEntry } from "@repo/mtg-deck-import";
import type { PublicOfferDto } from "@repo/marketplace-contracts";

export type MassEntryRequestRow = { name: string; quantity: number };
export type MassEntryResolvedRow = {
  key: string;
  name: string;
  requestedQuantity: number;
  quantity: number;
  status: "matched" | "partial" | "unavailable";
  offer: PublicOfferDto | null;
  shoppingItem: ShoppingListItem | null;
};

export type MassEntryOptimization = {
  offers: Array<{ key: string; quantity: number; offer: PublicOfferDto }>;
  cardCostMinor: number;
  shippingCostMinor: number;
  sellerGroupCostMinor: number;
  totalMinor: number;
  sellerCount: number;
  fulfilled: number;
  requested: number;
};

export function mergeMassEntryCards(cards: DeckEntry[]): MassEntryRequestRow[] {
  const merged = new Map<string, MassEntryRequestRow>();
  for (const card of cards) {
    const name = card.name.trim().replace(/\s+/g, " ");
    if (!name) continue;
    const key = name.toLocaleLowerCase();
    const current = merged.get(key);
    if (current)
      current.quantity = Math.min(99, current.quantity + card.quantity);
    else
      merged.set(key, {
        name,
        quantity: Math.min(99, Math.max(1, card.quantity)),
      });
  }
  return [...merged.values()].slice(0, 50);
}

export function massEntryTotals(rows: MassEntryResolvedRow[]) {
  return rows.reduce(
    (totals, row) => {
      totals.requested += row.requestedQuantity;
      if (row.offer) {
        totals.available += row.quantity;
        totals.unavailable += Math.max(0, row.requestedQuantity - row.quantity);
        totals.subtotalMinor += row.quantity * row.offer.unitPriceMinor;
      } else totals.unavailable += row.requestedQuantity;
      return totals;
    },
    { requested: 0, available: 0, unavailable: 0, subtotalMinor: 0 },
  );
}

export function conditionPreferenceLabel(value: string) {
  return (
    (
      {
        NEAR_MINT: "Near mint",
        LIGHTLY_PLAYED: "Lightly played",
        MODERATELY_PLAYED: "Moderately played",
        HEAVILY_PLAYED: "Heavily played",
        DAMAGED: "Damaged",
      } as Record<string, string>
    )[value] ?? value.replaceAll("_", " ").toLocaleLowerCase()
  );
}
