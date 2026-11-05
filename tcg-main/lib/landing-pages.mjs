import { createCmsClient, unwrapCmsEntry } from "@repo/cms-client";

const DEFAULT_COLLECTION = "landing-pages";
const templates = new Set(["release", "affiliate", "editorial", "collection", "campaign", "event", "guide", "deck"]);
const cardLayouts = new Set(["spotlight", "grid", "rail"]);
const tones = new Set(["light", "ink", "mint"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function unwrap(value) {
  return unwrapCmsEntry(value);
}

function text(value, maximum = 500) {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

function localPath(value, image = false) {
  const candidate = text(value, 300);
  if (!candidate) return "";
  if (
    !candidate.startsWith("/")
    || candidate.startsWith("//")
    || /[\\\n\r"'()]/.test(candidate)
    || (image && !/^\/images\/[a-zA-Z0-9_./-]+\.(?:avif|gif|jpe?g|png|webp)$/.test(candidate))
  ) return "";
  return candidate;
}

function blockType(value) {
  const component = text(value?.__component ?? value?.type, 80).toLowerCase();
  if (component.endsWith("card-group") || component === "cards") return "card-group";
  if (component.endsWith("feature-grid") || component === "features") return "feature-grid";
  if (component.endsWith("link-list") || component === "links") return "link-list";
  if (component.endsWith("timeline") || component === "timeline") return "timeline";
  if (component.endsWith("profile") || component === "profile") return "profile";
  if (component.endsWith("quote") || component === "quote") return "quote";
  if (component.endsWith("faq") || component === "faq") return "faq";
  if (component.endsWith("callout") || component === "callout") return "callout";
  if (component.endsWith("copy") || component === "copy") return "copy";
  return "";
}

function normalizeCard(value) {
  const card = unwrap(value);
  const printingId = text(card?.printingId ?? card?.scryfallId, 40).toLowerCase();
  if (!uuidPattern.test(printingId)) return null;
  return {
    printingId,
    badge: text(card?.badge, 50),
    title: text(card?.title, 120),
    description: text(card?.description, 500),
  };
}

function normalizeFeature(value) {
  const feature = unwrap(value);
  const title = text(feature?.title, 100);
  const body = text(feature?.body, 600);
  return title && body ? { title, body } : null;
}

function normalizeTimelineItem(value) {
  const item = unwrap(value);
  const title = text(item?.title, 120);
  const body = text(item?.body, 800);
  if (!title || !body) return null;
  return { label: text(item?.label ?? item?.date, 80), title, body };
}

function normalizeFaqItem(value) {
  const item = unwrap(value);
  const question = text(item?.question ?? item?.title, 180);
  const answer = text(item?.answer ?? item?.body, 1_500);
  return question && answer ? { question, answer } : null;
}

function normalizeLink(value) {
  const item = unwrap(value);
  const label = text(item?.label ?? item?.title, 100);
  const href = localPath(item?.href);
  return label && href ? { label, href, description: text(item?.description, 320) } : null;
}

function normalizeBlock(value, index) {
  const block = unwrap(value);
  const type = blockType(block);
  if (!type) return null;
  const id = `${type}-${text(block?.id, 40) || index + 1}`;
  const heading = text(block?.heading ?? block?.title, 140);
  const eyebrow = text(block?.eyebrow, 80);
  const description = text(block?.description, 800);
  const tone = tones.has(block?.tone) ? block.tone : "light";

  if (type === "copy") {
    const body = text(block?.body, 8_000);
    return heading && body ? { id, type, eyebrow, heading, body, tone } : null;
  }
  if (type === "card-group") {
    const cards = Array.isArray(block?.cards) ? block.cards.map(normalizeCard).filter(Boolean).slice(0, 24) : [];
    if (!heading || !cards.length) return null;
    return {
      id,
      type,
      eyebrow,
      heading,
      description,
      tone,
      layout: cardLayouts.has(block?.layout) ? block.layout : "grid",
      cards,
    };
  }
  if (type === "feature-grid") {
    const features = Array.isArray(block?.features) ? block.features.map(normalizeFeature).filter(Boolean).slice(0, 12) : [];
    return heading && features.length ? { id, type, eyebrow, heading, description, tone, features } : null;
  }
  if (type === "profile") {
    const body = text(block?.body, 4_000);
    const imagePath = localPath(block?.imagePath, true);
    const label = text(block?.label ?? block?.ctaLabel, 60);
    const href = localPath(block?.href ?? block?.ctaHref);
    return heading && body ? {
      id, type, eyebrow, heading, body, tone, imagePath,
      imageAlt: text(block?.imageAlt, 240),
      imageCredit: text(block?.imageCredit, 240),
      label: label && href ? label : "",
      href: label && href ? href : "",
    } : null;
  }
  if (type === "quote") {
    const quote = text(block?.quote ?? block?.body, 1_500);
    return quote ? { id, type, eyebrow, heading, quote, attribution: text(block?.attribution, 160), tone } : null;
  }
  if (type === "timeline") {
    const items = Array.isArray(block?.items) ? block.items.map(normalizeTimelineItem).filter(Boolean).slice(0, 16) : [];
    return heading && items.length ? { id, type, eyebrow, heading, description, tone, items } : null;
  }
  if (type === "faq") {
    const items = Array.isArray(block?.items) ? block.items.map(normalizeFaqItem).filter(Boolean).slice(0, 20) : [];
    return heading && items.length ? { id, type, eyebrow, heading, description, tone, items } : null;
  }
  if (type === "link-list") {
    const links = Array.isArray(block?.links) ? block.links.map(normalizeLink).filter(Boolean).slice(0, 16) : [];
    return heading && links.length ? { id, type, eyebrow, heading, description, tone, links } : null;
  }
  const label = text(block?.label ?? block?.ctaLabel, 60);
  const href = localPath(block?.href ?? block?.ctaHref);
  return heading && description && label && href
    ? { id, type, eyebrow, heading, description, tone, label, href }
    : null;
}

export function normalizeCmsLandingPage(payload, expected = {}) {
  const rawEntry = Array.isArray(payload?.data) ? payload.data[0] : payload?.data;
  const entry = unwrap(rawEntry);
  if (!entry) return null;
  const slug = text(entry.slug, 100).toLowerCase();
  const gameSlug = text(entry.gameSlug, 100).toLowerCase();
  const title = text(entry.title, 160);
  if (
    !slugPattern.test(slug)
    || !slugPattern.test(gameSlug)
    || !title
    || (expected.slug && slug !== expected.slug)
    || (expected.gameSlug && gameSlug !== expected.gameSlug)
  ) return null;
  const normalizedBlocks = Array.isArray(entry.blocks)
    ? entry.blocks.map(normalizeBlock).filter(Boolean).slice(0, 30)
    : [];
  let remainingCards = 60;
  const blocks = normalizedBlocks.flatMap((block) => {
    if (block.type !== "card-group") return [block];
    const cards = block.cards.slice(0, remainingCards);
    remainingCards -= cards.length;
    return cards.length ? [{ ...block, cards }] : [];
  });
  const template = templates.has(entry.template) ? entry.template : "campaign";
  const rawAffiliateCode = text(entry.affiliateCode, 80).toLowerCase();
  const affiliateCode = rawAffiliateCode.length >= 3 && slugPattern.test(rawAffiliateCode)
    ? rawAffiliateCode
    : "";
  if (template === "affiliate" && !affiliateCode) return null;
  return {
    slug,
    gameSlug,
    template,
    eyebrow: text(entry.eyebrow, 80),
    title,
    description: text(entry.description, 1_000),
    heroImagePath: localPath(entry.heroImagePath, true),
    heroImageAlt: text(entry.heroImageAlt, 240),
    heroImageCredit: text(entry.heroImageCredit, 240),
    ctaLabel: text(entry.ctaLabel, 60),
    ctaHref: localPath(entry.ctaHref),
    affiliateName: template === "affiliate" ? text(entry.affiliateName, 120) || title : "",
    affiliateCode: template === "affiliate" ? affiliateCode : "",
    affiliateDisclosure: template === "affiliate"
      ? text(entry.affiliateDisclosure, 1_000)
        || `This page is part of a TCGRec affiliate partnership. Purchases made here may be attributed to ${text(entry.affiliateName, 120) || title}; prices and seller ranking are unchanged.`
      : "",
    blocks,
    seoTitle: text(entry.seoTitle, 160) || title,
    seoDescription: text(entry.seoDescription, 320) || text(entry.description, 320),
    source: "cms",
  };
}

function collectionName(value) {
  return /^[a-z0-9-]+$/.test(value ?? "") ? value : DEFAULT_COLLECTION;
}

export async function getLandingPage(gameSlug, slug, options = {}) {
  if (!slugPattern.test(gameSlug) || !slugPattern.test(slug)) return null;
  const baseUrl = (options.baseUrl ?? process.env.STRAPI_URL ?? "http://localhost:1337").replace(/\/$/, "");
  const token = options.token ?? process.env.STRAPI_API_TOKEN ?? "";
  const collection = collectionName(options.collection ?? process.env.TCGREC_CMS_LANDING_COLLECTION);
  const client = createCmsClient({ baseUrl, token, timeoutMs: 3000, fetchImpl: options.fetchImpl });
  const params = new URLSearchParams({
    "filters[slug][$eq]": slug,
    "filters[gameSlug][$eq]": gameSlug,
    "populate[blocks][populate]": "*",
    status: "published",
  });
  try {
    return normalizeCmsLandingPage(await client.request(`/${collection}?${params}`), { gameSlug, slug });
  } catch {
    return null;
  }
}
