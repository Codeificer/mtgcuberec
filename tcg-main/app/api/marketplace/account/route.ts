import { NextRequest, NextResponse } from "next/server";
import {
  ensureMarketplaceAccount,
  marketplaceAccountActionSchema,
  marketplaceAccountDto,
  updateMarketplaceAccount,
} from "@/lib/marketplace-account";
import {
  getMarketplaceIdentity,
  marketplaceActor,
  marketplaceClient,
} from "@/lib/marketplace-server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity)
    return NextResponse.json(
      { error: "Sign in to use marketplace tools." },
      { status: 401 },
    );
  try {
    return NextResponse.json({
      account: marketplaceAccountDto(
        await ensureMarketplaceAccount(identity.id),
      ),
    });
  } catch (error) {
    console.error("Could not load the TCGRec marketplace account.", error);
    return NextResponse.json(
      { error: "Marketplace tools are temporarily unavailable." },
      { status: 503 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity)
    return NextResponse.json(
      { error: "Sign in to save marketplace changes." },
      { status: 401 },
    );
  try {
    const action = marketplaceAccountActionSchema.parse(await request.json());
    let sellerSlug: string | null = null;
    if (action.action.startsWith("seller.")) {
      const state = await marketplaceClient().seller<{
        seller?: { slug?: string } | null;
      }>(marketplaceActor(identity));
      sellerSlug = state.seller?.slug ?? null;
      if (!sellerSlug)
        return NextResponse.json(
          { error: "Open a seller account before publishing seller programs." },
          { status: 403 },
        );
    }
    const updated = await updateMarketplaceAccount(
      identity.id,
      action,
      sellerSlug,
    );
    return NextResponse.json({ account: marketplaceAccountDto(updated) });
  } catch (error) {
    const message =
      error instanceof Error && !("issues" in error)
        ? error.message
        : "Check the marketplace details and try again.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
