/**
 * POST /api/pipeline/recalculate-rankings
 * Enqueue a recalculate_rankings job, optionally scoped to specific oracle IDs.
 * Body: { oracle_ids?: string[] }
 * Proxies to POST /v1/admin/rankings/recalculate on mtg-api.
 */
import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({})) as { oracle_ids?: string[] };
    const data = await adminFetch<{ job_id: string }>("/v1/admin/rankings/recalculate", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return NextResponse.json(data, { status: 202 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
