import assert from "node:assert/strict";
import test from "node:test";
import {
  canActOnUser,
  canAssignModerationLevel,
  canUseCapability,
  isFeatureBanActive,
  isSiteBanActive,
  type ModerationActor,
} from "../src/index";

const user = (
  id: string,
  platformRole: "USER" | "MODERATOR" | "ADMIN" = "USER",
  grants: ModerationActor["grants"] = [],
): ModerationActor => ({
  userId: id,
  platformRole,
  grants,
});

test("grants capabilities only for the assigned site and level", () => {
  const moderator = user("mod", "MODERATOR", [
    { site: "TCGREC", level: "USER_MODERATOR" },
  ]);
  assert.equal(canUseCapability(moderator, "TCGREC", "BAN_USERS"), true);
  assert.equal(canUseCapability(moderator, "MTGCUBEREC", "BAN_USERS"), false);
  assert.equal(
    canUseCapability(
      user("viewer", "MODERATOR", [{ site: "TCGREC", level: "VIEWER" }]),
      "TCGREC",
      "BAN_USERS",
    ),
    false,
  );
  assert.equal(
    canUseCapability(user("admin", "ADMIN"), "MTGCUBEREC", "MANAGE_MODERATORS"),
    true,
  );
});

test("prevents self-moderation and actions against equal or higher authority", () => {
  const moderator = user("mod", "MODERATOR", [
    { site: "TCGREC", level: "USER_MODERATOR" },
  ]);
  assert.equal(
    canActOnUser(moderator, moderator, "TCGREC", "BAN_USERS"),
    false,
  );
  assert.equal(
    canActOnUser(moderator, user("member"), "TCGREC", "BAN_USERS"),
    true,
  );
  assert.equal(
    canActOnUser(
      moderator,
      user("peer", "MODERATOR", [{ site: "TCGREC", level: "USER_MODERATOR" }]),
      "TCGREC",
      "BAN_USERS",
    ),
    false,
  );
  assert.equal(
    canActOnUser(
      user("admin", "ADMIN"),
      user("other-admin", "ADMIN"),
      "TCGREC",
      "BAN_USERS",
    ),
    false,
  );
});

test("site administrators delegate only lower levels while platform admins can assign every level", () => {
  const siteAdmin = user("site-admin", "MODERATOR", [
    { site: "TCGREC", level: "SITE_ADMIN" },
  ]);
  const member = user("member");
  assert.equal(
    canAssignModerationLevel(siteAdmin, member, "TCGREC", "USER_MODERATOR"),
    true,
  );
  assert.equal(
    canAssignModerationLevel(siteAdmin, member, "TCGREC", "SITE_ADMIN"),
    false,
  );
  assert.equal(
    canAssignModerationLevel(
      user("admin", "ADMIN"),
      member,
      "TCGREC",
      "SITE_ADMIN",
    ),
    true,
  );
  assert.equal(
    canAssignModerationLevel(
      user("user-mod", "MODERATOR", [
        { site: "TCGREC", level: "USER_MODERATOR" },
      ]),
      member,
      "TCGREC",
      "VIEWER",
    ),
    false,
  );
});

test("treats only current, unrevoked site bans as active", () => {
  const now = new Date("2026-10-21T12:00:00Z");
  assert.equal(
    isSiteBanActive({ revokedAt: null, expiresAt: null }, now),
    true,
  );
  assert.equal(
    isSiteBanActive({ revokedAt: now, expiresAt: null }, now),
    false,
  );
  assert.equal(
    isSiteBanActive(
      { revokedAt: null, expiresAt: new Date("2026-10-21T11:59:59Z") },
      now,
    ),
    false,
  );
  assert.equal(
    isSiteBanActive(
      { revokedAt: null, expiresAt: new Date("2026-10-21T12:00:01Z") },
      now,
    ),
    true,
  );
});

test("uses the same revocation and expiration rules for feature bans", () => {
  const now = new Date("2026-10-21T12:00:00Z");
  assert.equal(
    isFeatureBanActive({ revokedAt: null, expiresAt: null }, now),
    true,
  );
  assert.equal(
    isFeatureBanActive({ revokedAt: now, expiresAt: null }, now),
    false,
  );
  assert.equal(
    isFeatureBanActive(
      { revokedAt: null, expiresAt: new Date("2026-10-21T11:59:59Z") },
      now,
    ),
    false,
  );
});

test("keeps marketplace financial controls restricted to platform administrators", () => {
  const content = user("content", "MODERATOR", [
    { site: "TCGREC", level: "CONTENT_MODERATOR" },
  ]);
  const siteAdmin = user("site-admin", "MODERATOR", [
    { site: "TCGREC", level: "SITE_ADMIN" },
  ]);
  assert.equal(canUseCapability(content, "TCGREC", "VIEW_MARKETPLACE"), true);
  assert.equal(canUseCapability(content, "TCGREC", "MODERATE_LISTINGS"), true);
  assert.equal(canUseCapability(content, "TCGREC", "SUSPEND_SELLERS"), false);
  assert.equal(canUseCapability(siteAdmin, "TCGREC", "RESOLVE_ORDERS"), true);
  assert.equal(canUseCapability(siteAdmin, "TCGREC", "MANAGE_PAYOUTS"), false);
  assert.equal(
    canUseCapability(user("admin", "ADMIN"), "TCGREC", "MANAGE_PAYOUTS"),
    true,
  );
});
