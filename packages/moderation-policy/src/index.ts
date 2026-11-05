export const MODERATION_SITES = ["MTGCUBEREC", "TCGREC"] as const;
export type ModerationSite = (typeof MODERATION_SITES)[number];

export const MODERATION_LEVELS = [
  "VIEWER",
  "CONTENT_MODERATOR",
  "USER_MODERATOR",
  "SITE_ADMIN",
] as const;
export type ModerationLevel = (typeof MODERATION_LEVELS)[number];

export const MODERATION_CAPABILITIES = [
  "VIEW_USERS",
  "MODERATE_CONTENT",
  "BAN_USERS",
  "MANAGE_MODERATORS",
  "VIEW_MARKETPLACE",
  "MODERATE_LISTINGS",
  "SUSPEND_SELLERS",
  "RESOLVE_ORDERS",
  "MANAGE_PAYOUTS",
] as const;
export type ModerationCapability = (typeof MODERATION_CAPABILITIES)[number];

export const TCGREC_FEATURES = [
  "BUY_MARKETPLACE",
  "SELL_MARKETPLACE",
  "PUBLISH_ARTICLES",
] as const;
export type TcgRecFeature = (typeof TCGREC_FEATURES)[number];

export const TCGREC_FEATURE_LABELS: Record<TcgRecFeature, string> = {
  BUY_MARKETPLACE: "Buying",
  SELL_MARKETPLACE: "Selling",
  PUBLISH_ARTICLES: "Posting articles",
};

export const SITE_LABELS: Record<ModerationSite, string> = {
  MTGCUBEREC: "MTGCubeRec",
  TCGREC: "TCGRec",
};

export const LEVEL_LABELS: Record<ModerationLevel, string> = {
  VIEWER: "Viewer",
  CONTENT_MODERATOR: "Content moderator",
  USER_MODERATOR: "User moderator",
  SITE_ADMIN: "Site administrator",
};

const LEVEL_RANK: Record<ModerationLevel, number> = {
  VIEWER: 10,
  CONTENT_MODERATOR: 20,
  USER_MODERATOR: 30,
  SITE_ADMIN: 40,
};

const CAPABILITY_RANK: Record<ModerationCapability, number> = {
  VIEW_USERS: 10,
  MODERATE_CONTENT: 20,
  BAN_USERS: 30,
  MANAGE_MODERATORS: 40,
  VIEW_MARKETPLACE: 10,
  MODERATE_LISTINGS: 20,
  SUSPEND_SELLERS: 30,
  RESOLVE_ORDERS: 40,
  MANAGE_PAYOUTS: 100,
};

export type PlatformRole = "USER" | "MODERATOR" | "ADMIN";
export type ModerationGrant = {
  site: ModerationSite;
  level: ModerationLevel;
  revokedAt?: Date | string | null;
};
export type ModerationActor = {
  userId: string;
  platformRole: PlatformRole;
  grants: ModerationGrant[];
};

export function moderationLevelRank(level: ModerationLevel): number {
  return LEVEL_RANK[level];
}

export function effectiveModerationRank(
  actor: ModerationActor,
  site: ModerationSite,
): number {
  if (actor.platformRole === "ADMIN") return 100;
  if (actor.platformRole !== "MODERATOR") return 0;
  return actor.grants.reduce((highest, grant) => {
    if (grant.site !== site || grant.revokedAt) return highest;
    return Math.max(highest, LEVEL_RANK[grant.level]);
  }, 0);
}

export function canUseCapability(
  actor: ModerationActor,
  site: ModerationSite,
  capability: ModerationCapability,
): boolean {
  return effectiveModerationRank(actor, site) >= CAPABILITY_RANK[capability];
}

export function canActOnUser(
  actor: ModerationActor,
  target: ModerationActor,
  site: ModerationSite,
  capability: ModerationCapability,
): boolean {
  if (
    actor.userId === target.userId ||
    !canUseCapability(actor, site, capability)
  )
    return false;
  return (
    effectiveModerationRank(actor, site) > effectiveModerationRank(target, site)
  );
}

export function canAssignModerationLevel(
  actor: ModerationActor,
  target: ModerationActor,
  site: ModerationSite,
  level: ModerationLevel,
): boolean {
  if (target.platformRole === "ADMIN" || actor.userId === target.userId)
    return false;
  const actorRank = effectiveModerationRank(actor, site);
  if (!canUseCapability(actor, site, "MANAGE_MODERATORS")) return false;
  return (
    actorRank > LEVEL_RANK[level] &&
    actorRank > effectiveModerationRank(target, site)
  );
}

export function canRevokeModerationGrant(
  actor: ModerationActor,
  target: ModerationActor,
  site: ModerationSite,
): boolean {
  if (target.platformRole === "ADMIN" || actor.userId === target.userId)
    return false;
  return (
    canUseCapability(actor, site, "MANAGE_MODERATORS") &&
    effectiveModerationRank(actor, site) > effectiveModerationRank(target, site)
  );
}

export function isSiteBanActive(
  ban:
    | { revokedAt?: Date | string | null; expiresAt?: Date | string | null }
    | null
    | undefined,
  now = new Date(),
): boolean {
  if (!ban || ban.revokedAt) return false;
  if (!ban.expiresAt) return true;
  const expiration =
    ban.expiresAt instanceof Date ? ban.expiresAt : new Date(ban.expiresAt);
  return Number.isFinite(expiration.getTime()) && expiration > now;
}

export const isFeatureBanActive = isSiteBanActive;
