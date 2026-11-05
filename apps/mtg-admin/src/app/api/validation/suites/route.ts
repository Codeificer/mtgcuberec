import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const queryString = request.nextUrl.searchParams.toString();
    const path = `/v1/evaluations/suites${queryString ? `?${queryString}` : ""}`;
    return NextResponse.json(await adminFetch(path));
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to fetch evaluation suites" },
      { status: 500 }
    );
  }
}
