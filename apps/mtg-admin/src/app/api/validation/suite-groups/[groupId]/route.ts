import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { groupId: string } },
) {
  try {
    const body = await request.json();
    const data = await adminFetch(
      `/v1/evaluations/suite-groups/${params.groupId}`,
      {
        method: "PATCH",
        body: JSON.stringify(body),
      },
    );
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to update evaluation suite group" },
      { status: 500 },
    );
  }
}
