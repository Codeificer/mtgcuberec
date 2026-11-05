import { NextResponse } from "next/server";
import { adminFetch } from "@/lib/api";

/**
 * Proxy: /api/pipeline/dashboard → /v1/admin/dashboard (MTG API)
 * Used by PipelineDashboard (client component) to poll dashboard stats.
 * Keeps the API key server-side; avoids CORS.
 */

export async function GET() {
  try {
    const data = await adminFetch("/v1/admin/dashboard");
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Fetch failed" },
      { status: 502 }
    );
  }
}
