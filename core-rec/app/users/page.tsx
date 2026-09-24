'use client';

import { useState } from 'react';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { UserAvatar } from '@/components/user-avatar';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, Users, Layers, Swords } from 'lucide-react';


function UserCardSkeleton() {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 py-4">
        <Skeleton className="h-12 w-12 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
      </CardContent>
    </Card>
  );
}

function UserCard({ user }: { user: any }) {
  return (
    <Link href={`/profile/${user.slug ?? user.id}`}>
      <Card className="transition-colors hover:border-primary/50">
        <CardContent className="flex items-center gap-4 py-4">
          <UserAvatar
            user={{ id: user.id, name: user.name, image: user.image, slug: user.slug }}
            size="lg"
            linkToProfile={false}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{user.name}</p>
            {user.slug && (
              <p className="truncate text-xs text-muted-foreground">@{user.slug}</p>
            )}
            {user.bio && (
              <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{user.bio}</p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Layers className="h-3 w-3" />
              {user._count?.cubes ?? 0} cubes
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Swords className="h-3 w-3" />
              {user._count?.draftSessions ?? 0} drafts
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export default function UsersPage() {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'createdAt' | 'cubes'>('name');
  const [page, setPage] = useState(1);

  const isSearching = query.trim().length >= 2;

  const { data: browseData, isLoading: browseLoading } = trpc.users.browse.useQuery(
    { page, pageSize: 24, sortBy },
    { enabled: !isSearching }
  );

  const { data: searchData, isLoading: searchLoading } = trpc.users.search.useQuery(
    { query: query.trim(), page, pageSize: 24 },
    { enabled: isSearching }
  );

  const data = isSearching ? searchData : browseData;
  const isLoading = isSearching ? searchLoading : browseLoading;
  const users = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 24);

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold">Community Members</h1>
        <p className="text-muted-foreground">Browse cube designers and players in the community</p>
      </div>

      {/* Controls */}
      <div className="mb-6 flex gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search by name or username…"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            className="pl-10"
          />
        </div>
        {!isSearching && (
          <Select value={sortBy} onValueChange={(v: any) => { setSortBy(v); setPage(1); }}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name A–Z</SelectItem>
              <SelectItem value="createdAt">Newest members</SelectItem>
              <SelectItem value="cubes">Most cubes</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 12 }).map((_, i) => <UserCardSkeleton key={i} />)}
        </div>
      ) : users.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">
              {isSearching ? `No users found for "${query}"` : 'No members yet'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {total.toLocaleString()} member{total !== 1 ? 's' : ''}
            {isSearching ? ` matching "${query}"` : ''}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {users.map((user: any) => (
              <UserCard key={user.id} user={user} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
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
        </>
      )}
    </div>
  );
}
