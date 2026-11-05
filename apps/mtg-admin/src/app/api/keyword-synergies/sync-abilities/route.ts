import { adminFetch } from "@/lib/api";
import { NextResponse } from "next/server";

export async function POST() {
  try {
    return NextResponse.json(
      await adminFetch("/v1/admin/keyword-synergies/sync-abilities", {
        method: "POST",
      })
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message ?? "Failed to sync abilities from cards" },
      { status: 500 }
    );
  }
}
