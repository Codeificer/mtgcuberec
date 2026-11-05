/**
 * POST /api/review/[id]/resolve
 */
import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

const base = () => process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:4002";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const formData = await request.formData();
  const decision = formData.get("decision") as string | null;
  const disagreementReason = formData.get("disagreement_reason") as string | null;
  const newClassification = formData.get("new_classification") as string | null;
  const notes = formData.get("notes") as string | null;

  if (!decision) return NextResponse.redirect(`${base()}/review/${params.id}?error=missing_decision`);

  try {
    await adminFetch(`/v1/admin/review/${params.id}/resolve`, {
      method: "POST",
      body: JSON.stringify({
        decision,
        disagreement_reason: disagreementReason || undefined,
        new_classification: newClassification || undefined,
        notes: notes || undefined,
      }),
    });
    return NextResponse.redirect(`${base()}/review?resolved=1`);
  } catch (_) {
    return NextResponse.redirect(`${base()}/review/${params.id}?error=resolve_failed`);
  }
}
