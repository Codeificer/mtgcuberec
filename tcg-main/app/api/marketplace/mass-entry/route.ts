import { NextRequest, NextResponse } from "next/server";
import type {
  ShoppingListCondition,
  ShoppingListFinish,
  ShoppingListItem,
} from "@repo/commerce-links";
import { optimizeMultiSellerCart } from "@repo/commerce-links";
import {
  marketplaceMassEntrySchema,
  type PublicOfferDto,
} from "@repo/marketplace-contracts";
import { searchCards, type TcgCard } from "@/lib/card-search-client";
import { listPublicOffers } from "@/lib/marketplace-public";
import type {
  MassEntryOptimization,
  MassEntryResolvedRow,
} from "@/lib/shop-mass-entry";
import { shoppingItemFromCard } from "@/lib/shopping-list-item";
import { getGame } from "@/lib/site-data";

const game = getGame("magic-the-gathering")!;

function shoppingFinish(finish: string): ShoppingListFinish {
  return finish === "FOIL" || finish === "ETCHED" ? "foil" : "regular";
}

function shoppingCondition(condition: string): ShoppingListCondition {
  return (
    (
      {
        NEAR_MINT: "near-mint",
        LIGHTLY_PLAYED: "lightly-played",
        MODERATELY_PLAYED: "moderately-played",
        HEAVILY_PLAYED: "heavily-played",
        DAMAGED: "damaged",
      } as Record<string, ShoppingListCondition>
    )[condition] ?? "any"
  );
}

function itemFromOffer(offer: PublicOfferDto): ShoppingListItem {
  return {
    gameSlug: game.slug,
    gameName: game.name,
    printingId: offer.catalog.providerPrintingId,
    cardName: offer.catalog.cardName,
    setCode: offer.catalog.setCode.toUpperCase(),
    setName: offer.catalog.setName,
    collectorNumber: offer.catalog.collectorNumber,
    finish: shoppingFinish(offer.finish),
    condition: shoppingCondition(offer.condition),
    quantity: 1,
    unitPriceMinor: offer.unitPriceMinor,
    regularPriceMinor: offer.finish === "NONFOIL" ? offer.unitPriceMinor : null,
    foilPriceMinor: offer.finish === "NONFOIL" ? null : offer.unitPriceMinor,
    currency: offer.currency,
    imageUrl: offer.catalog.imageUrl ?? null,
    priceSource: "TCGRec seller offer",
  };
}

async function catalogFallback(name: string): Promise<TcgCard | null> {
  const result = await searchCards({
    q: name,
    includePrintings: true,
    pageSize: 12,
  });
  const normalized = name.toLocaleLowerCase();
  return (
    result.items.find((card) => card.name.toLocaleLowerCase() === normalized) ??
    null
  );
}

export async function POST(request: NextRequest) {
  try {
    const input = marketplaceMassEntrySchema.parse(await request.json());
    const candidates = new Map<string, PublicOfferDto[]>();
    const rows = await Promise.all(
      input.entries.map(async (entry): Promise<MassEntryResolvedRow> => {
        const result = await listPublicOffers({
          game: game.slug,
          cardName: entry.name,
          sort: "landed",
          limit: 50,
        });
        const offers = result.offers
          .filter(
            (offer) =>
              input.finishes.includes(offer.finish) &&
              input.conditions.includes(offer.condition),
          )
          .sort(
            (a, b) =>
              a.unitPriceMinor +
              a.shippingFromMinor -
              (b.unitPriceMinor + b.shippingFromMinor),
          );
        candidates.set(entry.name.toLocaleLowerCase(), offers);
        const offer =
          offers.find(
            (candidate) =>
              Math.min(
                candidate.maximumQuantity,
                candidate.availableQuantity,
              ) >= entry.quantity,
          ) ??
          [...offers].sort((a, b) => {
            const availability =
              Math.min(b.maximumQuantity, b.availableQuantity) -
              Math.min(a.maximumQuantity, a.availableQuantity);
            return (
              availability ||
              a.unitPriceMinor +
                a.shippingFromMinor -
                (b.unitPriceMinor + b.shippingFromMinor)
            );
          })[0] ??
          null;
        if (offer) {
          const quantity = Math.min(
            entry.quantity,
            offer.maximumQuantity,
            offer.availableQuantity,
          );
          return {
            key: entry.name.toLocaleLowerCase(),
            name: offer.catalog.cardName,
            requestedQuantity: entry.quantity,
            quantity,
            status: quantity < entry.quantity ? "partial" : "matched",
            offer,
            shoppingItem: itemFromOffer(offer),
          };
        }
        const card = await catalogFallback(entry.name);
        return {
          key: entry.name.toLocaleLowerCase(),
          name: card?.name ?? entry.name,
          requestedQuantity: entry.quantity,
          quantity: 0,
          status: "unavailable",
          offer: null,
          shoppingItem: card ? shoppingItemFromCard(card, game) : null,
        };
      }),
    );
    const offerLookup = new Map<string, PublicOfferDto>();
    const optimized = optimizeMultiSellerCart({
      needs: input.entries.map((entry) => ({
        key: entry.name.toLocaleLowerCase(),
        quantity: entry.quantity,
      })),
      offers: [...candidates.entries()].flatMap(([needKey, offers]) =>
        offers.slice(0, 12).map((offer) => {
          offerLookup.set(offer.id, offer);
          return {
            id: offer.id,
            needKey,
            sellerId: offer.seller.slug,
            unitPriceMinor: offer.unitPriceMinor,
            shippingMinor: offer.shippingFromMinor,
            availableQuantity: Math.min(
              offer.availableQuantity,
              offer.maximumQuantity,
            ),
          };
        }),
      ),
      sellerGroupCostMinor: 75,
      maxSellers: 12,
    });
    const optimization: MassEntryOptimization = {
      offers: optimized.selected
        .map((selection) => ({
          key: selection.needKey,
          quantity: selection.quantity,
          offer: offerLookup.get(selection.id)!,
        }))
        .filter((selection) => Boolean(selection.offer)),
      cardCostMinor: optimized.cardCostMinor,
      shippingCostMinor: optimized.shippingCostMinor,
      sellerGroupCostMinor: optimized.sellerGroupCostMinor,
      totalMinor: optimized.totalMinor,
      sellerCount: optimized.sellerCount,
      fulfilled: optimized.fulfilled,
      requested: optimized.requested,
    };
    return NextResponse.json({ rows, optimization });
  } catch (error) {
    if (error && typeof error === "object" && "issues" in error) {
      return NextResponse.json(
        { error: "Check the card list and shopping preferences." },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "The marketplace list could not be resolved." },
      { status: 500 },
    );
  }
}
