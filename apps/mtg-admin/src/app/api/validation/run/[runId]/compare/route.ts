import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { runId: string } }
) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const queryString = searchParams.toString();
    const url = `/v1/evaluations/runs/${params.runId}/compare${queryString ? `?${queryString}` : ""}`;
    const data = await adminFetch(url);
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message ?? "Failed to fetch run comparison" },
      { status: 500 }
    );
  }
}
