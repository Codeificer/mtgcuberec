/**
 * GET /api/cards/[id]/semantics
 * Proxy to mtg-api /v1/admin/cards/[id]/semantics
 */
import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const data = await adminFetch(`/v1/admin/cards/${params.id}/semantics`);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
