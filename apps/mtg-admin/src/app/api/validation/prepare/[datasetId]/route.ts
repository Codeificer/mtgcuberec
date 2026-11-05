import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: { datasetId: string } }
) {
  try {
    const body = await request.json().catch(() => ({}));
    const data = await adminFetch(`/v1/evaluations/${params.datasetId}/prepare`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message ?? "Failed to prepare dataset" },
      { status: 500 }
    );
  }
}
