/**
 * POST /api/mechanics/discover
 */
import { adminFetch } from "@/lib/api";
import { NextResponse } from "next/server";

const base = () => process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:4002";

export async function POST() {
  try {
    await adminFetch("/v1/admin/ontology/discover", { method: "POST" });
    return NextResponse.redirect(`${base()}/mechanics?job_started=1`);
  } catch (_) {
    return NextResponse.redirect(`${base()}/mechanics?error=discover_failed`);
  }
}
