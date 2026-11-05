export type SiteMapRoute = {
  path: string;
  label: string;
  access: string;
  dynamic?: boolean;
};

export type RoutePreviewOption = {
  label: string;
  path: string;
};

export type SiteMapSection = {
  title: string;
  description: string;
  routes: SiteMapRoute[];
};

export type RouteAlias = {
  source: string;
  destination: string;
  behavior: string;
};

export const PUBLIC_SITE_MAP: SiteMapSection[];
export const ADMIN_SITE_MAP: SiteMapSection[];
export const ROUTE_ALIASES: RouteAlias[];
export function flattenSiteMap(sections: SiteMapSection[]): SiteMapRoute[];
export function routePreviewOptions(path: string): RoutePreviewOption[];
