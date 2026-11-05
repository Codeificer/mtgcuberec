import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Returns only the shared account identity represented by a valid NextAuth JWT.
 * Product-specific bans deliberately do not belong here: MTGCubeRec and TCGRec
 * independently authorize this identity against their own site access records.
 */
export async function GET(request: NextRequest) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id || typeof token.id !== "string") {
    return NextResponse.json({ user: null }, { headers: { "Cache-Control": "no-store" } });
  }

  const user = await db.user.findUnique({
    where: { id: token.id },
    select: {
      id: true,
      role: true,
      email: true,
      phone: true,
      name: true,
      image: true,
      bannedAt: true,
    },
  });
  if (!user || user.bannedAt) {
    return NextResponse.json({ user: null }, { headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json(
    {
      user: {
        id: user.id,
        role: user.role,
        email: user.email,
        phone: user.phone,
        name: user.name,
        image: user.image,
      },
      expires: typeof token.exp === "number" ? new Date(token.exp * 1000).toISOString() : undefined,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
