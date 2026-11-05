import type {
  TcgAdSlotKey,
  TcgHeroCard,
  TcgNavigationMenu,
  TcgShopAdCreative,
} from "@repo/tcg-config";

export type UserUpdate = {
  userId: string;
  operation: "set-role" | "set-badges" | "ban" | "unban" | "hide" | "unhide";
  value?: string;
};
export type ContactUpdate = {
  id: string;
  status: "NEW" | "IN_PROGRESS" | "RESOLVED" | "ARCHIVED";
  note: string;
};
export type SiteConfigInput = {
  announcementEnabled: boolean;
  announcementMessage: string;
  announcementTone: "info" | "success" | "warning";
  announcementLinkLabel: string;
  announcementLinkUrl: string;
  homepageHeroCards: TcgHeroCard[];
  navigationMenus: TcgNavigationMenu[];
};
export type SiteBanUpdate = {
  userId: string;
  site: "MTGCUBEREC" | "TCGREC";
  action: "BAN" | "UNBAN";
  reason: string;
  expiresAt?: Date | null;
};
export type FeatureBanUpdate = {
  userId: string;
  feature: "BUY_MARKETPLACE" | "SELL_MARKETPLACE" | "PUBLISH_ARTICLES";
  action: "BAN" | "UNBAN";
  reason: string;
  expiresAt?: Date | null;
};
export type ModerationGrantUpdate = {
  userId: string;
  site: "MTGCUBEREC" | "TCGREC";
  action: "SET" | "REVOKE";
  level?: "VIEWER" | "CONTENT_MODERATOR" | "USER_MODERATOR" | "SITE_ADMIN";
};
export function parsePageNumber(value: unknown): number;
export function parseUserSearchField(
  value: unknown,
):
  | "all"
  | "id"
  | "name"
  | "email"
  | "phone"
  | "slug"
  | "ip"
  | "network"
  | "device";
export function parseUserUpdate(value: Record<string, unknown>): UserUpdate;
export function parseContactUpdate(
  value: Record<string, unknown>,
): ContactUpdate;
export function parseSiteConfig(
  value: Record<string, unknown>,
): SiteConfigInput;
export function parseSiteBanUpdate(
  value: Record<string, unknown>,
): SiteBanUpdate;
export function parseFeatureBanUpdate(
  value: Record<string, unknown>,
): FeatureBanUpdate;
export function parseModerationGrantUpdate(
  value: Record<string, unknown>,
): ModerationGrantUpdate;
export function parseTcgAdSelection(value: Record<string, unknown>): {
  slotKey: TcgAdSlotKey;
  adUnitId: string | null;
};
export function parseTcgShopAd(value: Record<string, unknown>): {
  name: string;
  linkUrl: string;
  altText: string;
  creative: TcgShopAdCreative;
};
