export type LandingPageTemplate = "release" | "affiliate" | "editorial" | "collection" | "campaign" | "event" | "guide" | "deck";
export type LandingPageTone = "light" | "ink" | "mint";

export type LandingCardReference = {
  printingId: string;
  badge: string;
  title: string;
  description: string;
};

export type LandingPageBlock =
  | { id: string; type: "copy"; eyebrow: string; heading: string; body: string; tone: LandingPageTone }
  | { id: string; type: "card-group"; eyebrow: string; heading: string; description: string; tone: LandingPageTone; layout: "spotlight" | "grid" | "rail"; cards: LandingCardReference[] }
  | { id: string; type: "feature-grid"; eyebrow: string; heading: string; description: string; tone: LandingPageTone; features: Array<{ title: string; body: string }> }
  | { id: string; type: "profile"; eyebrow: string; heading: string; body: string; tone: LandingPageTone; imagePath: string; imageAlt: string; imageCredit: string; label: string; href: string }
  | { id: string; type: "quote"; eyebrow: string; heading: string; quote: string; attribution: string; tone: LandingPageTone }
  | { id: string; type: "timeline"; eyebrow: string; heading: string; description: string; tone: LandingPageTone; items: Array<{ label: string; title: string; body: string }> }
  | { id: string; type: "faq"; eyebrow: string; heading: string; description: string; tone: LandingPageTone; items: Array<{ question: string; answer: string }> }
  | { id: string; type: "link-list"; eyebrow: string; heading: string; description: string; tone: LandingPageTone; links: Array<{ label: string; href: string; description: string }> }
  | { id: string; type: "callout"; eyebrow: string; heading: string; description: string; tone: LandingPageTone; label: string; href: string };

export type CmsLandingPage = {
  slug: string;
  gameSlug: string;
  template: LandingPageTemplate;
  eyebrow: string;
  title: string;
  description: string;
  heroImagePath: string;
  heroImageAlt: string;
  heroImageCredit: string;
  ctaLabel: string;
  ctaHref: string;
  affiliateName: string;
  affiliateCode: string;
  affiliateDisclosure: string;
  blocks: LandingPageBlock[];
  seoTitle: string;
  seoDescription: string;
  source: "cms";
};

export function normalizeCmsLandingPage(payload: unknown, expected?: { gameSlug?: string; slug?: string }): CmsLandingPage | null;
export function getLandingPage(gameSlug: string, slug: string, options?: {
  baseUrl?: string;
  token?: string;
  collection?: string;
  fetchImpl?: typeof fetch;
}): Promise<CmsLandingPage | null>;
