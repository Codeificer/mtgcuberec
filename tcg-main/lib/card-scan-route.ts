import { NextRequest, NextResponse } from "next/server";
import { rejectCrossOrigin } from "@/lib/cart-session";
import { getMarketplaceIdentity } from "@/lib/marketplace-server";
import { CardScanError } from "@/lib/card-scan";

export async function cardScanOwner(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity)
    throw new CardScanError(
      "Sign in with an active seller account.",
      401,
      "unauthorized",
    );
  if (identity.restrictedFeatures.includes("SELL_MARKETPLACE")) {
    throw new CardScanError(
      "Selling is restricted for this account.",
      403,
      "feature_restricted",
    );
  }
  return identity;
}

export function requireCardScanMutation(request: NextRequest) {
  const blocked = rejectCrossOrigin(request);
  if (blocked)
    throw new CardScanError(
      "This request must come from TCGRec.",
      403,
      "cross_origin",
    );
}

export function cardScanRouteError(error: unknown) {
  if (error instanceof CardScanError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }
  console.error("[TCGRec card scan] request failed");
  return NextResponse.json(
    {
      error: "The card scan could not be completed. Try again.",
      code: "unknown",
    },
    { status: 500 },
  );
}

export async function cardScanHints(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const value = (key: string, maximum: number) =>
      typeof body[key] === "string"
        ? String(body[key]).trim().slice(0, maximum)
        : undefined;
    return {
      q: value("q", 120),
      set: value("set", 80),
      collectorNumber: value("collectorNumber", 40),
    };
  } catch {
    return {};
  }
}

export async function cardScanPhotoUpload(request: NextRequest) {
  const form = await request.formData();
  const side = form.get("side");
  const image = form.get("image");
  if (side !== "front" && side !== "back")
    throw new CardScanError(
      "Choose front or back for this photo.",
      400,
      "invalid_side",
    );
  if (!(image instanceof File))
    throw new CardScanError(
      "Choose an image to upload.",
      400,
      "image_required",
    );
  return {
    side,
    photo: {
      bytes: new Uint8Array(await image.arrayBuffer()),
      contentType: image.type,
      filename: image.name.slice(0, 160) || `${side}.jpg`,
      uploadedAt: Date.now(),
    },
  } as const;
}
