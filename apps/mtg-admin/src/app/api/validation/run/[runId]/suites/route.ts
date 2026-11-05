import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: { runId: string } }
) {
  try {
    const body = await request.json();
    const data = await adminFetch(`/v1/evaluations/runs/${params.runId}/suites`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    return NextResponse.json(data, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to save evaluation suite" },
      { status: 500 }
    );
  }
}
