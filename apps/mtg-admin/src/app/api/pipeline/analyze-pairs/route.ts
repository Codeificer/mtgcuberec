/**
 * POST /api/pipeline/analyze-pairs
 * Batch-enqueue analyze_pair jobs for a list of oracle ID pairs.
 * Body: { pairs: Array<{ card_a_oracle_id: string; card_b_oracle_id: string }> }
 * Proxies to POST /v1/admin/jobs/analyze-pairs on mtg-api.
 */
import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { pairs: Array<{ card_a_oracle_id: string; card_b_oracle_id: string }> };
    if (!Array.isArray(body.pairs) || body.pairs.length === 0) {
      return NextResponse.json({ error: "pairs array required" }, { status: 400 });
    }
    const data = await adminFetch<{ submitted: number }>("/v1/admin/jobs/analyze-pairs", {
      method: "POST",
      body: JSON.stringify({ pairs: body.pairs }),
    });
    return NextResponse.json(data, { status: 202 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
