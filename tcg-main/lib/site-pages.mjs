import { createCmsClient, unwrapCmsEntry } from "@repo/cms-client";

const DEFAULT_COLLECTION = "site-pages";

export const fallbackSitePages = {
  about: {
    slug: "about",
    eyebrow: "About TCGRec",
    title: "One recommendation layer for every table.",
    description:
      "TCGRec helps players find useful card context without losing the character of their decks.",
    sections: [
      {
        title: "Our approach",
        body: "Start with the player’s goal, understand the job each card performs, and explain every recommendation in plain language.",
      },
      {
        title: "Designed across games",
        body: "The interface creates a consistent home for discovery while leaving room for every TCG’s distinct formats, resources, and vocabulary.",
      },
    ],
    seoTitle: "About TCGRec",
    seoDescription:
      "Learn how TCGRec approaches card discovery and deck recommendations across trading card games.",
    source: "fallback",
  },
  contact: {
    slug: "contact",
    eyebrow: "Contact",
    title: "Tell us what you are building.",
    description:
      "Questions, game requests, and thoughtful product feedback are always useful.",
    sections: [
      {
        title: "Product feedback",
        body: "Share the task you were trying to complete, what you expected, and where the experience felt unclear.",
      },
      {
        title: "Partnerships",
        body: "Retailers, publishers, creators, and community organizers can use this form to share the organization, opportunity, and best next step.",
      },
    ],
    seoTitle: "Contact TCGRec",
    seoDescription: "Share product feedback, game requests, or partnership ideas with TCGRec.",
    source: "fallback",
  },
  privacy: {
    slug: "privacy",
    eyebrow: "Privacy",
    title: "Clear choices. Minimal data.",
    description:
      "TCGRec keeps deck drafts and navigation preferences in your browser and delegates account identity to MTGCubeRec.",
    sections: [
      {
        title: "You control local storage",
        body: "Functional storage saves deck-builder drafts in this browser. You can disable it, remove existing drafts, and change analytics or marketing choices from this page.",
      },
      {
        title: "Purpose before collection",
        body: "TCGRec uses information only to provide requested features, protect the service, respond to messages, and honor your choices. It does not currently load analytics or marketing trackers.",
      },
    ],
    seoTitle: "TCGRec Privacy",
    seoDescription: "How TCGRec handles local deck drafts and shared MTGCubeRec account identity.",
    source: "fallback",
  },
  terms: {
    slug: "terms",
    eyebrow: "Terms",
    title: "Use the preview thoughtfully.",
    description:
      "TCGRec is a demonstration experience and does not provide live commerce, financial advice, or official game rulings.",
    sections: [
      {
        title: "Know what is live",
        body: "Deck editing, local imports, contact delivery, and shared account entry work. Recommendations, scores, articles, marketplace offers, and other labeled previews may use illustrative content.",
      },
      {
        title: "Play and purchase responsibly",
        body: "Verify card legality, official rulings, current prices, and seller terms with their authoritative sources. TCGRec does not guarantee gameplay or purchase outcomes.",
      },
    ],
    seoTitle: "TCGRec Terms",
    seoDescription: "Terms for using the TCGRec multi-game demonstration experience.",
    source: "fallback",
  },
};

export const sitePageSlugs = Object.keys(fallbackSitePages);

function stringValue(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function unwrap(value) {
  return unwrapCmsEntry(value);
}

function normalizeSections(value, fallback) {
  if (!Array.isArray(value)) return fallback;

  return value
    .map(unwrap)
    .map((section) => {
      const title = stringValue(section?.title);
      const body = stringValue(section?.body);
      return title && body ? { title, body } : null;
    })
    .filter(Boolean);
}

export function normalizeCmsPageResponse(payload, fallback) {
  const rawEntry = Array.isArray(payload?.data) ? payload.data[0] : payload?.data;
  const entry = unwrap(rawEntry);
  if (!entry) return fallback;

  return {
    slug: fallback.slug,
    eyebrow: stringValue(entry.eyebrow) ?? fallback.eyebrow,
    title: stringValue(entry.title) ?? fallback.title,
    description: stringValue(entry.description) ?? fallback.description,
    sections: normalizeSections(entry.sections, fallback.sections),
    seoTitle: stringValue(entry.seoTitle) ?? stringValue(entry.title) ?? fallback.seoTitle,
    seoDescription:
      stringValue(entry.seoDescription) ??
      stringValue(entry.description) ??
      fallback.seoDescription,
    source: "cms",
  };
}

function collectionName(value) {
  return /^[a-z0-9-]+$/.test(value ?? "") ? value : DEFAULT_COLLECTION;
}

export async function getSitePage(slug, options = {}) {
  const fallback = fallbackSitePages[slug];
  if (!fallback) return null;

  const baseUrl = (options.baseUrl ?? process.env.STRAPI_URL ?? "http://localhost:1337").replace(
    /\/$/,
    "",
  );
  const token = options.token ?? process.env.STRAPI_API_TOKEN ?? "";
  const collection = collectionName(
    options.collection ?? process.env.TCGREC_CMS_PAGE_COLLECTION,
  );
  const client = createCmsClient({
    baseUrl,
    token,
    timeoutMs: 2500,
    fetchImpl: options.fetchImpl,
  });
  const params = new URLSearchParams({
    "filters[slug][$eq]": slug,
    populate: "*",
    status: "published",
  });

  try {
    const payload = await client.request(`/${collection}?${params}`);
    return normalizeCmsPageResponse(payload, fallback);
  } catch {
    return fallback;
  }
}
