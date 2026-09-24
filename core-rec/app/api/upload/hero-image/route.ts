/**
 * POST /api/upload/hero-image
 *
 * Admin-only. Accepts a multipart/form-data body with a single `file` field
 * and an optional `mode` field ('light' | 'dark') used only for the storage key.
 * Uploads to R2 under `hero-images/hero-<mode>-<timestamp>.<ext>` and returns
 * the public URL.
 *
 * Returns: { url: string }
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/server/auth';
import { uploadFile } from '@/lib/storage';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png':  'png',
  'image/webp': 'webp',
  'image/gif':  'gif',
};

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  // Admin only
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if ((session.user as any)?.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid form data' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 });
  }

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: 'File must be a JPEG, PNG, WebP, or GIF image' },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'Image must be 10 MB or smaller' }, { status: 400 });
  }

  const mode = formData.get('mode') === 'dark' ? 'dark' : 'light';
  const key  = `hero-images/hero-${mode}-${Date.now()}.${ext}`;

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await uploadFile(key, buffer, file.type);
    return NextResponse.json({ url });
  } catch (err) {
    console.error('[hero-image upload]', err);
    return NextResponse.json(
      { error: 'Upload failed. Check your R2 configuration.' },
      { status: 500 }
    );
  }
}
