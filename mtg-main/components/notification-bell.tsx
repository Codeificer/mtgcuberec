'use client';

/**
 * NotificationBell — core-rec wrapper
 * Wires next-auth session + tRPC notification queries/mutations to the
 * data-agnostic @repo/mtg-ui component.
 */

import { useSession } from 'next-auth/react';
import { NotificationBell as BaseNotificationBell } from '@repo/mtg-ui';
export type { NotificationBellProps, NotificationPreview, NotificationItem } from '@repo/mtg-ui';

import { trpc } from '@/lib/trpc/client';

export function NotificationBell() {
  const { data: session } = useSession();
  const utils = trpc.useUtils();

  const { data: preview } = trpc.notifications.getPreview.useQuery(undefined, {
    enabled: !!session,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const markAllRead = trpc.notifications.markAllRead.useMutation({
    onSuccess: () => utils.notifications.getPreview.invalidate(),
  });

  const markRead = trpc.notifications.markRead.useMutation({
    onSuccess: () => utils.notifications.getPreview.invalidate(),
  });

  return (
    <BaseNotificationBell
      preview={preview as any}
      onMarkAllRead={() => markAllRead.mutate()}
      onMarkRead={(id) => markRead.mutate({ id })}
      isAuthenticated={!!session}
    />
  );
}
