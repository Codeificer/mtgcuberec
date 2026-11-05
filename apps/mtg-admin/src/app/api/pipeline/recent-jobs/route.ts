import { NextResponse } from "next/server";

/**
 * Proxy route for the pipeline recent-jobs feed.
 * The PipelineDashboard client component calls this instead of hitting
 * the MTG API directly — avoids CORS issues and keeps the API key server-side.
 */

const MTG_API_URL = process.env.MTG_API_URL ?? "http://localhost:4001";
const MTG_API_KEY = process.env.MTG_API_ADMIN_KEY ?? "";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = searchParams.get("limit") ?? "30";
  const type = searchParams.get("type");
  const status = searchParams.get("status");

  const params = new URLSearchParams({ limit });
  if (type) params.set("type", type);
  if (status) params.set("status", status);

  try {
    const res = await fetch(
      `${MTG_API_URL}/v1/admin/jobs?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${MTG_API_KEY}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return NextResponse.json({ jobs: [], error: `API ${res.status}` }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { jobs: [], error: err instanceof Error ? err.message : "Fetch failed" },
      { status: 502 }
    );
  }
}
