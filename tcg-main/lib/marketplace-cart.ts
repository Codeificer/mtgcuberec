import "server-only";
import {
  getMarketplaceIdentity,
  marketplaceActor,
  marketplaceClient,
} from "@/lib/marketplace-server";
import { readMarketplaceCartId } from "@/lib/cart-session";

export type MarketplaceCartLine = {
  id: string;
  offerId: string;
  offerSlug: string;
  itemType: "CARD" | "ACCESSORY";
  title: string;
  printing: string;
  finish: string | null;
  condition: string;
  quantity: number;
  unitPriceMinor: number;
  totalMinor: number;
  currency: string;
  availableQuantity: number;
  offerVersion: number;
  imageUrl: string | null;
};

export type MarketplaceShippingService = {
  code: string;
  name: string;
  tracked: boolean;
  baseAmountMinor: number;
  incrementalAmountMinor: number;
  freeShippingThresholdMinor: number | null;
};

export type MarketplaceCartGroup = {
  id: string;
  sellerId: string;
  sellerName: string;
  currency: string;
  items: MarketplaceCartLine[];
  subtotalMinor: number;
  checkoutEligible: boolean;
  shippingServices: MarketplaceShippingService[];
  handlingDays: number | null;
};

export type MarketplaceCartView = {
  groups: MarketplaceCartGroup[];
  itemCount: number;
};

export async function loadMarketplaceCart(): Promise<MarketplaceCartView> {
  const cartReference = readMarketplaceCartId();
  const identity = await getMarketplaceIdentity();
  if (!cartReference || !identity) return { groups: [], itemCount: 0 };
  try {
    return await marketplaceClient().marketplaceCart<MarketplaceCartView>(
      marketplaceActor(identity),
      cartReference,
    );
  } catch {
    return { groups: [], itemCount: 0 };
  }
}
