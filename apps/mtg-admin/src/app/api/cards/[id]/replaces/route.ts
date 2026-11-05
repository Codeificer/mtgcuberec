/**
 * GET /api/cards/[id]/replaces?page_size=...
 * Proxy to mtg-api /v1/cards/[id]/replaces
 * Returns replacement edges where [id] is the *candidate* (new card).
 */
import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const pageSize = request.nextUrl.searchParams.get("page_size") ?? "100";
  try {
    const data = await adminFetch(`/v1/cards/${params.id}/replaces?page_size=${pageSize}`);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
