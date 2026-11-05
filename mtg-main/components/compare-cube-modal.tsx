'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Search, Layers } from 'lucide-react';

function useDebounce(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

interface CubeRowProps {
  cube: {
    id: string;
    name: string;
    slug?: string | null;
    format?: string | null;
    _count?: { cards?: number } | null;
    owner?: { name?: string | null } | null;
  };
  onSelect: (id: string) => void;
}

function CubeRow({ cube, onSelect }: CubeRowProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(cube.id)}
      className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent"
    >
      <Layers className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="flex-1 truncate font-medium">{cube.name}</span>
      {cube.owner?.name && (
        <span className="shrink-0 text-xs text-muted-foreground">{cube.owner.name}</span>
      )}
      {cube.format && (
        <Badge variant="outline" className="shrink-0 text-[10px]">
          {cube.format}
        </Badge>
      )}
      {cube._count?.cards != null && (
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
          {cube._count.cards} cards
        </span>
      )}
    </button>
  );
}

// ── Search pane ────────────────────────────────────────────────────────────────

function SearchPane({
  excludeIds,
  onSelect,
}: {
  excludeIds: Set<string>;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const dq = useDebounce(query, 300);
  const enabled = dq.length >= 2;

  const { data, isLoading } = trpc.cubes.search.useQuery(
    { query: dq, page: 1, pageSize: 10, sortBy: 'updatedAt', sortOrder: 'desc' },
    { enabled }
  );

  useEffect(() => {
    // Auto-focus when pane mounts
    inputRef.current?.focus();
  }, []);

  const results = (data?.items ?? []).filter((c: any) => !excludeIds.has(c.id));

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={inputRef}
          placeholder="Search by cube name…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="max-h-72 overflow-y-auto rounded-md border">
        {!enabled && (
          <p className="px-3 py-4 text-center text-sm text-muted-foreground">
            Type at least 2 characters to search
          </p>
        )}
        {enabled && isLoading && (
          <div className="space-y-1 p-2">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-9 w-full rounded-md" />
            ))}
          </div>
        )}
        {enabled && !isLoading && results.length === 0 && (
          <p className="px-3 py-4 text-center text-sm text-muted-foreground">No cubes found</p>
        )}
        {results.map((cube: any) => (
          <CubeRow key={cube.id} cube={cube} onSelect={onSelect} />
        ))}
      </div>
    </div>
  );
}

// ── My Cubes pane ──────────────────────────────────────────────────────────────

function MyCubesPane({
  excludeIds,
  onSelect,
}: {
  excludeIds: Set<string>;
  onSelect: (id: string) => void;
}) {
  const { data, isLoading } = trpc.cubes.getMyCubes.useQuery();
  const cubes = (data ?? []).filter((c: any) => !excludeIds.has(c.id));

  if (isLoading) {
    return (
      <div className="max-h-72 overflow-y-auto space-y-1 p-2">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-9 w-full rounded-md" />
        ))}
      </div>
    );
  }

  if (cubes.length === 0) {
    return (
      <p className="px-3 py-4 text-center text-sm text-muted-foreground">
        You have no other cubes
      </p>
    );
  }

  return (
    <div className="max-h-72 overflow-y-auto rounded-md border">
      {cubes.map((cube: any) => (
        <CubeRow key={cube.id} cube={cube} onSelect={onSelect} />
      ))}
    </div>
  );
}

// ── Followed Cubes pane ────────────────────────────────────────────────────────

function FollowedPane({
  excludeIds,
  onSelect,
}: {
  excludeIds: Set<string>;
  onSelect: (id: string) => void;
}) {
  const { data, isLoading } = trpc.cubes.getFavorites.useQuery();
  const cubes = (data ?? []).filter((c: any) => !excludeIds.has(c.id));

  if (isLoading) {
    return (
      <div className="max-h-72 overflow-y-auto space-y-1 p-2">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-9 w-full rounded-md" />
        ))}
      </div>
    );
  }

  if (cubes.length === 0) {
    return (
      <p className="px-3 py-4 text-center text-sm text-muted-foreground">
        You haven&apos;t favorited any other cubes
      </p>
    );
  }

  return (
    <div className="max-h-72 overflow-y-auto rounded-md border">
      {cubes.map((cube: any) => (
        <CubeRow key={cube.id} cube={cube} onSelect={onSelect} />
      ))}
    </div>
  );
}

// ── Main export ────────────────────────────────────────────────────────────────

export function CompareCubeModal({
  open,
  onClose,
  currentCubeId,
  excludeIds: excludeIdsProp,
  onSelect: onSelectProp,
}: {
  open: boolean;
  onClose: () => void;
  /** The cube this modal was opened from — excluded from results by default. */
  currentCubeId: string;
  /** Additional cube IDs to exclude from results (e.g. cubes already in the compare list). */
  excludeIds?: string[];
  /** Override the default navigate-to-compare behaviour. Called with the selected cube's ID. */
  onSelect?: (id: string) => void;
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const isLoggedIn = !!session?.user;

  const excludeSet = useMemo(() => {
    const s = new Set(excludeIdsProp ?? []);
    if (currentCubeId) s.add(currentCubeId);
    return s;
  }, [excludeIdsProp, currentCubeId]);

  function handleSelect(otherId: string) {
    onClose();
    if (onSelectProp) {
      onSelectProp(otherId);
    } else {
      router.push(`/compare?ids=${currentCubeId},${otherId}`);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a cube to compare</DialogTitle>
          <DialogDescription>
            Search for a cube or pick from your own cubes and favorites.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="search" className="mt-1">
          <TabsList className="w-full">
            <TabsTrigger value="search" className="flex-1">
              Search
            </TabsTrigger>
            {isLoggedIn && (
              <TabsTrigger value="my-cubes" className="flex-1">
                My Cubes
              </TabsTrigger>
            )}
            {isLoggedIn && (
              <TabsTrigger value="favorites" className="flex-1">
                Favorites
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="search" className="mt-3">
            <SearchPane excludeIds={excludeSet} onSelect={handleSelect} />
          </TabsContent>

          {isLoggedIn && (
            <TabsContent value="my-cubes" className="mt-3">
              <MyCubesPane excludeIds={excludeSet} onSelect={handleSelect} />
            </TabsContent>
          )}

          {isLoggedIn && (
            <TabsContent value="favorites" className="mt-3">
              <FollowedPane excludeIds={excludeSet} onSelect={handleSelect} />
            </TabsContent>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
