/**
 * POST /api/learn/articles/upload
 *
 * Accepts multipart/form-data with a `file` field (image only, max 10 MB).
 * Proxies the upload to Strapi's /api/upload endpoint using the server-side
 * API token, then returns the Strapi file ID and public URL.
 *
 * Returns: { id: number; url: string }
 */
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/server/auth';
import { uploadCoverImage } from '@/lib/strapi';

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
  const filename = `cover-${session.user.id}-${Date.now()}.${ext}`;

  try {
    const id = await uploadCoverImage(buffer, filename, file.type);
    return NextResponse.json({ id });
  } catch (err) {
    console.error('[articles/upload]', err);
    return NextResponse.json({ error: 'Upload failed. Is Strapi running?' }, { status: 502 });
  }
}
