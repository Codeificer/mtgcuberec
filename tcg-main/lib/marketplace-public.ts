import "server-only";
import type {
  PublicOfferDto,
  PublicSellerDirectoryDto,
  PublicSellerFeedbackDto,
} from "@repo/marketplace-contracts";
import { marketplaceClient } from "@/lib/marketplace-server";

export async function listPublicOffers(
  params: {
    q?: string;
    game?: string;
    printingId?: string;
    cardName?: string;
    seller?: string;
    condition?: string;
    finish?: string;
    language?: string;
    itemType?: string;
    category?: string;
    sort?: string;
    limit?: number;
    offset?: number;
  } = {},
): Promise<{ offers: PublicOfferDto[]; count: number }> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== "") query.set(key, String(value));
  try {
    return await marketplaceClient().publicOffers(query);
  } catch {
    return { offers: [], count: 0 };
  }
}

export async function getPublicSeller(
  slug: string,
  params: {
    q?: string;
    condition?: string;
    finish?: string;
    language?: string;
    itemType?: string;
    category?: string;
    sort?: string;
    limit?: number;
    offset?: number;
  } = {},
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined) query.set(key, String(value));
  try {
    return await marketplaceClient().publicSeller<{
      seller: PublicOfferDto["seller"] & {
        vacationEnabled?: boolean;
        vacationMessage?: string | null;
      };
      offers: PublicOfferDto[];
      feedback: PublicSellerFeedbackDto[];
      count: number;
    }>(slug, query);
  } catch {
    return null;
  }
}

export async function listPublicSellers(
  params: {
    q?: string;
    country?: string;
    sort?: string;
    limit?: number;
    offset?: number;
  } = {},
): Promise<{
  sellers: PublicSellerDirectoryDto[];
  count: number;
  countries: string[];
}> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== "") query.set(key, String(value));
  try {
    return await marketplaceClient().publicSellers(query);
  } catch {
    return { sellers: [], count: 0, countries: [] };
  }
}
