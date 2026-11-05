export type MarketplaceSampleSeller = {
  key: string;
  id?: string;
  email: string;
  name: string;
  accountSlug: string;
  sellerSlug: string;
  displayName: string;
  bio: string;
  addresses: readonly {
    address1: string;
    city: string;
    region: string;
    postalCode: string;
    latitude: number;
    longitude: number;
  }[];
};

export type MarketplaceSampleCard = {
  gameSlug: "magic-the-gathering";
  catalogProvider: "scryfall";
  providerPrintingId: string;
  cardName: string;
  cardSlug: string;
  setCode: string;
  setName: string;
  collectorNumber: string;
  imageUrl: string;
  samplePriceMinor: number;
};

export type MarketplaceSampleInventory = {
  catalog: MarketplaceSampleCard;
  finish: "NONFOIL";
  language: "en";
  condition: "NEAR_MINT" | "LIGHTLY_PLAYED" | "MODERATELY_PLAYED";
  quantity: number;
  unitPriceMinor: number;
};

export type MarketplaceSampleOrder = {
  key: string;
  sellerKey: string;
  buyerKey: string;
  inventoryIndex: number;
  quantity: number;
  state: "PAID" | "PROCESSING" | "SHIPPED" | "DELIVERED";
  payoutState: "PENDING" | "HELD" | "READY" | "PAID" | "FAILED" | "REVERSED";
};

export type MarketplaceSampleCase = {
  key: string;
  orderKey: string;
  category:
    | "ITEM_NOT_RECEIVED"
    | "ITEM_NOT_AS_DESCRIBED"
    | "DAMAGED_ITEM"
    | "COUNTERFEIT_CONCERN"
    | "CANCELLATION"
    | "REFUND"
    | "PAYMENT_OR_SCAM_CONCERN"
    | "OTHER";
  subject: string;
  message: string;
  status:
    | "OPEN"
    | "AWAITING_BUYER"
    | "AWAITING_SELLER"
    | "UNDER_REVIEW"
    | "RESOLVED"
    | "CLOSED";
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  assignedTo: string | null;
  responses: readonly {
    authorType: "BUYER" | "SELLER" | "MODERATOR";
    message: string;
  }[];
  resolution: string | null;
  risk: {
    score: number;
    level: "LOW" | "REVIEW" | "HIGH";
    signals: readonly {
      code: string;
      label: string;
      weight: number;
      subject: "BUYER" | "SELLER" | "ORDER";
    }[];
    summary: string;
  };
};

export const MARKETPLACE_SAMPLE_SEED_VERSION: string;
export const MARKETPLACE_SAMPLE_SELLERS: readonly MarketplaceSampleSeller[];
export const MARKETPLACE_SAMPLE_ORDERS: readonly MarketplaceSampleOrder[];
export const MARKETPLACE_SAMPLE_CASES: readonly MarketplaceSampleCase[];
export const MARKETPLACE_SAMPLE_CARDS: readonly MarketplaceSampleCard[];
export function inventoryForSampleSeller(
  sellerIndex: number,
): MarketplaceSampleInventory[];
