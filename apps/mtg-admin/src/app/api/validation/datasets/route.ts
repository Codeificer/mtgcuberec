import { adminFetch } from "@/lib/api";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    return NextResponse.json(await adminFetch("/v1/evaluations"));
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to fetch validation datasets" },
      { status: 500 }
    );
  }
}
