import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:4002";
  const form = await req.formData();
  const setCode = form.get("setCode") as string;
  if (!setCode) return NextResponse.redirect(`${base}/sets?error=missing_set_code`);

  try {
    const result = await adminFetch<{ job_id: string }>(
      `/v1/admin/sets/${setCode.toUpperCase()}/ingest`,
      { method: "POST" }
    );
    return NextResponse.redirect(`${base}/sets?job_id=${result.job_id}`);
  } catch (_) {
    return NextResponse.redirect(`${base}/sets?error=ingest_failed`);
  }
}
