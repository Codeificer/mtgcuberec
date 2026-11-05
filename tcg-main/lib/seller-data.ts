import "server-only";
import { redirect } from "next/navigation";
import { shipFromAddressSchema } from "@repo/marketplace-contracts";
import {
  getMarketplaceIdentity,
  marketplaceActor,
  marketplaceClient,
} from "@/lib/marketplace-server";

export function sellerShipFromAddress(seller: unknown) {
  const sellerRecord =
    seller && typeof seller === "object"
      ? (seller as Record<string, unknown>)
      : {};
  let operations: unknown = sellerRecord.operations;
  if (typeof operations === "string") {
    try {
      operations = JSON.parse(operations);
    } catch {
      operations = {};
    }
  }
  const value =
    operations && typeof operations === "object"
      ? (operations as Record<string, unknown>).shipFromAddress
      : null;
  const parsed = shipFromAddressSchema.safeParse(value);
  return parsed.success ? parsed.data : {};
}

export async function getSellerPageState() {
  const identity = await getMarketplaceIdentity();
  if (!identity)
    return {
      identity: null,
      actor: null,
      client: null,
      state: { seller: null, shippingProfiles: [] },
    };

  const actor = marketplaceActor(identity);
  const client = marketplaceClient();
  let state: any = { seller: null, shippingProfiles: [] };
  try {
    state = await client.seller(actor);
  } catch {
    state = { seller: null, shippingProfiles: [] };
  }
  return { identity, actor: actor!, client: client!, state };
}

export async function requireSellerPage(returnTo: string) {
  const { identity, actor, client, state } = await getSellerPageState();
  if (!identity)
    redirect(`/auth/signin?returnTo=${encodeURIComponent(returnTo)}`);
  return { identity, actor, client, state };
}
