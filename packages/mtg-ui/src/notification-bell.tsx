'use client';

/**
 * NotificationBell — bell icon with unread count badge and notification popover.
 *
 * Data-agnostic: caller provides preview data and mutation callbacks.
 */

import { useState } from 'react';
import Link from 'next/link';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Bell, Check, Heart, MessageSquare, Swords, Info } from 'lucide-react';
import { cn } from './utils';
import { formatDistanceToNow } from 'date-fns';

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link?: string | null;
  read: boolean;
  createdAt: string | Date;
  actorImage?: string | null;
}

export interface NotificationPreview {
  unreadCount: number;
  items: NotificationItem[];
}

export interface NotificationBellProps {
  preview: NotificationPreview | null | undefined;
  /** Called when user clicks "Mark all read". */
  onMarkAllRead: () => void;
  /** Called when user clicks a notification item. */
  onMarkRead: (id: string) => void;
  /** Base URL for "View all notifications" link. Defaults to '/notifications'. */
  notificationsPath?: string;
  /** If false (e.g. not authenticated), renders nothing. */
  isAuthenticated?: boolean;
}

function notifIcon(type: string) {
  switch (type) {
    case 'cube_favorited': return <Heart className="h-3.5 w-3.5 text-rose-500" />;
    case 'blog_comment':   return <MessageSquare className="h-3.5 w-3.5 text-blue-500" />;
    case 'draft_complete': return <Swords className="h-3.5 w-3.5 text-amber-500" />;
    default:               return <Info className="h-3.5 w-3.5 text-muted-foreground" />;
  }
}

export function NotificationBell({ preview, onMarkAllRead, onMarkRead, notificationsPath = '/notifications', isAuthenticated = true }: NotificationBellProps) {
  const [open, setOpen] = useState(false);

  if (!isAuthenticated) return null;

  const unread = preview?.unreadCount ?? 0;
  const items  = preview?.items ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9" aria-label="Notifications">
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Notifications</h3>
          {unread > 0 && (
            <button onClick={onMarkAllRead} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              <Check className="h-3 w-3" />Mark all read
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <Bell className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No notifications yet</p>
          </div>
        ) : (
          <ul className="divide-y">
            {items.map((n) => (
              <li key={n.id} className={cn('flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/50', !n.read && 'bg-primary/5')}>
                <div className="relative mt-0.5 shrink-0">
                  {n.actorImage ? (
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={n.actorImage} /><AvatarFallback>?</AvatarFallback>
                    </Avatar>
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">{notifIcon(n.type)}</div>
                  )}
                  {n.actorImage && (
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-background shadow">
                      {notifIcon(n.type)}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {n.link ? (
                    <Link href={n.link} className="block" onClick={() => { if (!n.read) onMarkRead(n.id); setOpen(false); }}>
                      <p className="text-sm font-medium leading-snug">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</p>
                    </Link>
                  ) : (
                    <>
                      <p className="text-sm font-medium leading-snug">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</p>
                    </>
                  )}
                  <p className="mt-1 text-[11px] text-muted-foreground/70">
                    {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                  </p>
                </div>
                {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
              </li>
            ))}
          </ul>
        )}

        <div className="border-t px-4 py-2">
          <Link href={notificationsPath} className="block text-center text-xs text-muted-foreground hover:text-foreground" onClick={() => setOpen(false)}>
            View all notifications
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
