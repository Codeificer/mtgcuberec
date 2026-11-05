import { adminFetch } from "@/lib/api";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  { params }: { params: { datasetId: string } }
) {
  try {
    const data = await adminFetch(`/v1/evaluations/${params.datasetId}/history`);
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to fetch dataset change history" },
      { status: 500 }
    );
  }
}
