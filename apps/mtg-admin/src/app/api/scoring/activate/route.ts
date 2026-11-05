import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:4002";
  const form = await req.formData();
  const versionId = form.get("versionId") as string;
  if (!versionId) return NextResponse.redirect(`${base}/scoring?error=missing_version`);

  try {
    await adminFetch(`/v1/admin/scoring/versions/${versionId}/activate`, { method: "POST" });
    return NextResponse.redirect(`${base}/scoring?activated=true`);
  } catch (_) {
    return NextResponse.redirect(`${base}/scoring?error=activate_failed`);
  }
}
