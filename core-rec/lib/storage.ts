/**
 * Object storage client — Cloudflare R2 (S3-compatible)
 *
 * Card images: `card-images/<scryfallId>.jpg`
 * Avatar images: `avatars/<userId>.<ext>`
 *
 * Primary env vars: R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET,
 *                   R2_ENDPOINT, R2_PUBLIC_URL
 * Legacy fallbacks: S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET,
 *                   S3_ENDPOINT, S3_PUBLIC_URL
 */

import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';

const BUCKET =
  process.env.R2_BUCKET ?? process.env.S3_BUCKET ?? '';
const ENDPOINT =
  process.env.R2_ENDPOINT ?? process.env.S3_ENDPOINT;
const PUBLIC_URL_BASE = (
  process.env.R2_PUBLIC_URL ?? process.env.S3_PUBLIC_URL ?? ''
).replace(/\/$/, '');

function makeClient(): S3Client {
  return new S3Client({
    // R2 ignores the region value but the SDK requires one
    region: 'auto',
    ...(ENDPOINT ? { endpoint: ENDPOINT } : {}),
    // R2 (and most S3-compatible stores) require path-style URLs.
    // Without this the SDK uses virtual-hosted-style
    // (https://<bucket>.<endpoint>/…) which R2 does not route correctly.
    forcePathStyle: true,
    credentials: {
      accessKeyId:
        process.env.R2_ACCESS_KEY_ID ?? process.env.S3_ACCESS_KEY_ID ?? '',
      secretAccessKey:
        process.env.R2_SECRET_ACCESS_KEY ??
        process.env.S3_SECRET_ACCESS_KEY ??
        '',
    },
  });
}

// Lazily initialised so the module can be imported without crashing when env
// vars are absent (e.g. during jest runs or before bucket is configured).
let _client: S3Client | null = null;
function client(): S3Client {
  if (!_client) _client = makeClient();
  return _client;
}

function objectKey(scryfallId: string): string {
  return `card-images/${scryfallId}.jpg`;
}

function previewObjectKey(scryfallId: string): string {
  return `card-previews/${scryfallId}.jpg`;
}

/** Public HTTP URL for a stored full image */
export function cardImagePublicUrl(scryfallId: string): string {
  return `${PUBLIC_URL_BASE}/${objectKey(scryfallId)}`;
}

/** Public HTTP URL for a stored small preview image */
export function cardPreviewPublicUrl(scryfallId: string): string {
  return `${PUBLIC_URL_BASE}/${previewObjectKey(scryfallId)}`;
}

/**
 * Returns true if the object already exists in the bucket.
 * Uses HeadObject — no data transfer cost.
 */
async function exists(key: string): Promise<boolean> {
  try {
    await client().send(
      new HeadObjectCommand({ Bucket: BUCKET, Key: key }),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Fetch `originUrl`, upload the bytes to the bucket under `key`, return the
 * bucket public URL. Returns `originUrl` unchanged if bucket is not configured
 * or the upload fails.
 */
async function uploadFromOrigin(
  key: string,
  publicUrl: string,
  originUrl: string,
): Promise<string> {
  if (!BUCKET || !PUBLIC_URL_BASE) return originUrl;

  try {
    const res = await fetch(originUrl, {
      headers: { 'User-Agent': 'MTGCubeRec/1.0' },
    });
    if (!res.ok) return originUrl;

    const buffer = Buffer.from(await res.arrayBuffer());
    const contentType = res.headers.get('content-type') ?? 'image/jpeg';

    await client().send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        // R2 does not support ACLs — bucket-level public access is configured
        // in the Cloudflare dashboard instead.
      }),
    );

    return publicUrl;
  } catch (err) {
    console.error(`[storage] Failed to upload ${key}:`, err);
    return originUrl;
  }
}

// ---------------------------------------------------------------------------
// Generic upload helper — used by the avatar upload API route
// ---------------------------------------------------------------------------

/**
 * Upload arbitrary bytes to the bucket under `key`.
 * Returns the public URL on success, throws on failure.
 */
export async function uploadFile(
  key: string,
  body: Buffer,
  contentType: string,
): Promise<string> {
  if (!BUCKET || !PUBLIC_URL_BASE) {
    throw new Error(
      'Object storage is not configured. Set R2_BUCKET and R2_PUBLIC_URL env vars.',
    );
  }

  await client().send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
      // R2 does not support ACLs — bucket-level public access is set in the
      // Cloudflare dashboard.
    }),
  );

  return `${PUBLIC_URL_BASE}/${key}`;
}

/** Public URL for a user avatar stored in the bucket */
export function avatarPublicUrl(userId: string, ext: string): string {
  return `${PUBLIC_URL_BASE}/avatars/${userId}.${ext}`;
}

/**
 * Resolve the full card image URL.
 *
 * - If the image is already in the bucket → return the bucket URL immediately.
 * - If not → upload it, then return the bucket URL.
 * - If the bucket is not configured → return the origin URL unchanged.
 */
export async function resolveCardImageUrl(
  scryfallId: string,
  originUrl: string,
): Promise<string> {
  if (!BUCKET || !PUBLIC_URL_BASE) return originUrl;

  const key = objectKey(scryfallId);
  if (await exists(key)) {
    return cardImagePublicUrl(scryfallId);
  }

  return uploadFromOrigin(key, cardImagePublicUrl(scryfallId), originUrl);
}

/**
 * Resolve the small preview image URL.
 *
 * Same cache-on-first-use logic as resolveCardImageUrl, using the
 * `card-previews/` prefix so previews and full images are stored separately.
 * Falls back to the origin URL if R2 is unconfigured or the upload fails.
 */
export async function resolveCardPreviewUrl(
  scryfallId: string,
  originUrl: string,
): Promise<string> {
  if (!BUCKET || !PUBLIC_URL_BASE) return originUrl;

  const key = previewObjectKey(scryfallId);
  if (await exists(key)) {
    return cardPreviewPublicUrl(scryfallId);
  }

  return uploadFromOrigin(key, cardPreviewPublicUrl(scryfallId), originUrl);
}
