import { adminFetch } from "@/lib/api";
import { NextResponse } from "next/server";

export async function POST() {
  const base = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:4002";
  try {
    const result = await adminFetch<{ job_id: string }>("/v1/admin/scryfall/sync", {
      method: "POST",
    });
    return NextResponse.redirect(`${base}/sets?job_id=${result.job_id}`);
  } catch (_) {
    return NextResponse.redirect(`${base}/sets?error=sync_failed`);
  }
}
