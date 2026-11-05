export type SitePageSection = {
  title: string;
  body: string;
};

export type SitePage = {
  slug: string;
  eyebrow: string;
  title: string;
  description: string;
  sections: SitePageSection[];
  seoTitle: string;
  seoDescription: string;
  source: "cms" | "fallback";
};

export const fallbackSitePages: Record<string, SitePage>;
export const sitePageSlugs: string[];

export function normalizeCmsPageResponse(
  payload: unknown,
  fallback: SitePage,
): SitePage;

export function getSitePage(
  slug: string,
  options?: {
    baseUrl?: string;
    token?: string;
    collection?: string;
    fetchImpl?: typeof fetch;
  },
): Promise<SitePage | null>;
