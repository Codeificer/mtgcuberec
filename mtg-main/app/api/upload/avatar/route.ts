/**
 * POST /api/upload/avatar
 *
 * Accepts a multipart/form-data body with a single `file` field.
 * Validates: authenticated, image MIME type, max 5 MB.
 * Uploads to S3 under `avatars/<userId>.<ext>` and updates the user's
 * `image` field in the database.
 *
 * Returns: { url: string }
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/server/auth';
import { uploadFile } from '@/lib/storage';
import { db } from '@/lib/db';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  // Auth check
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

  // MIME type check
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: 'File must be a JPEG, PNG, WebP, or GIF image' },
      { status: 400 }
    );
  }

  // Size check
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'Image must be 5 MB or smaller' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const key = `avatars/${session.user.id}.${ext}`;

  let url: string;
  try {
    url = await uploadFile(key, buffer, file.type);
  } catch (err) {
    console.error('[avatar upload]', err);
    return NextResponse.json(
      { error: 'Upload failed. Check your R2 configuration.' },
      { status: 500 }
    );
  }

  // Persist to DB
  await db.user.update({
    where: { id: session.user.id },
    data: { image: url },
  });

  return NextResponse.json({ url });
}
