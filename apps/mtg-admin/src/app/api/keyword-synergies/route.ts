import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const search = request.nextUrl.searchParams.get("search");
    const query = search ? `?search=${encodeURIComponent(search)}` : "";
    return NextResponse.json(
      await adminFetch(`/v1/admin/keyword-synergies${query}`)
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to fetch ability synergies" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return NextResponse.json(
      await adminFetch("/v1/admin/keyword-synergies", {
        method: "POST",
        body: JSON.stringify(body),
      }),
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to save ability synergy" },
      { status: 500 }
    );
  }
}
