/**
 * Card data client
 *
 * Primary source: CardCache table (populated by the bulk importer at
 * /api/admin/bulk-import).  The Scryfall live API is only used as a
 * last-resort fallback for individual card lookups when a card is missing
 * from the local DB (e.g. before the first bulk import has been run).
 *
 * Search, autocomplete, and random are all served from the local DB — no
 * live Scryfall API calls are made for those operations.
 */

import { Prisma } from '@prisma/client';
import type { Card } from '@/types';
import { cache, cacheKeys } from '@/lib/redis';
import { resolveCardImageUrl, resolveCardPreviewUrl } from '@/lib/storage';
import { db } from '@/lib/db';
import { resolveScryfallImages, type ScryfallCardRecord } from '@repo/mtg-scryfall';

const SCRYFALL_API_URL = process.env.SCRYFALL_API_URL || 'https://api.scryfall.com';
const CACHE_TTL = 60 * 60 * 24 * 7; // 7 days

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Map a CardCache DB row → Card DTO. */
function rowToCard(row: any): Card {
  return {
    scryfallId: row.scryfallId,
    name: row.name,
    manaCost: row.manaCost ?? undefined,
    cmc: row.cmc,
    colors: row.colors,
    colorIdentity: row.colorIdentity,
    type: row.type,
    oracleText: row.oracleText ?? undefined,
    power: row.power ?? undefined,
    toughness: row.toughness ?? undefined,
    loyalty: row.loyalty ?? undefined,
    rarity: row.rarity,
    set: row.set,
    setName: row.setName,
    collectorNumber: row.collectorNumber,
    imageUrl: row.imageUrl ?? undefined,
    previewImageUrl: row.previewImageUrl ?? undefined,
    prices: row.prices as Card['prices'],
    legalities: row.legalities as Card['legalities'],
  };
}

// ---------------------------------------------------------------------------
// R2 write-through (called after a live Scryfall API hit)
// ---------------------------------------------------------------------------

/** Upload images to R2, persist to CardCache, warm Redis. */
async function writeThrough(card: Card): Promise<void> {
  if (card.imageUrl) {
    card.imageUrl = await resolveCardImageUrl(card.scryfallId, card.imageUrl);
  }
  if (card.previewImageUrl) {
    card.previewImageUrl = await resolveCardPreviewUrl(card.scryfallId, card.previewImageUrl);
  }

  try {
    await db.cardCache.upsert({
      where: { scryfallId: card.scryfallId },
      create: {
        scryfallId: card.scryfallId,
        name: card.name,
        manaCost: card.manaCost ?? null,
        cmc: card.cmc,
        colors: card.colors,
        colorIdentity: card.colorIdentity,
        type: card.type,
        oracleText: card.oracleText ?? null,
        power: card.power ?? null,
        toughness: card.toughness ?? null,
        loyalty: card.loyalty ?? null,
        rarity: card.rarity,
        set: card.set,
        setName: card.setName,
        collectorNumber: card.collectorNumber,
        imageUrl: card.imageUrl ?? null,
        previewImageUrl: card.previewImageUrl ?? null,
        prices: card.prices ?? Prisma.JsonNull,
        legalities: (card.legalities as any) ?? Prisma.JsonNull,
      },
      update: {
        imageUrl: card.imageUrl ?? null,
        previewImageUrl: card.previewImageUrl ?? null,
      },
    });
  } catch (err) {
    console.error(`[scryfall] Failed to upsert CardCache for ${card.scryfallId}:`, err);
  }

  await cache.del(cacheKeys.card(card.scryfallId));
  await cache.set(cacheKeys.card(card.scryfallId), card, CACHE_TTL);
}

// ---------------------------------------------------------------------------
// Live Scryfall API fallback (single-card only)
// ---------------------------------------------------------------------------

async function fetchFromScryfall(endpoint: string): Promise<any> {
  const res = await fetch(`${SCRYFALL_API_URL}${endpoint}`, {
    headers: { Accept: '*/*', 'User-Agent': 'MTGCubeRec/1.0' },
  });
  if (!res.ok) throw new Error(`Scryfall API error: ${res.status}`);
  return res.json();
}

function transformScryfallCard(data: ScryfallCardRecord): Card {
  const multiverseId = data.multiverse_ids?.[0];
  const gathererUrl = multiverseId
    ? `https://gatherer.wizards.com/Handlers/Image.ashx?multiverseid=${multiverseId}&type=card`
    : null;

  const images = resolveScryfallImages(data);
  const imageUrl = gathererUrl || images.normal || undefined;
  const previewImageUrl = gathererUrl || images.small || imageUrl;

  return {
    scryfallId: data.id,
    name: data.name,
    manaCost: data.mana_cost,
    cmc: data.cmc,
    colors: data.colors || [],
    colorIdentity: data.color_identity || [],
    type: data.type_line,
    oracleText: data.oracle_text,
    power: data.power,
    toughness: data.toughness,
    loyalty: data.loyalty,
    rarity: data.rarity,
    set: data.set,
    setName: data.set_name,
    collectorNumber: data.collector_number,
    imageUrl,
    previewImageUrl,
    prices: {
      usd: data.prices?.usd ?? undefined,
      usd_foil: data.prices?.usd_foil ?? undefined,
      eur: data.prices?.eur ?? undefined,
    },
    legalities: data.legalities,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export class ScryfallClient {
  /**
   * Get a single card by Scryfall ID.
   * Lookup order: Redis → CardCache DB → Scryfall live API (fallback only)
   */
  async getCard(scryfallId: string): Promise<Card | null> {
    const cacheKey = cacheKeys.card(scryfallId);

    // L1: Redis
    const cached = await cache.get<Card>(cacheKey);
    if (cached) return cached;

    // L2: CardCache DB
    try {
      const row = await db.cardCache.findUnique({ where: { scryfallId } });
      if (row) {
        const card = rowToCard(row);
        await cache.set(cacheKey, card, CACHE_TTL);
        return card;
      }
    } catch {
      // DB unavailable — fall through
    }

    // L3: Scryfall live API (last resort)
    try {
      const data = await fetchFromScryfall(`/cards/${scryfallId}`);
      const card = transformScryfallCard(data);
      await writeThrough(card);
      return card;
    } catch (err) {
      console.error(`[scryfall] getCard failed for ${scryfallId}:`, err);
      return null;
    }
  }

  /**
   * Get multiple cards by Scryfall ID.
   * Lookup order: Redis → CardCache DB → Scryfall live API for true misses.
   */
  async getCards(scryfallIds: string[]): Promise<Card[]> {
    const cards: Card[] = [];
    let missing: string[] = [];

    // L1: Redis
    for (const id of scryfallIds) {
      const cached = await cache.get<Card>(cacheKeys.card(id));
      if (cached) {
        cards.push(cached);
      } else {
        missing.push(id);
      }
    }
    if (missing.length === 0) return cards;

    // L2: CardCache DB
    try {
      const rows = await db.cardCache.findMany({ where: { scryfallId: { in: missing } } });
      const foundIds = new Set<string>();
      for (const row of rows) {
        const card = rowToCard(row);
        await cache.set(cacheKeys.card(card.scryfallId), card, CACHE_TTL);
        cards.push(card);
        foundIds.add(card.scryfallId);
      }
      missing = missing.filter((id) => !foundIds.has(id));
    } catch {
      /* fall through */
    }

    if (missing.length === 0) return cards;

    // L3: Scryfall live API for true misses (rare after a bulk import)
    try {
      const res = await fetch(`${SCRYFALL_API_URL}/cards/collection`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'MTGCubeRec/1.0' },
        body: JSON.stringify({ identifiers: missing.map((id) => ({ id })) }),
      });
      if (res.ok) {
        const data = await res.json();
        const fetched: Card[] = data.data.map((c: any) => transformScryfallCard(c));
        await Promise.all(fetched.map((c) => writeThrough(c)));
        cards.push(...fetched);
      }
    } catch (err) {
      console.error('[scryfall] getCards bulk fallback failed:', err);
    }

    return cards;
  }

  /**
   * Search cards from the local CardCache DB.
   * Supports name substring, colors, colorIdentity, types, rarities, cmc range, sets.
   * No live API call is made.
   */
  /**
   * Search cards, returning ONE representative printing per unique name.
   * Uses Prisma distinct + a generous take so a name-based search never
   * hits an arbitrary row-count cap.
   */
  async searchCards(
    query: string,
    _page?: number,
    _pageSize?: number,
    extras?: {
      scryfallId?: string;
      oracleText?: string;
      keywords?: string[];
      formats?: string[];
      priceMin?: number;
      priceMax?: number;
      oracleTags?: string[];
      artTags?: string[];
      set?: string;
      collectorNumber?: string;
      finish?: 'nonfoil' | 'foil' | 'etched';
      includePrintings?: boolean;
    }
  ): Promise<{ cards: Card[]; hasMore: boolean; totalCards: number }> {
    try {
      const baseWhere = buildWhereClause(query);
      const extraClauses: Prisma.CardCacheWhereInput[] = [];

      if (extras?.scryfallId) {
        extraClauses.push({ scryfallId: extras.scryfallId });
      }

      if (extras?.oracleText) {
        extraClauses.push({ oracleText: { contains: extras.oracleText, mode: 'insensitive' } });
      }

      if (extras?.keywords?.length) {
        for (const kw of extras.keywords) {
          extraClauses.push({ oracleText: { contains: kw, mode: 'insensitive' } });
        }
      }

      if (extras?.formats?.length) {
        // legalities is stored as { standard: "legal"|"not_legal"|"banned"|"restricted", ... }
        // Prisma JSON path filter: path ["format"] equals "legal"
        for (const fmt of extras.formats) {
          extraClauses.push({
            legalities: { path: [fmt], equals: 'legal' },
          });
        }
      }

      if (extras?.priceMin !== undefined) {
        // Require a non-null usd price; numeric comparison is done in JS post-fetch
        // since Prisma JSON numeric GTE/LTE is unreliable across adapters
        extraClauses.push({ prices: { path: ['usd'], not: Prisma.JsonNull } });
      }

      if (extras?.oracleTags?.length) {
        for (const tag of extras.oracleTags) {
          extraClauses.push({ oracleTags: { array_contains: tag } });
        }
      }

      if (extras?.artTags?.length) {
        for (const tag of extras.artTags) {
          extraClauses.push({ artTags: { array_contains: tag } });
        }
      }

      if (extras?.set) {
        extraClauses.push({
          OR: [
            { set: { equals: extras.set, mode: 'insensitive' } },
            { setName: { contains: extras.set, mode: 'insensitive' } },
          ],
        });
      }

      if (extras?.collectorNumber) {
        extraClauses.push({ collectorNumber: { equals: extras.collectorNumber, mode: 'insensitive' } });
      }

      if (extras?.finish) {
        const priceKey = extras.finish === 'foil'
          ? 'usd_foil'
          : extras.finish === 'etched'
            ? 'usd_etched'
            : 'usd';
        extraClauses.push({ prices: { path: [priceKey], not: Prisma.JsonNull } });
      }

      const where: Prisma.CardCacheWhereInput =
        extraClauses.length === 0 ? baseWhere : { AND: [baseWhere, ...extraClauses] };

      const rows = await db.cardCache.findMany({
        where,
        distinct: extras?.includePrintings ? undefined : ['name'],
        orderBy: extras?.includePrintings
          ? [{ name: 'asc' }, { setName: 'asc' }, { collectorNumber: 'asc' }]
          : { name: 'asc' },
        take: 500, // larger cap when extras reduce the set
      });

      // Apply price range in JS (Prisma JSON numeric GTE/LTE is unreliable across adapters)
      let cards = rows.map(rowToCard);
      if (extras?.priceMin !== undefined || extras?.priceMax !== undefined) {
        cards = cards.filter((c) => {
          const usd = parseFloat((c.prices as any)?.usd ?? '');
          if (isNaN(usd)) return false;
          if (extras.priceMin !== undefined && usd < extras.priceMin) return false;
          if (extras.priceMax !== undefined && usd > extras.priceMax) return false;
          return true;
        });
      }

      return { cards, hasMore: false, totalCards: cards.length };
    } catch (err) {
      console.error('[scryfall] searchCards DB error:', err);
      return { cards: [], hasMore: false, totalCards: 0 };
    }
  }

  /**
   * Return all printings of a card by exact name, ordered by set then
   * collector number.  Used by the version-picker in the UI.
   */
  async getCardVersions(name: string): Promise<Card[]> {
    try {
      const rows = await db.cardCache.findMany({
        where: { name: { equals: name, mode: 'insensitive' } },
        orderBy: [{ set: 'asc' }, { collectorNumber: 'asc' }],
      });
      return rows.map(rowToCard);
    } catch (err) {
      console.error(`[scryfall] getCardVersions failed for "${name}":`, err);
      return [];
    }
  }

  /**
   * Get a card by name from the local DB.
   */
  async getCardByName(name: string, exact = false): Promise<Card | null> {
    try {
      const where = exact ? { name } : { name: { contains: name, mode: 'insensitive' as const } };
      const row = await db.cardCache.findFirst({ where, orderBy: { name: 'asc' } });
      return row ? rowToCard(row) : null;
    } catch (err) {
      console.error(`[scryfall] getCardByName failed for "${name}":`, err);
      return null;
    }
  }

  /**
   * Autocomplete card names from the local DB.
   */
  async autocomplete(query: string): Promise<string[]> {
    try {
      const rows = await db.cardCache.findMany({
        where: { name: { contains: query, mode: 'insensitive' } },
        select: { name: true },
        distinct: ['name'],
        orderBy: { name: 'asc' },
        take: 20,
      });
      return rows.map((r) => r.name);
    } catch (err) {
      console.error('[scryfall] autocomplete DB error:', err);
      return [];
    }
  }

  /**
   * Return a random card from the local DB.
   */
  async getRandomCard(_query?: string): Promise<Card | null> {
    try {
      const count = await db.cardCache.count();
      if (count === 0) return null;
      const skip = Math.floor(Math.random() * count);
      const row = await db.cardCache.findFirst({ skip });
      return row ? rowToCard(row) : null;
    } catch (err) {
      console.error('[scryfall] getRandomCard DB error:', err);
      return null;
    }
  }
}

// ---------------------------------------------------------------------------
// Prisma where-clause builder — translates our search query string into DB
// conditions that CardCache supports.
// ---------------------------------------------------------------------------

/**
 * Very lightweight query parser — splits on spaces and treats each token as:
 *   c:WU         → colors contains all of W,U
 *   id:WU        → colorIdentity contains all of W,U
 *   t:creature   → type contains "creature"
 *   r:rare       → rarity = "rare"
 *   s:lea        → set = "lea"
 *   cmc>=2       → cmc >= 2
 *   cmc<=4       → cmc <= 4
 *   (anything else) → name contains token
 *
 * All conditions are ANDed.
 */
function buildWhereClause(query: string): Prisma.CardCacheWhereInput {
  const and: Prisma.CardCacheWhereInput[] = [];

  // Wildcard / empty — return all
  if (!query || query === '*') return {};

  const tokens = query.trim().split(/\s+/);
  for (const token of tokens) {
    if (token.startsWith('cx:')) {
      // Exact color match: colors array must equal exactly this set
      // We require each letter to be present AND the total length to match
      const letters = token.slice(3).toUpperCase().split('').filter(Boolean);
      for (const l of letters) and.push({ colors: { has: l } });
      // Exclude cards that have any color NOT in the requested set
      const allColors = ['W', 'U', 'B', 'R', 'G'];
      for (const l of allColors) {
        if (!letters.includes(l)) and.push({ NOT: { colors: { has: l } } });
      }
    } else if (token.startsWith('c:')) {
      const letters = token.slice(2).toUpperCase().split('');
      for (const l of letters) and.push({ colors: { has: l } });
    } else if (token.startsWith('id:')) {
      const letters = token.slice(3).toUpperCase().split('');
      for (const l of letters) and.push({ colorIdentity: { has: l } });
    } else if (token.startsWith('sup:')) {
      // Supertype (Basic, Legendary, Snow, World) — appears before the card type
      and.push({ type: { contains: token.slice(4), mode: 'insensitive' } });
    } else if (token.startsWith('sub:')) {
      // Subtype — appears after the em-dash in the type line
      and.push({ type: { contains: token.slice(4), mode: 'insensitive' } });
    } else if (token.startsWith('t:')) {
      and.push({ type: { contains: token.slice(2), mode: 'insensitive' } });
    } else if (token.startsWith('r:')) {
      and.push({ rarity: { equals: token.slice(2), mode: 'insensitive' } });
    } else if (token.startsWith('s:')) {
      and.push({ set: { equals: token.slice(2), mode: 'insensitive' } });
    } else if (token === 'no-tokens') {
      and.push({ NOT: { type: { contains: 'Token', mode: 'insensitive' } } });
    } else if (token === 'no-art-cards') {
      // Art Series cards have type exactly "Card // Card"
      and.push({ NOT: { type: { equals: 'Card // Card', mode: 'insensitive' } } });
    } else if (token === 'no-numbered') {
      // Serialized/numbered variants have ★ in their collector number
      and.push({ NOT: { collectorNumber: { contains: '★' } } });
    } else if (/^cmc>=\d/.test(token)) {
      and.push({ cmc: { gte: parseFloat(token.slice(4)) } });
    } else if (/^cmc<=\d/.test(token)) {
      and.push({ cmc: { lte: parseFloat(token.slice(4)) } });
    } else if (/^pow>=\d/.test(token)) {
      and.push({ power: { gte: token.slice(4) } });
    } else if (/^pow<=\d/.test(token)) {
      and.push({ power: { lte: token.slice(4) } });
    } else if (/^tou>=\d/.test(token)) {
      and.push({ toughness: { gte: token.slice(4) } });
    } else if (/^tou<=\d/.test(token)) {
      and.push({ toughness: { lte: token.slice(4) } });
    } else {
      // Default: name search
      and.push({ name: { contains: token, mode: 'insensitive' } });
    }
  }

  return and.length === 1 ? and[0]! : { AND: and };
}

// ---------------------------------------------------------------------------
// Singleton + exports
// ---------------------------------------------------------------------------

export const scryfall = new ScryfallClient();

/**
 * Build a query string from structured filter params.
 * Produces tokens that buildWhereClause understands.
 */
export function buildSearchQuery(filters: {
  query?: string;
  colors?: string[];
  exactColors?: boolean;
  colorIdentity?: string[];
  supertypes?: string[];
  types?: string[];
  subtypes?: string[];
  rarities?: string[];
  cmcMin?: number;
  cmcMax?: number;
  powerMin?: number;
  powerMax?: number;
  toughnessMin?: number;
  toughnessMax?: number;
  sets?: string[];
  includeTokens?: boolean;
  includeArtCards?: boolean;
  includeNumberedCards?: boolean;
  // These are handled as extras, not query tokens, but included for signature completeness
  oracleText?: string;
  formats?: string[];
  priceMin?: number;
  priceMax?: number;
  oracleTags?: string[];
  artTags?: string[];
}): string {
  const parts: string[] = [];

  if (filters.query) parts.push(filters.query);
  if (filters.colors?.length) {
    const prefix = filters.exactColors ? 'cx' : 'c';
    parts.push(`${prefix}:${filters.colors.join('')}`);
  }
  if (filters.colorIdentity?.length) parts.push(`id:${filters.colorIdentity.join('')}`);
  if (filters.supertypes?.length) parts.push(...filters.supertypes.map((s) => `sup:${s}`));
  if (filters.types?.length) parts.push(...filters.types.map((t) => `t:${t}`));
  if (filters.subtypes?.length) parts.push(...filters.subtypes.map((s) => `sub:${s}`));
  if (filters.rarities?.length) parts.push(...filters.rarities.map((r) => `r:${r}`));
  if (filters.cmcMin !== undefined) parts.push(`cmc>=${filters.cmcMin}`);
  if (filters.cmcMax !== undefined) parts.push(`cmc<=${filters.cmcMax}`);
  if (filters.powerMin !== undefined) parts.push(`pow>=${filters.powerMin}`);
  if (filters.powerMax !== undefined) parts.push(`pow<=${filters.powerMax}`);
  if (filters.toughnessMin !== undefined) parts.push(`tou>=${filters.toughnessMin}`);
  if (filters.toughnessMax !== undefined) parts.push(`tou<=${filters.toughnessMax}`);
  if (filters.sets?.length) parts.push(...filters.sets.map((s) => `s:${s}`));
  if (!filters.includeTokens) parts.push('no-tokens');
  if (!filters.includeArtCards) parts.push('no-art-cards');
  if (!filters.includeNumberedCards) parts.push('no-numbered');

  return parts.join(' ').trim() || '*';
}
