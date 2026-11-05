import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const queryString = request.nextUrl.searchParams.toString();
    const path = `/v1/evaluations/suite-groups${queryString ? `?${queryString}` : ""}`;
    return NextResponse.json(await adminFetch(path));
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to fetch evaluation suite groups" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const data = await adminFetch("/v1/evaluations/suite-groups", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return NextResponse.json(data, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to create evaluation suite group" },
      { status: 500 },
    );
  }
}
