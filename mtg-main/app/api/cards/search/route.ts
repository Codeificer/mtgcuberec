/**
 * GET /api/cards/search
 *
 * Public card search endpoint backed by the local CardCache DB.
 * No authentication required. Intended for cross-origin consumption by
 * tcg-main (port 3003) — CORS is restricted to that origin in production.
 *
 * Query params:
 *   scryfallId   – exact Scryfall printing UUID
 *   q            – name substring (optional)
 *   colors       – comma-separated colour letters e.g. "W,U"
 *   exactColors  – require exactly the selected colors
 *   supertypes   – comma-separated supertypes
 *   types        – comma-separated type tokens e.g. "Creature,Instant"
 *   subtypes     – comma-separated subtypes
 *   rarities     – comma-separated rarities e.g. "rare,mythic"
 *   oracleText   – substring match on oracle text
 *   keywords     – comma-separated oracle-text keywords (all required)
 *   formats      – comma-separated format legalities (all required)
 *   set          – set code or set-name substring
 *   collectorNumber – exact collector number
 *   finish       – nonfoil, foil, or etched price availability
 *   includePrintings – return every matching printing instead of one row per name
 *   cmcMin       – integer
 *   cmcMax       – integer
 *   powerMin/powerMax, toughnessMin/toughnessMax – integer ranges
 *   priceMin/priceMax – USD range
 *   includeTokens, includeArtCards, includeNumberedCards – opt-in card variants
 *   page         – 1-based, default 1
 *   pageSize     – 1-100, default 20
 */

import { NextRequest, NextResponse } from 'next/server';
import { scryfall, buildSearchQuery } from '@/lib/api/scryfall';

const TCGMAIN_ORIGIN = process.env.TCGMAIN_ORIGIN ?? 'http://localhost:3003';

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed =
    origin === TCGMAIN_ORIGIN ||
    origin === 'http://localhost:3003' ||
    origin === 'https://tcgrec.com'
      ? origin
      : null;

  if (!allowed) return {};
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(req.headers.get('origin')),
  });
}

export async function GET(req: NextRequest) {
  const origin = req.headers.get('origin');
  const sp = req.nextUrl.searchParams;

  // --- Parse query params -----------------------------------------------
  const q = sp.get('q') ?? undefined;
  const rawScryfallId = sp.get('scryfallId')?.trim();
  const scryfallId =
    rawScryfallId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(rawScryfallId)
      ? rawScryfallId
      : undefined;
  if (rawScryfallId && !scryfallId) {
    return NextResponse.json(
      { error: 'Invalid Scryfall printing ID.' },
      { status: 400, headers: corsHeaders(origin) }
    );
  }
  const colors = sp.get('colors')
    ? sp
        .get('colors')!
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean)
    : undefined;
  const exactColors = sp.get('exactColors') === 'true';
  const supertypes = sp.get('supertypes')
    ? sp
        .get('supertypes')!
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)
    : undefined;
  const types = sp.get('types')
    ? sp
        .get('types')!
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : undefined;
  const subtypes = sp.get('subtypes')
    ? sp
        .get('subtypes')!
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)
    : undefined;
  const rarities = sp.get('rarities')
    ? sp
        .get('rarities')!
        .split(',')
        .map((r) => r.trim().toLowerCase())
        .filter(Boolean)
    : undefined;
  const oracleText = sp.get('oracleText') ?? undefined;
  const keywords = sp.get('keywords')
    ? sp
        .get('keywords')!
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)
    : undefined;
  const formats = sp.get('formats')
    ? sp
        .get('formats')!
        .split(',')
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean)
    : undefined;
  const set = sp.get('set')?.trim() || undefined;
  const collectorNumber = sp.get('collectorNumber')?.trim().replace(/^#/, '') || undefined;
  const rawFinish = sp.get('finish');
  const finish: 'nonfoil' | 'foil' | 'etched' | undefined =
    rawFinish === 'nonfoil' || rawFinish === 'foil' || rawFinish === 'etched'
      ? rawFinish
      : undefined;
  const includePrintings = sp.get('includePrintings') === 'true';

  const rawCmcMin = sp.get('cmcMin');
  const rawCmcMax = sp.get('cmcMax');
  const cmcMin = rawCmcMin !== null ? parseInt(rawCmcMin, 10) : undefined;
  const cmcMax = rawCmcMax !== null ? parseInt(rawCmcMax, 10) : undefined;
  const numericParam = (name: string, integer = true) => {
    const value = sp.get(name);
    if (value === null || value.trim() === '') return undefined;
    const parsed = integer ? Number.parseInt(value, 10) : Number.parseFloat(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
  };
  const powerMin = numericParam('powerMin');
  const powerMax = numericParam('powerMax');
  const toughnessMin = numericParam('toughnessMin');
  const toughnessMax = numericParam('toughnessMax');
  const priceMin = numericParam('priceMin', false);
  const priceMax = numericParam('priceMax', false);
  const includeTokens = sp.get('includeTokens') === 'true';
  const includeArtCards = sp.get('includeArtCards') === 'true';
  const includeNumberedCards = sp.get('includeNumberedCards') === 'true';

  const page = Math.max(1, parseInt(sp.get('page') ?? '1', 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(sp.get('pageSize') ?? '20', 10)));

  // --- Build query string and call CardCache DB -------------------------
  const queryStr = buildSearchQuery({
    query: q,
    colors,
    exactColors,
    supertypes,
    types,
    subtypes,
    rarities,
    cmcMin: !isNaN(cmcMin as number) ? cmcMin : undefined,
    cmcMax: !isNaN(cmcMax as number) ? cmcMax : undefined,
    powerMin,
    powerMax,
    toughnessMin,
    toughnessMax,
    includeTokens,
    includeArtCards,
    includeNumberedCards,
  });

  const extras = {
    scryfallId,
    oracleText,
    keywords,
    formats,
    priceMin,
    priceMax,
    set,
    collectorNumber,
    finish,
    includePrintings,
  };
  const result = await scryfall.searchCards(queryStr, page, pageSize, extras);

  // --- Paginate in-process (searchCards returns up to 500 at once) -----
  const total = result.totalCards;
  const start = (page - 1) * pageSize;
  const items = result.cards.slice(start, start + pageSize).map((c) => ({
    scryfallId: c.scryfallId,
    name: c.name,
    manaCost: c.manaCost,
    cmc: c.cmc,
    colors: c.colors,
    type: c.type,
    rarity: c.rarity,
    set: c.set,
    setName: c.setName,
    collectorNumber: c.collectorNumber,
    imageUrl: c.imageUrl,
    previewImageUrl: c.previewImageUrl,
    oracleText: c.oracleText,
    power: c.power,
    toughness: c.toughness,
    prices: c.prices,
  }));

  return NextResponse.json(
    {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
    {
      headers: {
        ...corsHeaders(origin),
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    }
  );
}
