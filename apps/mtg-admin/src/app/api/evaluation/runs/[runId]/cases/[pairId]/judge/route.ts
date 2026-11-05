/**
 * POST /api/evaluation/runs/[runId]/cases/[pairId]/judge
 */
import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

const base = () => process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:4002";

export async function POST(
  request: NextRequest,
  { params }: { params: { runId: string; pairId: string } }
) {
  const formData = await request.formData();
  const judgment = formData.get("judgment") as string | null;

  if (!judgment) {
    return NextResponse.redirect(
      `${base()}/evaluation?tab=runs&run_id=${params.runId}&error=missing_judgment`
    );
  }

  try {
    await adminFetch(`/v1/evaluations/${params.runId}/compare`, {
      method: "POST",
      body: JSON.stringify({ pair_id: params.pairId, judgment }),
    });
    return NextResponse.redirect(`${base()}/evaluation?tab=runs&run_id=${params.runId}`);
  } catch (_) {
    return NextResponse.redirect(
      `${base()}/evaluation?tab=runs&run_id=${params.runId}&error=judge_failed`
    );
  }
}
