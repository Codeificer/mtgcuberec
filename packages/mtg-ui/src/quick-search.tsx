'use client';

/**
 * QuickSearch — keyboard-accessible search dropdown.
 *
 * Data-agnostic: caller provides `onSearch` and `onNavigate` so any data
 * source (tRPC, fetch, etc.) can power the results.
 */

import { useState, useRef, useEffect } from 'react';
import { Input } from './ui/input';
import { Search, Layers, User, X } from 'lucide-react';
import Link from 'next/link';

function useDebounce(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export interface QuickSearchCubeResult {
  id: string;
  name: string;
  slug?: string | null;
  owner?: { name?: string | null } | null;
  href: string;
}

export interface QuickSearchUserResult {
  id: string;
  name?: string | null;
  slug?: string | null;
  href: string;
}

export interface QuickSearchResults {
  cubes: QuickSearchCubeResult[];
  users: QuickSearchUserResult[];
}

export interface QuickSearchProps {
  /**
   * Called with the debounced query (≥2 chars). Return the results to display.
   * Returning undefined/null hides the dropdown.
   */
  onSearch: (query: string) => Promise<QuickSearchResults | null | undefined>;
  /**
   * Full-results page path. Defaults to '/search'.
   * The component appends `?q=<query>` when navigating.
   */
  searchPagePath?: string;
  /** Called when the user submits the form to navigate to full search results. */
  onNavigate?: (path: string) => void;
}

export function QuickSearch({ onSearch, searchPagePath = '/search', onNavigate }: QuickSearchProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<QuickSearchResults | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dq = useDebounce(query, 300);
  const enabled = dq.length >= 2;

  useEffect(() => {
    if (!enabled) { setResults(null); return; }
    setIsLoading(true);
    onSearch(dq).then((r) => { setResults(r ?? null); setIsLoading(false); }).catch(() => setIsLoading(false));
  }, [dq, enabled, onSearch]);

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); inputRef.current?.focus(); setOpen(true); }
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    const path = `${searchPagePath}?q=${encodeURIComponent(query.trim())}`;
    onNavigate ? onNavigate(path) : (window.location.href = path);
    setOpen(false);
    setQuery('');
  }

  const hasResults = (results?.cubes?.length ?? 0) > 0 || (results?.users?.length ?? 0) > 0;

  return (
    <div ref={wrapperRef} className="relative w-full max-w-xs">
      <form onSubmit={handleSubmit}>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input ref={inputRef} type="search" placeholder="Search… ⌘K" value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            className="h-8 pl-8 pr-7 text-sm" />
          {query && (
            <button type="button" onClick={() => { setQuery(''); inputRef.current?.focus(); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </form>

      {open && enabled && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg border bg-popover shadow-lg">
          {isLoading && <div className="px-4 py-3 text-sm text-muted-foreground">Searching…</div>}
          {!isLoading && !hasResults && <div className="px-4 py-3 text-sm text-muted-foreground">No results for "{dq}"</div>}

          {(results?.cubes?.length ?? 0) > 0 && (
            <div>
              <div className="flex items-center gap-1.5 border-b px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Layers className="h-3 w-3" /> Cubes
              </div>
              {results!.cubes.map((cube) => (
                <Link key={cube.id} href={cube.href}
                  className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-accent"
                  onClick={() => { setOpen(false); setQuery(''); }}>
                  <Layers className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="line-clamp-1 flex-1 font-medium">{cube.name}</span>
                  {cube.owner?.name && <span className="shrink-0 text-xs text-muted-foreground">{cube.owner.name}</span>}
                </Link>
              ))}
            </div>
          )}

          {(results?.users?.length ?? 0) > 0 && (
            <div>
              <div className="flex items-center gap-1.5 border-b px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <User className="h-3 w-3" /> Users
              </div>
              {results!.users.map((user) => (
                <Link key={user.id} href={user.href}
                  className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-accent"
                  onClick={() => { setOpen(false); setQuery(''); }}>
                  <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="font-medium">{user.name}</span>
                  {user.slug && <span className="text-xs text-muted-foreground">@{user.slug}</span>}
                </Link>
              ))}
            </div>
          )}

          <Link href={`${searchPagePath}?q=${encodeURIComponent(dq)}`}
            className="flex items-center gap-2 border-t px-3 py-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            onClick={() => { setOpen(false); setQuery(''); }}>
            <Search className="h-3 w-3" />
            See all results for "{dq}"
          </Link>
        </div>
      )}
    </div>
  );
}
