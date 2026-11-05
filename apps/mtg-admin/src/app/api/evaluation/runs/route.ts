/**
 * POST /api/evaluation/runs
 */
import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

const base = () => process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:4002";

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const datasetId = formData.get("dataset_id") as string | null;
  const baselineVersion = formData.get("baseline_version") as string | null;
  const candidateVersion = formData.get("candidate_version") as string | null;

  if (!datasetId || !baselineVersion || !candidateVersion) {
    return NextResponse.redirect(`${base()}/evaluation?tab=runs&error=missing_fields`);
  }

  try {
    const result = await adminFetch<{ run_id: string }>(
      `/v1/evaluations/${datasetId}/runs`,
      {
        method: "POST",
        body: JSON.stringify({
          baseline_version: baselineVersion,
          candidate_version: candidateVersion,
        }),
      }
    );
    return NextResponse.redirect(`${base()}/evaluation?tab=runs&job_started=1&run_id=${result.run_id}`);
  } catch (_) {
    return NextResponse.redirect(`${base()}/evaluation?tab=runs&error=run_failed`);
  }
}
