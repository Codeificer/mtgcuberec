'use client';

import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Bell, Check, Trash2, MessageSquare, Heart, Users, FileText } from 'lucide-react';

export default function NotificationsPage() {
  // Mock notifications for now - will be replaced with real data
  const notifications = [
    {
      id: '1',
      type: 'comment',
      title: 'New comment on your cube',
      message: 'John Doe commented on "Vintage Cube 2024"',
      read: false,
      createdAt: new Date().toISOString(),
      user: { name: 'John Doe', image: null },
    },
    {
      id: '2',
      type: 'like',
      title: 'Someone liked your cube',
      message: 'Jane Smith added "Modern Cube" to favorites',
      read: false,
      createdAt: new Date(Date.now() - 3600000).toISOString(),
      user: { name: 'Jane Smith', image: null },
    },
    {
      id: '3',
      type: 'follow',
      title: 'New follower',
      message: 'Mike Johnson started following you',
      read: true,
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      user: { name: 'Mike Johnson', image: null },
    },
  ];

  const getIcon = (type: string) => {
    switch (type) {
      case 'comment':
        return <MessageSquare className="h-5 w-5" />;
      case 'like':
        return <Heart className="h-5 w-5" />;
      case 'follow':
        return <Users className="h-5 w-5" />;
      case 'draft':
        return <FileText className="h-5 w-5" />;
      default:
        return <Bell className="h-5 w-5" />;
    }
  };

  const getTimeAgo = (date: string) => {
    const seconds = Math.floor((new Date().getTime() - new Date(date).getTime()) / 1000);

    if (seconds < 60) return 'just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return new Date(date).toLocaleDateString();
  };

  return (
    <div className="container py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="mb-2 text-3xl font-bold">Notifications</h1>
          <p className="text-muted-foreground">Stay updated with your cube activity</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Check className="mr-2 h-4 w-4" />
            Mark all read
          </Button>
          <Button variant="outline" size="sm">
            <Trash2 className="mr-2 h-4 w-4" />
            Clear all
          </Button>
        </div>
      </div>

      {notifications.length > 0 ? (
        <div className="space-y-2">
          {notifications.map((notification) => (
            <Card
              key={notification.id}
              className={`transition-shadow hover:shadow-md ${
                !notification.read ? 'border-l-4 border-l-primary' : ''
              }`}
            >
              <CardContent className="py-4">
                <div className="flex items-start gap-4">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={notification.user.image || ''} />
                    <AvatarFallback>
                      {notification.user.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="mb-1 flex items-center gap-2">
                          <div className="text-muted-foreground">{getIcon(notification.type)}</div>
                          <h3 className="font-medium">{notification.title}</h3>
                          {!notification.read && (
                            <Badge variant="default" className="ml-auto">
                              New
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">{notification.message}</p>
                      </div>
                      <span className="whitespace-nowrap text-xs text-muted-foreground">
                        {getTimeAgo(notification.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-1">
                    {!notification.read && (
                      <Button variant="ghost" size="sm">
                        <Check className="h-4 w-4" />
                      </Button>
                    )}
                    <Button variant="ghost" size="sm">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Bell className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="mb-4 text-muted-foreground">No notifications yet</p>
            <p className="text-sm text-muted-foreground">
              You'll see notifications here when people interact with your cubes
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
