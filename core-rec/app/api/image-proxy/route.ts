/**
 * GET /api/image-proxy?url=<encoded-url>
 *
 * Server-side proxy for external images (e.g. Scryfall CDN) that don't send
 * CORS headers permitting canvas reads.  Fetches the image server-side and
 * streams it back with permissive CORS headers so the client can draw it on a
 * canvas without tainting it.
 *
 * Only allows https:// URLs from a small allowlist of trusted image hosts.
 */

import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_HOSTS = [
  'cards.scryfall.io',
  'c1.scryfall.com',
  'gatherer.wizards.com',
  'pub-86dbd0272267486fa60a37544a68986a.r2.dev',
];

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('url');
  if (!raw) {
    return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
  }

  if (parsed.protocol !== 'https:' || !ALLOWED_HOSTS.includes(parsed.hostname)) {
    return NextResponse.json({ error: 'URL not allowed' }, { status: 403 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(parsed.toString(), {
      headers: { 'User-Agent': 'MTGCubeRec/1.0' },
    });
  } catch {
    return NextResponse.json({ error: 'Upstream fetch failed' }, { status: 502 });
  }

  if (!upstream.ok) {
    return NextResponse.json({ error: `Upstream returned ${upstream.status}` }, { status: 502 });
  }

  const contentType = upstream.headers.get('content-type') ?? 'image/jpeg';
  const body = await upstream.arrayBuffer();

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400, immutable',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
