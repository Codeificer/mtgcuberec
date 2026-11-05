import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    return NextResponse.json(
      await adminFetch(`/v1/admin/keyword-synergies/${params.id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      })
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to update ability synergy" },
      { status: 500 }
    );
  }
}
