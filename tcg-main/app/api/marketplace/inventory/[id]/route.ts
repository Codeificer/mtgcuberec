import { NextRequest, NextResponse } from "next/server";
import {
  inventoryPhotoUpdateSchema,
  inventoryUpdateSchema,
} from "@repo/marketplace-contracts";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";
import { marketplacePhotoUrlsAreOwned } from "@/lib/listing-images";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  try {
    const body = await jsonBody(request);
    const isPhotoUpdate = Boolean(
      body && typeof body === "object" && "photoUrls" in body,
    );
    const input = isPhotoUpdate
      ? inventoryPhotoUpdateSchema.parse(body)
      : inventoryUpdateSchema.parse(body);
    if ("photoUrls" in input) {
      const photoBase =
        process.env.R2_PUBLIC_URL ?? process.env.S3_PUBLIC_URL ?? "";
      if (!marketplacePhotoUrlsAreOwned(input.photoUrls, photoBase)) {
        return NextResponse.json(
          {
            error: "Use photos uploaded through TCGRec.",
            code: "invalid_photo_reference",
          },
          { status: 400 },
        );
      }
    }
    return NextResponse.json(
      await context.client.updateInventory(
        context.actor,
        params.id,
        input,
        context.idempotencyKey,
      ),
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
