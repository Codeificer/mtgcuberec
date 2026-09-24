'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { trpc } from '@/lib/trpc/client';
import { Input } from '@/components/ui/input';
import { Search, Layers, User, X } from 'lucide-react';
import { cubeUrl } from '@/lib/utils';
import Link from 'next/link';

function useDebounce(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function QuickSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dq = useDebounce(query, 300);

  const enabled = dq.length >= 2;

  const { data: cubes, isLoading: cubesLoading } = trpc.cubes.search.useQuery(
    { query: dq, page: 1, pageSize: 5, sortBy: 'updatedAt', sortOrder: 'desc' },
    { enabled }
  );

  const { data: users, isLoading: usersLoading } = trpc.users.search.useQuery(
    { query: dq, page: 1, pageSize: 5 },
    { enabled }
  );

  const hasResults =
    (cubes?.items?.length ?? 0) > 0 || (users?.items?.length ?? 0) > 0;
  const isLoading = cubesLoading || usersLoading;

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim()) {
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
      setOpen(false);
      setQuery('');
    }
  }

  return (
    <div ref={wrapperRef} className="relative w-full max-w-xs">
      <form onSubmit={handleSubmit}>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            type="search"
            placeholder="Search… ⌘K"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            className="h-8 pl-8 pr-7 text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => { setQuery(''); inputRef.current?.focus(); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </form>

      {open && enabled && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg border bg-popover shadow-lg">
          {isLoading && (
            <div className="px-4 py-3 text-sm text-muted-foreground">Searching…</div>
          )}

          {!isLoading && !hasResults && (
            <div className="px-4 py-3 text-sm text-muted-foreground">No results for "{dq}"</div>
          )}

          {(cubes?.items?.length ?? 0) > 0 && (
            <div>
              <div className="flex items-center gap-1.5 border-b px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Layers className="h-3 w-3" /> Cubes
              </div>
              {cubes!.items.map((cube: any) => (
                <Link
                  key={cube.id}
                  href={`/cubes/${cubeUrl(cube)}`}
                  className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-accent"
                  onClick={() => { setOpen(false); setQuery(''); }}
                >
                  <Layers className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="line-clamp-1 flex-1 font-medium">{cube.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{cube.owner?.name}</span>
                </Link>
              ))}
            </div>
          )}

          {(users?.items?.length ?? 0) > 0 && (
            <div>
              <div className="flex items-center gap-1.5 border-b px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <User className="h-3 w-3" /> Users
              </div>
              {users!.items.map((user: any) => (
                <Link
                  key={user.id}
                  href={`/profile/${user.slug ?? user.id}`}
                  className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-accent"
                  onClick={() => { setOpen(false); setQuery(''); }}
                >
                  <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="font-medium">{user.name}</span>
                  {user.slug && <span className="text-xs text-muted-foreground">@{user.slug}</span>}
                </Link>
              ))}
            </div>
          )}

          <Link
            href={`/search?q=${encodeURIComponent(dq)}`}
            className="flex items-center gap-2 border-t px-3 py-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            onClick={() => { setOpen(false); setQuery(''); }}
          >
            <Search className="h-3 w-3" />
            See all results for "{dq}"
          </Link>
        </div>
      )}
    </div>
  );
}
