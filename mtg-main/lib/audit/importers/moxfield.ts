/**
 * lib/audit/importers/moxfield.ts
 *
 * Moxfield adapter — fetches a public deck/cube and converts it to ImportedCube.
 * Moxfield's public API is used; private lists return 401/403.
 *
 * Supported hostnames: moxfield.com, www.moxfield.com
 *
 * NOTE: Verify current Moxfield API terms before enabling in production.
 *       This adapter is behind the AUDIT_IMPORTER_MOXFIELD feature flag.
 */

import type { ImportedCube, ImportedCubeCard, AdapterResult, AuditSection } from '../contracts';
import { AUDIT_LIMITS } from '../contracts';

const ALLOWED_HOSTS = new Set(['moxfield.com', 'www.moxfield.com']);
const API_BASE = 'https://api2.moxfield.com/v3/decks/all';

function parseDeckId(url: URL): string | null {
  // https://www.moxfield.com/decks/<id>
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[0] === 'decks' && parts[1]) return parts[1];
  return null;
}

export async function fetchMoxfield(rawUrl: string): Promise<AdapterResult> {
  let parsed: URL;
  try { parsed = new URL(rawUrl); } catch { return { ok: false, error: 'UNSUPPORTED_EXPORT' }; }

  if (!ALLOWED_HOSTS.has(parsed.hostname)) return { ok: false, error: 'UNSUPPORTED_EXPORT' };

  const deckId = parseDeckId(parsed);
  if (!deckId) return { ok: false, error: 'SOURCE_NOT_FOUND' };

  let resp: Response;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), AUDIT_LIMITS.URL_TIMEOUT_MS);
    resp = await fetch(`${API_BASE}/${deckId}`, {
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
  const sections: Record<string, AuditSection> = {
    mainboard: 'MAIN',
    sideboard: 'MAYBEBOARD',
    maybeboard: 'MAYBEBOARD',
    commanders: 'MAIN',
    companions: 'MAIN',
    tokens: 'TOKENS',
  };

  const cards: ImportedCubeCard[] = [];

  for (const [boardName, sectionKey] of Object.entries(sections)) {
    const board = data?.boards?.[boardName]?.cards;
    if (!board || typeof board !== 'object') continue;
    for (const entry of Object.values(board) as any[]) {
      const name: string = entry?.card?.name ?? '';
      const quantity: number = entry?.quantity ?? 1;
      const setCode: string | undefined = entry?.card?.set ?? undefined;
      const collectorNumber: string | undefined = entry?.card?.cn ?? undefined;
      if (name) {
        cards.push({ name, quantity, setCode, collectorNumber, section: sectionKey });
      }
    }
  }

  const cube: ImportedCube = { provider: 'moxfield', title, cards };
  return { ok: true, cube };
}
