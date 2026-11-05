import { publishNotificationEvent } from '@/lib/notification-service';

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
  | 'set_impact_ready'
  | 'price_drop';

interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  actorImage?: string;
}

const TRIGGER_BY_LEGACY_TYPE: Record<NotificationType, string> = {
  cube_favorited: 'cube.favorited',
  blog_comment: 'content.blog-comment',
  draft_complete: 'draft.completed',
  system: 'system.announcement',
  league_invite: 'league.invite',
  league_match_report: 'league.match-report',
  league_champion: 'league.champion',
  new_follower: 'community.new-follower',
  draft_invite: 'draft.invite',
  set_impact_ready: 'set-impact.ready',
  price_drop: 'shopping.price-drop',
};

/**
 * Publish a registered notification event for `userId`.
 * Silently swallows errors so delivery never crashes the calling mutation.
 */
export async function createNotification(input: CreateNotificationInput): Promise<void> {
  try {
    await publishNotificationEvent({
      site: 'MTGCUBEREC',
      triggerKey: TRIGGER_BY_LEGACY_TYPE[input.type],
      recipientUserId: input.userId,
      title: input.title,
      body: input.body,
      link: input.link,
      actorImage: input.actorImage,
      inAppType: input.type,
    });
  } catch {
    // Compatibility helper remains best-effort so secondary delivery never
    // breaks the user action that emitted the event.
  }
}
