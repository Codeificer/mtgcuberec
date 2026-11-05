'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Bell, Check, Trash2, MessageSquare, Heart, Swords, Info, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

function notifIcon(type: string) {
  switch (type) {
    case 'cube_favorited':
      return <Heart className="h-5 w-5 text-rose-500" />;
    case 'blog_comment':
      return <MessageSquare className="h-5 w-5 text-blue-500" />;
    case 'draft_complete':
      return <Swords className="h-5 w-5 text-amber-500" />;
    default:
      return <Info className="h-5 w-5 text-muted-foreground" />;
  }
}

function NotifSkeleton() {
  return (
    <Card>
      <CardContent className="py-4">
        <div className="flex items-start gap-4">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function NotificationsPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const utils = trpc.useContext();

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/auth/signin');
  }, [router, status]);

  const { data, isLoading } = trpc.notifications.getAll.useQuery(
    { page, unreadOnly },
    { enabled: !!session }
  );

  const markRead = trpc.notifications.markRead.useMutation({
    onSuccess: () => {
      utils.notifications.getAll.invalidate();
      utils.notifications.getPreview.invalidate();
    },
  });

  const markAllRead = trpc.notifications.markAllRead.useMutation({
    onSuccess: () => {
      utils.notifications.getAll.invalidate();
      utils.notifications.getPreview.invalidate();
    },
  });

  const deleteOne = trpc.notifications.deleteOne.useMutation({
    onSuccess: () => {
      utils.notifications.getAll.invalidate();
      utils.notifications.getPreview.invalidate();
    },
  });

  const deleteAll = trpc.notifications.deleteAll.useMutation({
    onSuccess: () => {
      utils.notifications.getAll.invalidate();
      utils.notifications.getPreview.invalidate();
    },
  });

  if (status === 'unauthenticated') return null;

  const notifications = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);
  const unreadCount = notifications.filter((n: any) => !n.read).length;

  return (
    <div className="container max-w-2xl py-8">
      {/* Header */}
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="mb-1 text-3xl font-bold">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            Stay updated with activity on your cubes and content
          </p>
        </div>
        <div className="flex gap-2">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isLoading}
            >
              <Check className="mr-1.5 h-3.5 w-3.5" />
              Mark all read
            </Button>
          )}
          {total > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm('Clear all notifications?')) deleteAll.mutate();
              }}
              disabled={deleteAll.isLoading}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Clear all
            </Button>
          )}
        </div>
      </div>

      {/* Filter row */}
      <div className="mb-4 flex items-center gap-3">
        <Switch
          id="unread-only"
          checked={unreadOnly}
          onCheckedChange={(v) => {
            setUnreadOnly(v);
            setPage(1);
          }}
        />
        <Label htmlFor="unread-only" className="cursor-pointer text-sm">
          Unread only
        </Label>
        {total > 0 && (
          <span className="ml-auto text-xs text-muted-foreground">
            {total} notification{total !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* List */}
      {status === 'loading' || isLoading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <NotifSkeleton key={i} />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Bell className="mx-auto mb-4 h-12 w-12 text-muted-foreground/40" />
            <p className="font-medium">
              {unreadOnly ? 'No unread notifications' : 'No notifications yet'}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {unreadOnly
                ? 'Switch off "Unread only" to see your full history'
                : "You'll be notified when someone favorites your cube or comments on your posts"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {notifications.map((n: any) => (
            <Card
              key={n.id}
              className={cn(
                'transition-shadow hover:shadow-sm',
                !n.read && 'border-l-4 border-l-primary'
              )}
            >
              <CardContent className="py-3">
                <div className="flex items-start gap-3">
                  {/* Avatar / icon */}
                  <div className="relative mt-0.5 shrink-0">
                    {n.actorImage ? (
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={n.actorImage} />
                        <AvatarFallback>?</AvatarFallback>
                      </Avatar>
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                        {notifIcon(n.type)}
                      </div>
                    )}
                    {n.actorImage && (
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-background shadow">
                        {notifIcon(n.type)}
                      </span>
                    )}
                  </div>

                  {/* Body */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {n.link ? (
                        <Link
                          href={n.link}
                          className="font-medium hover:underline"
                          onClick={() => {
                            if (!n.read) markRead.mutate({ id: n.id });
                          }}
                        >
                          {n.title}
                        </Link>
                      ) : (
                        <span className="font-medium">{n.title}</span>
                      )}
                      {!n.read && (
                        <Badge variant="default" className="shrink-0 text-[10px]">
                          New
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">{n.body}</p>
                    <p className="mt-1 text-xs text-muted-foreground/60">
                      {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 gap-1">
                    {!n.read && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title="Mark as read"
                        onClick={() => markRead.mutate({ id: n.id })}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      title="Delete"
                      onClick={() => deleteOne.mutate({ id: n.id })}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
