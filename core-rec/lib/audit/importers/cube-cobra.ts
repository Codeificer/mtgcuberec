/**
 * lib/audit/importers/cube-cobra.ts
 *
 * Cube Cobra adapter — fetches a public cube and converts it to ImportedCube.
 * Uses the public JSON API (no credentials required for public cubes).
 *
 * Supported hostnames: cubecobra.com, www.cubecobra.com
 */

import type { ImportedCube, ImportedCubeCard, AdapterResult, AuditSection } from '../contracts';
import { AUDIT_LIMITS } from '../contracts';

const ALLOWED_HOSTS = new Set(['cubecobra.com', 'www.cubecobra.com']);
const API_BASE = 'https://cubecobra.com/cube/api/cubejson';

function parseCubeId(url: URL): string | null {
  // https://cubecobra.com/cube/overview/<id>
  // https://cubecobra.com/cube/list/<id>
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[0] === 'cube' && parts.length >= 3) return parts[2]!;
  if (parts.length === 1) return parts[0]!;
  return null;
}

export async function fetchCubeCobra(rawUrl: string): Promise<AdapterResult> {
  let parsed: URL;
  try { parsed = new URL(rawUrl); } catch { return { ok: false, error: 'UNSUPPORTED_EXPORT' }; }

  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    return { ok: false, error: 'UNSUPPORTED_EXPORT' };
  }

  const cubeId = parseCubeId(parsed);
  if (!cubeId) return { ok: false, error: 'SOURCE_NOT_FOUND' };

  let resp: Response;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), AUDIT_LIMITS.URL_TIMEOUT_MS);
    resp = await fetch(`${API_BASE}/${cubeId}`, {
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
  if (resp.status === 403 || resp.status === 401) return { ok: false, error: 'PRIVATE_SOURCE' };
  if (resp.status === 429) return { ok: false, error: 'PROVIDER_RATE_LIMITED' };
  if (!resp.ok) return { ok: false, error: 'PROVIDER_UNAVAILABLE' };

  const contentLength = parseInt(resp.headers.get('content-length') ?? '0', 10);
  if (contentLength > AUDIT_LIMITS.URL_MAX_BODY_BYTES) return { ok: false, error: 'RESPONSE_TOO_LARGE' };

  let data: any;
  try {
    const text = await resp.text();
    if (text.length > AUDIT_LIMITS.URL_MAX_BODY_BYTES) return { ok: false, error: 'RESPONSE_TOO_LARGE' };
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'UNSUPPORTED_EXPORT' };
  }

  const title: string = data?.name ?? data?.cube?.name ?? '';
  const rawCards: any[] = data?.cards ?? data?.cube?.cards ?? [];

  if (!Array.isArray(rawCards)) return { ok: false, error: 'UNSUPPORTED_EXPORT' };

  const cards: ImportedCubeCard[] = rawCards.map((c: any) => {
    const name: string = c?.details?.name ?? c?.name ?? c ?? '';
    const setCode: string | undefined = c?.details?.set ?? c?.set ?? undefined;
    const collectorNumber: string | undefined = c?.details?.collector_number ?? undefined;
    const isMaybe = c?.board === 'maybeboard';
    const section: AuditSection = isMaybe ? 'MAYBEBOARD' : 'MAIN';
    return { name, quantity: 1, setCode, collectorNumber, section };
  });

  const cube: ImportedCube = { provider: 'cube-cobra', title, cards };
  return { ok: true, cube };
}
