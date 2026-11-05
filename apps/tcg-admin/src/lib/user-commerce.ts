import "server-only";
import {
  compareAddresses,
  normalizeAddress,
  type AddressComparison,
  type AddressInput,
} from "@repo/account-risk";
import type { AdminIdentity } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  adminMarketplaceActor,
  adminMarketplaceClient,
} from "@/lib/marketplace";

export type UserCommerceSummary = {
  available: boolean;
  seller: null | {
    id: string;
    displayName: string;
    slug: string;
    status: string;
    currency: string;
  };
  inventoryRows: number;
  availableUnits: number;
  reservedUnits: number;
  activeListings: number;
  draftListings: number;
  listingValueMinor: number;
  sellerOrders: number;
  unitsSold: number;
  grossSalesMinor: number;
  sellerFeesMinor: number;
  sellerProceedsMinor: number;
  buyerOrders: number;
  buyerSpendMinor: number;
};

export type AccountAddressEvidence = AddressInput & {
  label: string;
  source: "Saved account address" | "Order history";
  lastUsedAt?: string | null;
};

type AvailableItem = {
  identity: string;
  gameSlug: string;
  printingId: string;
  cardName: string;
  setCode: string;
  setName: string;
  collectorNumber: string;
  finish: string;
  language: string;
  condition: string;
  available: number;
  unitPriceMinor: number;
  currency: string;
};

export type AccountComparisonEvidence = {
  commerceAvailable: boolean;
  inventory: {
    similarity: number;
    leftAvailableItems: number;
    rightAvailableItems: number;
    sharedItems: Array<{
      identity: string;
      cardName: string;
      setCode: string;
      setName: string;
      collectorNumber: string;
      finish: string;
      language: string;
      condition: string;
      left: AvailableItem;
      right: AvailableItem;
    }>;
  };
  addresses: {
    left: AccountAddressEvidence[];
    right: AccountAddressEvidence[];
    comparisons: Array<{
      left: AccountAddressEvidence;
      right: AccountAddressEvidence;
      result: AddressComparison;
    }>;
  };
};

const unavailableSummary: UserCommerceSummary = {
  available: false,
  seller: null,
  inventoryRows: 0,
  availableUnits: 0,
  reservedUnits: 0,
  activeListings: 0,
  draftListings: 0,
  listingValueMinor: 0,
  sellerOrders: 0,
  unitsSold: 0,
  grossSalesMinor: 0,
  sellerFeesMinor: 0,
  sellerProceedsMinor: 0,
  buyerOrders: 0,
  buyerSpendMinor: 0,
};

export async function getUserCommerceSummary(
  userId: string,
  actor: AdminIdentity,
): Promise<UserCommerceSummary> {
  return adminMarketplaceClient()
    .admin<UserCommerceSummary>(
      adminMarketplaceActor(actor),
      "account-summary",
      new URLSearchParams({ userId }),
    )
    .catch(() => unavailableSummary);
}

export async function getAccountComparisonEvidence(
  userId: string,
  compareUserId: string,
  actor: AdminIdentity,
): Promise<AccountComparisonEvidence> {
  type CommerceComparison = Omit<
    AccountComparisonEvidence,
    "commerceAvailable" | "addresses"
  > & {
    addresses: {
      left: Array<
        AddressInput & { source: "Order history"; lastUsedAt?: string | null }
      >;
      right: Array<
        AddressInput & { source: "Order history"; lastUsedAt?: string | null }
      >;
    };
  };
  const [commerce, accounts] = await Promise.all([
    adminMarketplaceClient()
      .admin<CommerceComparison>(
        adminMarketplaceActor(actor),
        "account-comparison",
        new URLSearchParams({ userId, compareUserId }),
      )
      .catch(() => null),
    db.tcgMarketplaceAccount.findMany({
      where: { userId: { in: [userId, compareUserId] } },
      select: { userId: true, savedAddresses: true },
    }),
  ]);
  const accountByUserId = new Map(
    accounts.map((account) => [account.userId, account.savedAddresses]),
  );
  const savedAddresses = (ownerId: string): AccountAddressEvidence[] => {
    const value = accountByUserId.get(ownerId);
    if (!Array.isArray(value)) return [];
    return value.flatMap((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return [];
      const row = item as Record<string, unknown>;
      const string = (...keys: string[]) => {
        const value = keys
          .map((key) => row[key])
          .find((candidate) => typeof candidate === "string");
        return typeof value === "string" ? value : undefined;
      };
      const number = (...keys: string[]) => {
        const value = keys
          .map((key) => row[key])
          .find(
            (candidate) =>
              typeof candidate === "number" && Number.isFinite(candidate),
          );
        return typeof value === "number" ? value : undefined;
      };
      const address: AccountAddressEvidence = {
        label: string("label") ?? `Saved address ${index + 1}`,
        source: "Saved account address",
        firstName: string("firstName", "first_name"),
        lastName: string("lastName", "last_name"),
        address1: string("address1", "address_1"),
        address2: string("address2", "address_2"),
        city: string("city"),
        province: string("province", "region", "state"),
        postalCode: string("postalCode", "postal_code"),
        countryCode: string("countryCode", "country_code"),
        latitude: number("latitude", "lat"),
        longitude: number("longitude", "lng", "lon"),
      };
      return normalizeAddress(address) ? [address] : [];
    });
  };
  const combinedAddresses = (
    ownerId: string,
    historical: CommerceComparison["addresses"]["left"],
  ) => {
    const result = new Map<string, AccountAddressEvidence>();
    for (const address of savedAddresses(ownerId)) {
      result.set(normalizeAddress(address), address);
    }
    for (const [index, address] of historical.entries()) {
      const key = normalizeAddress(address);
      if (!key || result.has(key)) continue;
      result.set(key, {
        ...address,
        label: `Order address ${index + 1}`,
        source: "Order history",
      });
    }
    return [...result.values()];
  };
  const left = combinedAddresses(userId, commerce?.addresses.left ?? []);
  const right = combinedAddresses(
    compareUserId,
    commerce?.addresses.right ?? [],
  );
  const proximityRank = new Map([
    ["SAME_ADDRESS", 4],
    ["SAME_POSTAL_CODE", 3],
    ["SAME_CITY", 2],
    ["SAME_REGION", 1],
    ["DISTANT_OR_UNKNOWN", 0],
  ]);
  const comparisons = left
    .flatMap((leftAddress) =>
      right.map((rightAddress) => ({
        left: leftAddress,
        right: rightAddress,
        result: compareAddresses(leftAddress, rightAddress),
      })),
    )
    .sort(
      (a, b) =>
        (proximityRank.get(b.result.proximity) ?? 0) -
          (proximityRank.get(a.result.proximity) ?? 0) ||
        b.result.similarity - a.result.similarity ||
        (a.result.distanceKm ?? Number.POSITIVE_INFINITY) -
          (b.result.distanceKm ?? Number.POSITIVE_INFINITY),
    )
    .slice(0, 8);
  return {
    commerceAvailable: Boolean(commerce),
    inventory: commerce?.inventory ?? {
      similarity: 0,
      leftAvailableItems: 0,
      rightAvailableItems: 0,
      sharedItems: [],
    },
    addresses: { left, right, comparisons },
  };
}
