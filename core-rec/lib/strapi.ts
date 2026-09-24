/**
 * Strapi v5 REST API client
 *
 * All operations are server-side only — STRAPI_API_TOKEN is never exposed to the browser.
 *
 * Strapi v5 differences from v4:
 *  - `publicationState` param removed → use `status=draft|published`
 *  - Publish: POST /api/articles/:documentId/actions/publish  (same)
 *  - UID fields are NOT auto-generated on create — must pass slug explicitly
 *  - Single entry fetched as `{ data: {...} }` (flat, no nested `attributes`)
 */

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const BASE = (process.env.STRAPI_URL ?? 'http://localhost:1337').replace(/\/$/, '');
const TOKEN = process.env.STRAPI_API_TOKEN ?? '';

function reqHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
  };
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ArticleCategory = 'basics' | 'strategy' | 'deckbuilding' | 'community' | 'other';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface StrapiArticle {
  id: number;
  documentId: string;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  category: ArticleCategory;
  coverImage: {
    url: string;
    alternativeText: string | null;
    width: number | null;
    height: number | null;
    formats: {
      thumbnail?: { url: string; width: number; height: number };
      small?: { url: string; width: number; height: number };
      medium?: { url: string; width: number; height: number };
      large?: { url: string; width: number; height: number };
    } | null;
  } | null;
  author: string;
  authorId: string;
  reviewStatus: ReviewStatus;
  reviewNote: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface StrapiListResponse {
  data: StrapiArticle[];
  meta: { pagination: { page: number; pageSize: number; pageCount: number; total: number } };
}

interface StrapiSingleResponse {
  data: StrapiArticle;
}

// ---------------------------------------------------------------------------
// Slug helper (Strapi v5 doesn't auto-generate UIDs via REST)
// ---------------------------------------------------------------------------

function generateSlug(title: string): string {
  const base =
    title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '') || 'article';
  // Append a short timestamp suffix to avoid collisions
  return `${base}-${Date.now().toString(36)}`;
}

// ---------------------------------------------------------------------------
// Media URL helper
// ---------------------------------------------------------------------------

/**
 * Strapi returns coverImage.url as a relative path (e.g. /uploads/foo.jpg).
 * Resolve it to an absolute URL using the server-side STRAPI_URL.
 */
function abs(url: string): string {
  return url.startsWith('http') ? url : `${BASE}${url}`;
}

function resolveArticle(article: StrapiArticle): StrapiArticle {
  if (!article?.coverImage?.url) return article;
  const img = article.coverImage;
  const formats = img.formats
    ? (Object.fromEntries(
        Object.entries(img.formats).map(([k, v]) => [k, v ? { ...v, url: abs(v.url) } : v])
      ) as typeof img.formats)
    : img.formats;
  return {
    ...article,
    coverImage: { ...img, url: abs(img.url), formats },
  };
}

// ---------------------------------------------------------------------------
// Core fetch wrapper
// ---------------------------------------------------------------------------

async function strapiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = `${BASE}/api${path}`;
  const res = await fetch(url, {
    ...init,
    headers: { ...reqHeaders(), ...((init.headers as Record<string, string> | undefined) ?? {}) },
    cache: 'no-store',
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Strapi ${res.status}: ${text}`);
  }

  return res.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Fetch published (live) articles for the listing page */
export async function getPublishedArticles(
  opts: {
    page?: number;
    pageSize?: number;
    category?: ArticleCategory;
  } = {}
): Promise<{ articles: StrapiArticle[]; total: number; pageCount: number }> {
  const params = new URLSearchParams({
    'pagination[page]': String(opts.page ?? 1),
    'pagination[pageSize]': String(opts.pageSize ?? 12),
    'filters[reviewStatus][$eq]': 'approved',
    sort: 'publishedAt:desc',
    populate: 'coverImage',
    status: 'published', // Strapi v5: replaces publicationState=live
  });
  if (opts.category) {
    params.set('filters[category][$eq]', opts.category);
  }

  const res = await strapiRequest<StrapiListResponse>(`/articles?${params}`);
  return {
    articles: res.data.map(resolveArticle),
    total: res.meta.pagination.total,
    pageCount: res.meta.pagination.pageCount,
  };
}

/** Fetch a single published article by slug */
export async function getArticleBySlug(slug: string): Promise<StrapiArticle | null> {
  // Fetch both draft and published so edit page can load unpublished articles
  const params = new URLSearchParams({
    'filters[slug][$eq]': slug,
    populate: 'coverImage',
    status: 'draft', // draft includes published entries in Strapi v5
  });

  const res = await strapiRequest<StrapiListResponse>(`/articles?${params}`);
  return res.data[0] ? resolveArticle(res.data[0]) : null;
}

/** Fetch a single article by documentId (for ownership checks, includes drafts) */
export async function getArticleById(documentId: string): Promise<StrapiArticle | null> {
  try {
    const res = await strapiRequest<StrapiSingleResponse>(
      `/articles/${documentId}?populate=coverImage&status=draft`
    );
    return resolveArticle(res.data);
  } catch {
    return null;
  }
}

/** Fetch all articles by a specific user (including drafts) */
export async function getUserArticles(authorId: string): Promise<StrapiArticle[]> {
  const params = new URLSearchParams({
    'filters[authorId][$eq]': authorId,
    status: 'draft',
    sort: 'updatedAt:desc',
    'pagination[pageSize]': '50',
  });

  const res = await strapiRequest<StrapiListResponse>(`/articles?${params}`);
  return res.data.map(resolveArticle);
}

/**
 * Upload a file to Strapi's media library (server-side, using API token).
 * Returns the Strapi file ID to associate with an article's coverImage field.
 */
export async function uploadCoverImage(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<number> {
  const url = `${BASE}/api/upload`;
  const form = new FormData();
  form.append('files', new Blob([buffer.buffer as ArrayBuffer], { type: mimeType }), filename);

  const res = await fetch(url, {
    method: 'POST',
    headers: TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {},
    body: form,
    cache: 'no-store',
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Strapi upload ${res.status}: ${text}`);
  }

  const json = (await res.json()) as Array<{ id: number }>;
  if (!Array.isArray(json) || !json[0]?.id) {
    throw new Error('Unexpected Strapi upload response');
  }
  return json[0].id;
}

/** Create a new draft article */
export async function createArticle(data: {
  title: string;
  content: string;
  summary?: string;
  category: ArticleCategory;
  author: string;
  authorId: string;
  coverImageId?: number;
}): Promise<StrapiArticle> {
  const { coverImageId, ...rest } = data;
  const res = await strapiRequest<StrapiSingleResponse>('/articles', {
    method: 'POST',
    body: JSON.stringify({
      data: {
        ...rest,
        slug: generateSlug(data.title), // Strapi v5: UID not auto-generated via REST
        reviewStatus: 'pending',
        ...(coverImageId !== undefined ? { coverImage: coverImageId } : {}),
      },
    }),
  });
  return resolveArticle(res.data);
}

/** Update article content */
export async function updateArticle(
  documentId: string,
  data: {
    title?: string;
    content?: string;
    summary?: string;
    category?: ArticleCategory;
    coverImageId?: number;
  }
): Promise<StrapiArticle> {
  // Regenerate slug if title changed
  const { coverImageId, ...rest } = data;
  const payload: Record<string, unknown> = { ...rest };
  if (data.title) {
    payload.slug = generateSlug(data.title);
  }
  if (coverImageId !== undefined) {
    payload.coverImage = coverImageId;
  }

  const res = await strapiRequest<StrapiSingleResponse>(`/articles/${documentId}`, {
    method: 'PUT',
    body: JSON.stringify({ data: payload }),
  });
  return resolveArticle(res.data);
}

/** Save review result and publish if approved */
export async function setReviewResult(
  documentId: string,
  status: ReviewStatus,
  note: string
): Promise<void> {
  // In Strapi v5 the separate /actions/publish endpoint returns 405.
  // Setting publishedAt in the PUT body triggers publication directly.
  await strapiRequest(`/articles/${documentId}`, {
    method: 'PUT',
    body: JSON.stringify({
      data: {
        reviewStatus: status,
        reviewNote: note,
        ...(status === 'approved' ? { publishedAt: new Date().toISOString() } : {}),
      },
    }),
  });
}
