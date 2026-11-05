/**
 * POST /api/evaluation/versions/[id]/promote
 */
import { adminFetch } from "@/lib/api";
import { NextResponse } from "next/server";

const base = () => process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:4002";

export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await adminFetch(`/v1/output-versions/${params.id}/promote`, { method: "POST" });
    return NextResponse.redirect(`${base()}/evaluation?tab=versions&promoted=1`);
  } catch (_) {
    return NextResponse.redirect(`${base()}/evaluation?tab=versions&error=promote_failed`);
  }
}
