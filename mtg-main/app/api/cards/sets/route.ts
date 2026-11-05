import { NextRequest, NextResponse } from "next/server";
import { listCatalogSets, type CatalogSetRelease, type CatalogSetSort } from "@/lib/api/catalog-sets";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(48, Math.max(1, Number.parseInt(params.get("pageSize") ?? "24", 10) || 24));
  const query = params.get("q")?.trim().slice(0, 100) || undefined;
  const sort: CatalogSetSort = params.get("sort") === "name" ? "name" : "release";
  const releaseValue = params.get("release");
  const release: CatalogSetRelease = releaseValue === "upcoming" || releaseValue === "released" ? releaseValue : "all";
  const result = await listCatalogSets(db, { page, pageSize, query, sort, release });
  return NextResponse.json(result, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" },
  });
}
