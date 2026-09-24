/**
 * lib/audit/importers/archidekt.ts
 *
 * Archidekt adapter — fetches a public deck and converts it to ImportedCube.
 *
 * Supported hostnames: archidekt.com, www.archidekt.com
 *
 * NOTE: Verify current Archidekt API terms before enabling in production.
 *       This adapter is behind the AUDIT_IMPORTER_ARCHIDEKT feature flag.
 */

import type { ImportedCube, ImportedCubeCard, AdapterResult, AuditSection } from '../contracts';
import { AUDIT_LIMITS } from '../contracts';

const ALLOWED_HOSTS = new Set(['archidekt.com', 'www.archidekt.com']);
const API_BASE = 'https://archidekt.com/api/decks';

function parseDeckId(url: URL): string | null {
  // https://www.archidekt.com/decks/<id>/
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[0] === 'decks' && parts[1]) return parts[1];
  return null;
}

export async function fetchArchidekt(rawUrl: string): Promise<AdapterResult> {
  let parsed: URL;
  try { parsed = new URL(rawUrl); } catch { return { ok: false, error: 'UNSUPPORTED_EXPORT' }; }

  if (!ALLOWED_HOSTS.has(parsed.hostname)) return { ok: false, error: 'UNSUPPORTED_EXPORT' };

  const deckId = parseDeckId(parsed);
  if (!deckId) return { ok: false, error: 'SOURCE_NOT_FOUND' };

  let resp: Response;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), AUDIT_LIMITS.URL_TIMEOUT_MS);
    resp = await fetch(`${API_BASE}/${deckId}/`, {
      signal: controller.signal,
      redirect: 'error',
      headers: { 'User-Agent': 'CubeRec-Audit/1.0' },
    });
    clearTimeout(timeout);
  } catch (err: any) {
    if (err?.name === 'AbortError') return { ok: false, error: 'TIMEOUT' };
    return { ok: false, error: 'PROVIDER_UNAVAILABLE' };
  }

  if (resp.status === 404) return { ok: false, error: 'SOURCE_NOT_FOUND' };
  if (resp.status === 401 || resp.status === 403) return { ok: false, error: 'PRIVATE_SOURCE' };
  if (resp.status === 429) return { ok: false, error: 'PROVIDER_RATE_LIMITED' };
  if (!resp.ok) return { ok: false, error: 'PROVIDER_UNAVAILABLE' };

  const text = await resp.text();
  if (text.length > AUDIT_LIMITS.URL_MAX_BODY_BYTES) return { ok: false, error: 'RESPONSE_TOO_LARGE' };

  let data: any;
  try { data = JSON.parse(text); } catch { return { ok: false, error: 'UNSUPPORTED_EXPORT' }; }

  const title: string = data?.name ?? '';
  const rawCards: any[] = data?.cards ?? [];

  const categoryToSection = (cat: string | undefined): AuditSection => {
    if (!cat) return 'MAIN';
    const l = cat.toLowerCase();
    if (l.includes('maybe') || l.includes('side')) return 'MAYBEBOARD';
    if (l.includes('token')) return 'TOKENS';
    if (l.includes('basic') || l === 'land') return 'BASICS';
    return 'MAIN';
  };

  const cards: ImportedCubeCard[] = rawCards.map((c: any) => ({
    name: c?.card?.oracleCard?.name ?? c?.card?.name ?? '',
    quantity: c?.quantity ?? 1,
    setCode: c?.card?.edition?.editioncode ?? undefined,
    collectorNumber: c?.card?.collectorNumber ?? undefined,
    section: categoryToSection(c?.categories?.[0]),
  })).filter(c => c.name);

  const cube: ImportedCube = { provider: 'archidekt', title, cards };
  return { ok: true, cube };
}
