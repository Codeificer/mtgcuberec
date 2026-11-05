/**
 * POST /api/evaluation/datasets
 */
import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

const base = () => process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:4002";

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const name = formData.get("name") as string | null;
  const description = formData.get("description") as string | null;
  const seedPairs = formData.get("seed_pairs") as string | null;

  if (!name) return NextResponse.redirect(`${base()}/evaluation?tab=datasets&error=missing_name`);

  const cases: Array<{
    source_oracle_id: string;
    candidate_oracle_id: string;
    expected_classification: string | null;
  }> = [];

  if (seedPairs) {
    for (const line of seedPairs.split("\n")) {
      const parts = line.trim().split(",");
      if (parts.length >= 2 && parts[0] && parts[1]) {
        cases.push({
          source_oracle_id: parts[0].trim(),
          candidate_oracle_id: parts[1].trim(),
          expected_classification: parts[2]?.trim() ?? null,
        });
      }
    }
  }

  try {
    await adminFetch("/v1/evaluations", {
      method: "POST",
      body: JSON.stringify({ name, description: description || undefined, cases }),
    });
    return NextResponse.redirect(`${base()}/evaluation?tab=datasets&created=1`);
  } catch (_) {
    return NextResponse.redirect(`${base()}/evaluation?tab=datasets&error=create_failed`);
  }
}
