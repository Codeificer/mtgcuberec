/**
 * POST /api/cards/[id]/semantic-override
 */
import { adminFetch } from "@/lib/api";
import { NextRequest, NextResponse } from "next/server";

const base = () => process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:4002";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const formData = await request.formData();
  const oracleId = (formData.get("oracle_id") as string) ?? params.id;
  const overrideJson = formData.get("override_json") as string | null;
  const reason = formData.get("reason") as string | null;
  const clearOverride = formData.get("clear_override") === "1";
  const returnQ = (formData.get("return_q") as string) ?? "";

  const returnUrl = `${base()}/cards?q=${encodeURIComponent(returnQ)}&selected=${oracleId}`;

  if (!clearOverride && !overrideJson) return NextResponse.redirect(`${returnUrl}&error=missing_override`);

  let parsed: Record<string, unknown> | null = null;
  if (!clearOverride && overrideJson) {
    try {
      parsed = JSON.parse(overrideJson);
    } catch (_) {
      return NextResponse.redirect(`${returnUrl}&error=invalid_json`);
    }
  }

  try {
    await adminFetch(`/v1/admin/cards/${oracleId}/semantic-override`, {
      method: "POST",
      body: JSON.stringify({
        override: clearOverride ? null : parsed,
        reason: reason || undefined,
      }),
    });
    return NextResponse.redirect(`${returnUrl}&override_saved=1`);
  } catch (_) {
    return NextResponse.redirect(`${returnUrl}&error=save_failed`);
  }
}
