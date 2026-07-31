import { db } from '@/lib/db';

/**
 * Convert any string to a URL-safe slug.
 * e.g. "My Vintage Cube!" → "my-vintage-cube"
 */
export function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')   // strip non-alphanumeric (keep spaces and hyphens)
    .replace(/\s+/g, '-')            // spaces → hyphens
    .replace(/-+/g, '-')             // collapse consecutive hyphens
    .replace(/^-+|-+$/g, '');        // trim leading/trailing hyphens
}

/**
 * Generate a unique slug for a cube name.
 * If "my-vintage-cube" is taken, tries "my-vintage-cube-2", "my-vintage-cube-3", etc.
 * Pass `excludeId` when updating an existing cube so it doesn't collide with itself.
 */
export async function uniqueSlug(name: string, excludeId?: string): Promise<string> {
  const base = toSlug(name) || 'cube';
  let candidate = base;
  let n = 2;

  while (true) {
    const existing = await db.cube.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });

    // No collision, or the collision is the cube being updated — we're done
    if (!existing || existing.id === excludeId) {
      return candidate;
    }

    candidate = `${base}-${n}`;
    n++;
  }
}

/**
 * Generate a unique slug for a user.
 * Accepts a raw Prisma client instance so it can be called from auth.ts without
 * creating a circular dependency via the db singleton.
 *
 * `base` should be the email local-part, phone digits, or display name.
 * Pass `excludeId` when updating an existing user so it doesn't collide with itself.
 */
export async function uniqueUserSlug(
  base: string,
  prisma: { user: { findUnique: (args: any) => Promise<{ id: string } | null> } },
  excludeId?: string,
): Promise<string> {
  const slug = toSlug(base) || 'user';
  let candidate = slug;
  let n = 2;

  while (true) {
    const existing = await prisma.user.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });

    if (!existing || existing.id === excludeId) return candidate;
    candidate = `${slug}-${n++}`;
  }
}
