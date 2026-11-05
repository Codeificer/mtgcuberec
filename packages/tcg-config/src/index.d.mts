export const TCG_SITE_CONFIG_KEY: "tcgrec.site-config";
export const TCG_HOMEPAGE_HERO_CARD_SLOTS: 3;

export type TcgHeroCard = {
  id: string;
  name: string;
  imageUrl: string;
};
export function normalizeTcgHeroCards(value: unknown): TcgHeroCard[];

export type TcgAdSlotKey = "tcgrec_homepage_banner";
export type TcgAdSlot = Readonly<{
  key: TcgAdSlotKey;
  label: string;
  description: string;
}>;
export const TCG_AD_SLOTS: ReadonlyArray<TcgAdSlot>;
export function isTcgAdSlotKey(value: unknown): value is TcgAdSlotKey;
export type TcgShopAdTemplateKey =
  | "single-spotlight"
  | "two-card-duo"
  | "three-card-fan"
  | "featured-trio"
  | "four-card-stack"
  | "four-card-shelf"
  | "five-card-arc"
  | "six-card-grid"
  | "product-gallery"
  | "product-spotlight"
  | "product-mosaic";
export type TcgShopAdTemplate = Readonly<{
  key: TcgShopAdTemplateKey;
  label: string;
  description: string;
  mediaKind: "cards" | "products";
  minItems: number;
  maxItems: number;
}>;
export const TCG_SHOP_AD_TEMPLATES: ReadonlyArray<TcgShopAdTemplate>;
export type TcgShopAdItem = {
  id: string;
  name: string;
  imageUrl: string;
};
export type TcgShopAdCard = TcgShopAdItem;
export type TcgShopAdCreative = {
  kind: "shop-showcase";
  template: TcgShopAdTemplateKey;
  mediaKind: "cards" | "products";
  shopName: string;
  logoUrl: string;
  headline: string;
  items: TcgShopAdItem[];
};
export type TcgImageAd = {
  id: string;
  name: string;
  imageUrl: string;
  linkUrl: string;
  altText: string;
  creative: TcgShopAdCreative | null;
};
export function normalizeTcgImageAd(value: unknown): TcgImageAd | null;

export type TcgNavigationItem = {
  id: string;
  kind: "link" | "button" | "text" | "divider";
  label: string;
  href: string;
  description: string;
  children: TcgNavigationItem[];
};

export type TcgNavigationGroup = {
  id: string;
  kind: "links" | "actions" | "promo";
  title: string;
  description: string;
  href: string;
  ctaLabel: string;
  imageUrl: string;
  items: TcgNavigationItem[];
};

export type TcgNavigationMenu = {
  id: string;
  label: string;
  href: string;
  scope: "game" | "neutral" | "always";
  gameSlugs: string[];
  groups: TcgNavigationGroup[];
};

export type TcgSiteConfig = {
  announcementEnabled: boolean;
  announcementMessage: string;
  announcementTone: "info" | "success" | "warning";
  announcementLinkLabel: string;
  announcementLinkUrl: string;
  homepageHeroCards: TcgHeroCard[];
  navigationMenus: TcgNavigationMenu[];
};

export const DEFAULT_TCG_NAVIGATION_MENUS: Readonly<TcgNavigationMenu[]>;
export const DEFAULT_TCG_SITE_CONFIG: Readonly<TcgSiteConfig>;
export function parseTcgNavigationMenus(value: unknown): TcgNavigationMenu[];
export function normalizeTcgSiteConfig(value: unknown): TcgSiteConfig;
