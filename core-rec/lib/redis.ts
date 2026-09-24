import { Redis } from '@upstash/redis';

// Check if using Upstash (https) or local Redis / missing
const isUpstash = process.env.REDIS_URL?.startsWith('https://');

// For production with Upstash, use the real client.
// For local development, use a process-global in-memory store so that all
// requests within the same Next.js dev server share the same Map instance.
export const redis = isUpstash
  ? new Redis({
      url: process.env.REDIS_URL!,
      token: process.env.REDIS_TOKEN || '',
    })
  : createLocalRedisClient();

// ─── In-memory Redis mock ────────────────────────────────────────────────────
// Stored on globalThis so Hot Module Replacement and multiple module
// evaluations within the same process all share one Map.
declare global {
  // eslint-disable-next-line no-var
  var __redisMockStore: Map<string, { value: any; expiry?: number }> | undefined;
}

function createLocalRedisClient() {
  if (!global.__redisMockStore) {
    global.__redisMockStore = new Map();
    console.warn('[redis] No Upstash URL configured — using in-memory store for dev.');
  }
  const store = global.__redisMockStore;

  return {
    async get(key: string) {
      const item = store.get(key);
      if (!item) return null;
      if (item.expiry && Date.now() > item.expiry) {
        store.delete(key);
        return null;
      }
      return item.value;
    },
    async set(key: string, value: any) {
      store.set(key, { value });
      return 'OK';
    },
    async setex(key: string, seconds: number, value: any) {
      store.set(key, { value, expiry: Date.now() + seconds * 1000 });
      return 'OK';
    },
    async del(key: string) {
      store.delete(key);
      return 1;
    },
    async exists(key: string) {
      return store.has(key) ? 1 : 0;
    },
    async incr(key: string) {
      const item = store.get(key);
      const current = item?.value || 0;
      const newValue = current + 1;
      store.set(key, { value: newValue });
      return newValue;
    },
    async expire(key: string, seconds: number) {
      const item = store.get(key);
      if (item) {
        item.expiry = Date.now() + seconds * 1000;
        return 1;
      }
      return 0;
    },
  };
}

/**
 * Cache utilities
 */
export const cache = {
  /**
   * Get a value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await redis.get(key);
      return value as T | null;
    } catch (error) {
      console.error(`Cache get error for key ${key}:`, error);
      return null;
    }
  },

  /**
   * Set a value in cache with optional TTL (in seconds)
   */
  async set(key: string, value: any, ttl?: number): Promise<boolean> {
    try {
      if (ttl) {
        await redis.setex(key, ttl, value);
      } else {
        await redis.set(key, value);
      }
      return true;
    } catch (error) {
      console.error(`Cache set error for key ${key}:`, error);
      return false;
    }
  },

  /**
   * Delete a value from cache
   */
  async del(key: string): Promise<boolean> {
    try {
      await redis.del(key);
      return true;
    } catch (error) {
      console.error(`Cache delete error for key ${key}:`, error);
      return false;
    }
  },

  /**
   * Check if a key exists
   */
  async exists(key: string): Promise<boolean> {
    try {
      const result = await redis.exists(key);
      return result === 1;
    } catch (error) {
      console.error(`Cache exists error for key ${key}:`, error);
      return false;
    }
  },

  /**
   * Increment a counter
   */
  async incr(key: string): Promise<number> {
    try {
      return await redis.incr(key);
    } catch (error) {
      console.error(`Cache incr error for key ${key}:`, error);
      return 0;
    }
  },

  /**
   * Set expiration on a key
   */
  async expire(key: string, seconds: number): Promise<boolean> {
    try {
      await redis.expire(key, seconds);
      return true;
    } catch (error) {
      console.error(`Cache expire error for key ${key}:`, error);
      return false;
    }
  },
};

/**
 * Cache key generators
 */
export const cacheKeys = {
  card: (scryfallId: string) => `card:${scryfallId}`,
  cube: (cubeId: string) => `cube:${cubeId}`,
  cubeSlug: (slug: string) => `cube:slug:${slug}`,
  cubeCards: (cubeId: string) => `cube:${cubeId}:cards`,
  userCubes: (userId: string) => `user:${userId}:cubes`,
  draftSession: (sessionId: string) => `draft:${sessionId}`,
  otp: (identifier: string) => `otp:${identifier}`,
  rateLimit: (identifier: string) => `ratelimit:${identifier}`,
  /** Active generator key setting (e.g. "activeGenerator:top-cube-cards") */
  activeGenerator: (family: string) => `setting:activeGenerator:${family}`,
};
