/**
 * app/api/audit/upload/route.ts
 *
 * File upload endpoint for the Instant Cube Audit.
 * Accepts .txt and .csv files up to 250 KB.
 * Returns a short-lived uploadId that the tRPC create mutation can reference.
 *
 * Binary payloads must not travel through tRPC JSON (section 12.1).
 */

import { NextResponse } from 'next/server';
import { AUDIT_LIMITS } from '@/lib/audit/contracts';

// In-memory store for MVP — replace with Redis/DB for production
const uploadStore = new Map<string, { text: string; expiresAt: number }>();

// Clean up expired entries
function evictExpired() {
  const now = Date.now();
  for (const [key, val] of uploadStore.entries()) {
    if (val.expiresAt < now) uploadStore.delete(key);
  }
}

export async function POST(request: Request) {
  // MIME check
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.includes('multipart/form-data') && !contentType.includes('text/plain')) {
    return NextResponse.json({ error: 'Expected multipart/form-data or text/plain.' }, { status: 415 });
  }

  let text: string;

  if (contentType.includes('multipart/form-data')) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: 'Could not parse form data.' }, { status: 400 });
    }

    const file = formData.get('file');
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'No file field in request.' }, { status: 400 });
    }

    const ext = file.name.toLowerCase().split('.').pop();
    if (ext !== 'txt' && ext !== 'csv') {
      return NextResponse.json({ error: 'Only .txt and .csv files are supported.' }, { status: 400 });
    }

    if (file.size > AUDIT_LIMITS.MAX_FILE_BYTES) {
      return NextResponse.json({ error: `File must be under ${AUDIT_LIMITS.MAX_FILE_BYTES / 1024} KB.` }, { status: 413 });
    }

    try {
      text = await file.text();
    } catch {
      return NextResponse.json({ error: 'Could not read file.' }, { status: 400 });
    }
  } else {
    // Plain text body
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > AUDIT_LIMITS.MAX_FILE_BYTES) {
      return NextResponse.json({ error: 'Body too large.' }, { status: 413 });
    }
    text = new TextDecoder().decode(bytes);
  }

  if (!text.trim()) {
    return NextResponse.json({ error: 'File is empty.' }, { status: 400 });
  }

  evictExpired();

  // Generate a short-lived uploadId (5 minutes TTL)
  const uploadId = crypto.randomUUID().replace(/-/g, '');
  uploadStore.set(uploadId, { text, expiresAt: Date.now() + 5 * 60 * 1000 });

  return NextResponse.json({ uploadId }, { status: 200 });
}

/**
 * Retrieve upload text by ID (used by the tRPC router).
 * This is a same-origin internal helper, not part of the public API.
 */
export function getUploadText(uploadId: string): string | null {
  evictExpired();
  const entry = uploadStore.get(uploadId);
  if (!entry) return null;
  uploadStore.delete(uploadId); // consume once
  return entry.text;
}
