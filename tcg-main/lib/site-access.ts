import "server-only";
import { isSiteBanActive } from "@repo/moderation-policy";
import { getCoreDb } from "@repo/core-db";

const db = getCoreDb();

export async function isTcgRecAccessBlocked(identity: {
  id?: string;
  email?: string | null;
  phone?: string | null;
}): Promise<boolean> {
  const where = identity.id
    ? { id: identity.id }
    : identity.email
      ? { email: identity.email }
      : identity.phone
        ? { phone: identity.phone }
        : null;
  if (!where) return true;
  const user = await db.user.findUnique({
    where,
    select: {
      bannedAt: true,
      siteBans: {
        where: { site: "TCGREC" },
        select: { revokedAt: true, expiresAt: true },
      },
    },
  });
  return !user || Boolean(user.bannedAt) || user.siteBans.some((ban) => isSiteBanActive(ban));
}
