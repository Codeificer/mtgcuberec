import { adminFetch } from "@/lib/api";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const data = await adminFetch<{ items: any[] }>("/v1/admin/scoring/strategies");
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message ?? "Failed to fetch strategies" },
      { status: 500 }
    );
  }
}
