/**
 * POST /api/upload/cube-image
 *
 * Accepts a multipart/form-data body with a single `file` field.
 * Validates: authenticated, image MIME type, max 10 MB.
 * Uploads to R2 under `cube-images/<cubeId>.<ext>` and returns the public URL.
 *
 * Returns: { url: string }
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/server/auth';
import { uploadFile } from '@/lib/storage';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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

  const buffer = Buffer.from(await file.arrayBuffer());
  // Key is per-user+timestamp so repeated uploads don't collide mid-create
  const key = `cube-images/${session.user.id}-${Date.now()}.${ext}`;

  try {
    const url = await uploadFile(key, buffer, file.type);
    return NextResponse.json({ url });
  } catch (err) {
    console.error('[cube-image upload]', err);
    return NextResponse.json(
      { error: 'Upload failed. Check your R2 configuration.' },
      { status: 500 }
    );
  }
}
