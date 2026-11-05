import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { runId: string } }
) {
  try {
    const data = await adminFetch(`/v1/evaluations/runs/${params.runId}`);
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message ?? "Failed to fetch run" },
      { status: 500 }
    );
  }
}
