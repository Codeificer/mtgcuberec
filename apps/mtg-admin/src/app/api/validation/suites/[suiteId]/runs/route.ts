import { adminFetch } from "@/lib/api";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  { params }: { params: { suiteId: string } },
) {
  try {
    return NextResponse.json(
      await adminFetch(`/v1/evaluations/suites/${params.suiteId}/runs`),
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to fetch test suite run history" },
      { status: 500 },
    );
  }
}
