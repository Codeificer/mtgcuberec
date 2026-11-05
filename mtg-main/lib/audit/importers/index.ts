/**
 * lib/audit/importers/index.ts
 *
 * URL adapter registry with hostname allowlist and feature-flag gating.
 * Each adapter is independently disableable without affecting paste/file audits.
 */

import type { AdapterResult } from '../contracts';
import { fetchCubeCobra } from './cube-cobra';
import { fetchMoxfield } from './moxfield';
import { fetchArchidekt } from './archidekt';

/** Per-adapter feature flags — read from env vars. */
const FLAGS = {
  cubeCobra:  process.env.AUDIT_IMPORTER_CUBE_COBRA  !== 'false',
  moxfield:   process.env.AUDIT_IMPORTER_MOXFIELD    !== 'false',
  archidekt:  process.env.AUDIT_IMPORTER_ARCHIDEKT   !== 'false',
};

/** Supported public hostnames for the import URL field. */
export const ALLOWED_IMPORT_HOSTNAMES = [
  ...(FLAGS.cubeCobra  ? ['cubecobra.com', 'www.cubecobra.com']   : []),
  ...(FLAGS.moxfield   ? ['moxfield.com',  'www.moxfield.com']    : []),
  ...(FLAGS.archidekt  ? ['archidekt.com', 'www.archidekt.com']   : []),
];

/**
 * Detect which provider handles a URL.
 * Returns null when no enabled adapter recognises the URL.
 */
export function detectProvider(url: string): string | null {
  let parsed: URL;
  try { parsed = new URL(url); } catch { return null; }

  const host = parsed.hostname.toLowerCase();
  if (FLAGS.cubeCobra  && (host === 'cubecobra.com'  || host === 'www.cubecobra.com'))  return 'cube-cobra';
  if (FLAGS.moxfield   && (host === 'moxfield.com'   || host === 'www.moxfield.com'))   return 'moxfield';
  if (FLAGS.archidekt  && (host === 'archidekt.com'  || host === 'www.archidekt.com'))  return 'archidekt';
  return null;
}

/** Fetch and convert a public cube/deck URL using the appropriate adapter. */
export async function fetchImportUrl(url: string): Promise<AdapterResult> {
  const provider = detectProvider(url);
  if (!provider) return { ok: false, error: 'UNSUPPORTED_EXPORT' };

  if (provider === 'cube-cobra')  return fetchCubeCobra(url);
  if (provider === 'moxfield')    return fetchMoxfield(url);
  if (provider === 'archidekt')   return fetchArchidekt(url);

  return { ok: false, error: 'UNSUPPORTED_EXPORT' };
}
