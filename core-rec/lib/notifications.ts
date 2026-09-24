/**
 * lib/notifications.ts
 *
 * Fire-and-forget helper for creating in-app notifications.
 * Call from any server-side tRPC mutation — never throws, always void.
 */

import { db } from '@/lib/db';

export type NotificationType =
  | 'cube_favorited'
  | 'blog_comment'
  | 'draft_complete'
  | 'system'
  | 'league_invite'
  | 'league_match_report'
  | 'league_champion'
  | 'new_follower'
  | 'draft_invite'
  | 'set_impact_ready';

interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  actorImage?: string;
}

/**
 * Create a notification row for `userId`.
 * Silently swallows errors so it never crashes the calling mutation.
 * Old notifications (> 90 days) are pruned at the same time.
 */
export async function createNotification(input: CreateNotificationInput): Promise<void> {
  try {
    await db.notification.create({ data: input });

    // Prune notifications older than 90 days (best-effort)
    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    void db.notification
      .deleteMany({ where: { userId: input.userId, createdAt: { lt: cutoff } } })
      .catch(() => {});
  } catch {
    // Never bubble up — notification creation is always secondary
  }
}
