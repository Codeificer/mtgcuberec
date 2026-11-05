/**
 * NodeBB API client — server-side only.
 * Uses a master Bearer token; never exposed to the browser.
 *
 * NodeBB Write API reference:
 * https://docs.nodebb.org/api/write/
 */

const NODEBB_URL = process.env.NODEBB_URL ?? '';
const NODEBB_API_TOKEN = process.env.NODEBB_API_TOKEN ?? '';

if (!NODEBB_URL) {
  console.warn('[nodebb] NODEBB_URL is not set');
}

/** Shared fetch helper */
async function nodebbFetch<T>(path: string): Promise<T> {
  if (!NODEBB_URL) {
    throw new Error('[nodebb] NODEBB_URL is not set');
  }
  const url = `${NODEBB_URL}${path}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${NODEBB_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    next: { revalidate: 60 }, // cache for 60s
    signal: AbortSignal.timeout(3000),
  });

  if (!res.ok) {
    throw new Error(`NodeBB API error ${res.status} for ${path}`);
  }

  return res.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface NodeBBCategory {
  cid: number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  bgColor: string;
  color: string;
  topicCount: number;
  postCount: number;
}

export interface NodeBBTopic {
  tid: number;
  title: string;
  slug: string;
  uid: number;
  user: {
    uid: number;
    username: string;
    picture?: string;
  };
  cid: number;
  postcount: number;
  viewcount: number;
  timestamp: number;
  lastposttime: number;
  teaser?: {
    content: string;
    user: {
      username: string;
      picture?: string;
    };
  };
}

export interface NodeBBPost {
  pid: number;
  tid: number;
  uid: number;
  content: string;
  timestamp: number;
  user: {
    uid: number;
    username: string;
    picture?: string;
  };
  topic: {
    title: string;
    slug: string;
  };
}

interface CategoryListResponse {
  categories: NodeBBCategory[];
}

interface TopicListResponse {
  topics: NodeBBTopic[];
}

interface RecentPostsResponse {
  posts: NodeBBPost[];
}

// ---------------------------------------------------------------------------
// Public API helpers
// ---------------------------------------------------------------------------

/** List all top-level categories */
export async function getCategories(): Promise<NodeBBCategory[]> {
  const data = await nodebbFetch<{ response: CategoryListResponse }>(
    '/api/categories',
  );
  return data.response?.categories ?? [];
}

/**
 * Get recent topics (sorted by last-post time, newest first).
 * Uses NodeBB's `/api/recent` endpoint.
 */
export async function getRecentTopics(page = 1): Promise<NodeBBTopic[]> {
  const data = await nodebbFetch<{ response: TopicListResponse }>(
    `/api/recent?page=${page}`,
  );
  return data.response?.topics ?? [];
}

/**
 * Get popular/active topics.
 * Uses NodeBB's `/api/popular` endpoint.
 */
export async function getPopularTopics(
  term: 'daily' | 'weekly' | 'monthly' = 'weekly',
): Promise<NodeBBTopic[]> {
  const data = await nodebbFetch<{ response: TopicListResponse }>(
    `/api/popular?term=${term}`,
  );
  return data.response?.topics ?? [];
}

/**
 * Get topics for a specific category.
 */
export async function getCategoryTopics(
  slug: string,
  page = 1,
): Promise<NodeBBTopic[]> {
  const data = await nodebbFetch<{ response: TopicListResponse }>(
    `/api/category/${slug}?page=${page}`,
  );
  return data.response?.topics ?? [];
}

/**
 * Get recent posts (for a "latest posts" feed).
 */
export async function getRecentPosts(page = 1): Promise<NodeBBPost[]> {
  const data = await nodebbFetch<{ response: RecentPostsResponse }>(
    `/api/recent/posts/${page}`,
  );
  return data.response?.posts ?? [];
}
