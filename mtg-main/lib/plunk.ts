/**
 * lib/plunk.ts — Plunk REST API client (server-only).
 *
 * Plunk handles contact management and event tracking.
 * Actual email delivery uses lib/email.ts (Gmail SMTP) because
 * Plunk requires AWS SES which isn't available locally.
 *
 * Supported endpoints in driaug/plunk:latest:
 *   GET  /health          — unauthenticated health probe
 *   GET  /v1/contacts     — list all contacts (array, not paginated)
 *   POST /v1/contacts     — upsert a contact by email
 *   DELETE /v1/contacts/:id — delete a contact
 *   POST /v1/contacts/:id/subscribe
 *   POST /v1/contacts/:id/unsubscribe
 *   POST /v1/track        — fire a named event for a contact
 *   POST /v1/send         — send a transactional email (requires verified domain)
 */

const BASE_URL = (process.env.PLUNK_API_URL ?? 'http://localhost:8081').replace(/\/$/, '');
const SECRET_KEY = process.env.PLUNK_SECRET_API_KEY ?? '';

async function plunkFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${SECRET_KEY}`,
      ...(options.headers ?? {}),
    },
    signal: options.signal ?? AbortSignal.timeout(5000),
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      `Plunk ${options.method ?? 'GET'} ${path} failed (${res.status}): ${body?.message ?? res.statusText}`
    );
  }
  return body as T;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PlunkContact {
  id: string;
  email: string;
  subscribed: boolean;
  data: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlunkTrackResult {
  success: boolean;
  contact: string;
  event: string;
  timestamp: string;
}

export interface PlunkSendResult {
  success: boolean;
  emails?: unknown[];
}

// ─── Health ───────────────────────────────────────────────────────────────────

export async function plunkHealthy(): Promise<boolean> {
  if (!SECRET_KEY) return false;
  try {
    const res = await fetch(`${BASE_URL}/health`, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

// ─── Contacts ─────────────────────────────────────────────────────────────────

export async function listContacts(): Promise<PlunkContact[]> {
  return plunkFetch<PlunkContact[]>('/v1/contacts');
}

export async function upsertContact(
  email: string,
  data?: Record<string, unknown>
): Promise<PlunkContact> {
  return plunkFetch<PlunkContact>('/v1/contacts', {
    method: 'POST',
    body: JSON.stringify({ email, data }),
  });
}

export async function deleteContact(id: string): Promise<void> {
  return plunkFetch<void>(`/v1/contacts/${id}`, { method: 'DELETE' });
}

export async function subscribeContact(id: string): Promise<PlunkContact> {
  return plunkFetch<PlunkContact>(`/v1/contacts/${id}/subscribe`, { method: 'POST' });
}

export async function unsubscribeContact(id: string): Promise<PlunkContact> {
  return plunkFetch<PlunkContact>(`/v1/contacts/${id}/unsubscribe`, { method: 'POST' });
}

// ─── Events ───────────────────────────────────────────────────────────────────

/**
 * Track a Plunk event for a contact.
 * Plunk will execute any Action/automation attached to this event
 * (templates and delivery are configured entirely in the Plunk UI).
 */
export async function trackEvent(
  event: string,
  email: string,
  data?: Record<string, unknown>
): Promise<PlunkTrackResult> {
  return plunkFetch<PlunkTrackResult>('/v1/track', {
    method: 'POST',
    body: JSON.stringify({ event, email, data }),
  });
}

// ─── Send ─────────────────────────────────────────────────────────────────────

export async function sendEmail(params: {
  to: string;
  subject: string;
  body: string;
}): Promise<PlunkSendResult> {
  return plunkFetch<PlunkSendResult>('/v1/send', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
