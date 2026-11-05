import { NextRequest, NextResponse } from "next/server";
import {
  createCatalogClient,
  type CatalogCard,
} from "@repo/mtg-catalog-client";
import { getAdminIdentity } from "@/lib/auth";

export const dynamic = "force-dynamic";

function cardImage(card: CatalogCard) {
  return card.previewImageUrl ?? card.imageUrl ?? "";
}

export async function GET(request: NextRequest) {
  const identity = await getAdminIdentity();
  if (!identity.authenticated) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  if (!identity.user || identity.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 403 },
    );
  }
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length < 2 || query.length > 100) {
    return NextResponse.json({ items: [] });
  }
  const catalog = createCatalogClient({
    baseUrl: process.env.MTGCUBEREC_URL ?? "http://localhost:3001",
    userAgent: "TCGRecAdmin/1.0",
    requestInit: { cache: "no-store" },
  });
  const result = await catalog.search({
    q: query,
    includePrintings: true,
    pageSize: 12,
  });
  return NextResponse.json({
    items: result.items.flatMap((card) => {
      const imageUrl = cardImage(card);
      return imageUrl
        ? [
            {
              id: card.scryfallId,
              name: card.name,
              imageUrl,
              detail: [card.set.toUpperCase(), card.collectorNumber]
                .filter(Boolean)
                .join(" #"),
            },
          ]
        : [];
    }),
  });
}
