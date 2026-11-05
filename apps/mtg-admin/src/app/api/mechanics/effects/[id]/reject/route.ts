/**
 * POST /api/mechanics/effects/[id]/reject
 */
import { adminFetch } from "@/lib/api";
import { NextResponse } from "next/server";

const base = () => process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:4002";

export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await adminFetch(`/v1/admin/ontology/effects`, {
      method: "POST",
      body: JSON.stringify({ proposal_id: params.id, action: "reject" }),
    });
    return NextResponse.redirect(`${base()}/mechanics`);
  } catch (_) {
    return NextResponse.redirect(`${base()}/mechanics?error=reject_failed`);
  }
}
