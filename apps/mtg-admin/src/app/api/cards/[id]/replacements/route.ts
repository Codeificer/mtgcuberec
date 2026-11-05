/**
 * GET /api/cards/[id]/replacements?page_size=...
 * Proxy to mtg-api /v1/cards/[id]/replacements
 */
import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const pageSize = request.nextUrl.searchParams.get("page_size") ?? "20";
  try {
    const data = await adminFetch(`/v1/cards/${params.id}/replacements?page_size=${pageSize}`);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
