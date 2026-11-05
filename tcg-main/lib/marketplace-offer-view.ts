import type {
  CardCondition,
  PublicOfferDto,
} from "@repo/marketplace-contracts";

export const ALL_OFFER_CONDITIONS = "ALL" as const;

export const OFFER_CONDITION_OPTIONS: ReadonlyArray<{
  value: typeof ALL_OFFER_CONDITIONS | CardCondition;
  label: string;
}> = [
  { value: ALL_OFFER_CONDITIONS, label: "All conditions" },
  { value: "NEAR_MINT", label: "Near mint" },
  { value: "LIGHTLY_PLAYED", label: "Lightly played" },
  { value: "MODERATELY_PLAYED", label: "Moderately played" },
  { value: "HEAVILY_PLAYED", label: "Heavily played" },
  { value: "DAMAGED", label: "Damaged" },
];

export type OfferConditionFilter = typeof ALL_OFFER_CONDITIONS | CardCondition;

export type OfferSort = "landed" | "card" | "rating" | "handling";

export function filterOffersByCondition(
  offers: PublicOfferDto[],
  condition: OfferConditionFilter,
) {
  if (condition === ALL_OFFER_CONDITIONS) return offers;
  return offers.filter((offer) => offer.condition === condition);
}

export function sortMarketplaceOffers(
  offers: PublicOfferDto[],
  sort: OfferSort,
) {
  return [...offers].sort((a, b) => {
    if (sort === "card") return a.unitPriceMinor - b.unitPriceMinor;
    if (sort === "rating")
      return b.seller.ratingAverage - a.seller.ratingAverage;
    if (sort === "handling") return a.handlingDays - b.handlingDays;
    return (
      a.unitPriceMinor +
      a.shippingFromMinor -
      (b.unitPriceMinor + b.shippingFromMinor)
    );
  });
}

export type PrintingOfferGroup = {
  printingId: string;
  cardName: string;
  setCode: string;
  setName: string;
  collectorNumber: string;
  offers: PublicOfferDto[];
};

export function groupOffersByPrinting(offers: PublicOfferDto[]) {
  const groups = new Map<string, PrintingOfferGroup>();
  for (const offer of offers) {
    const printingId = offer.catalog.providerPrintingId;
    const group = groups.get(printingId);
    if (group) {
      group.offers.push(offer);
      continue;
    }
    groups.set(printingId, {
      printingId,
      cardName: offer.catalog.cardName,
      setCode: offer.catalog.setCode,
      setName: offer.catalog.setName,
      collectorNumber: offer.catalog.collectorNumber,
      offers: [offer],
    });
  }
  return [...groups.values()];
}
