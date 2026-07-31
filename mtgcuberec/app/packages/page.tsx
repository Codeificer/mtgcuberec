'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Package, Search, ArrowDownToLine, ExternalLink, Layers } from 'lucide-react';

// ── Add to Cube dialog ─────────────────────────────────────────────────────────

function AddToCubeDialog({
  pkg,
  open,
  onClose,
}: {
  pkg: { id: string; name: string; _count: { items: number } };
  open: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [cubeId, setCubeId] = useState('');

  const { data: myCubes = [], isLoading: cubesLoading } = trpc.cubes.getMyCubes.useQuery(
    undefined,
    { enabled: open }
  );

  const addPkg = trpc.lists.addPackageToCube.useMutation({
    onSuccess: (res) => {
      toast({ title: `Added ${res.added} card${res.added !== 1 ? 's' : ''} to cube` });
      onClose();
      setCubeId('');
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          onClose();
          setCubeId('');
        }
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowDownToLine className="h-5 w-5" />
            Add to Cube
          </DialogTitle>
          <DialogDescription>
            "{pkg.name}" ({pkg._count.items} cards) will be added to the selected cube. Cards
            already in the cube will be skipped.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label>Select cube</Label>
            {cubesLoading ? (
              <Skeleton className="h-9 w-full" />
            ) : myCubes.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                You have no cubes yet.{' '}
                <Link href="/cubes/create" className="underline">
                  Create one
                </Link>
              </p>
            ) : (
              <Select value={cubeId} onValueChange={setCubeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Pick a cube…" />
                </SelectTrigger>
                <SelectContent>
                  {myCubes.map((cube: any) => (
                    <SelectItem key={cube.id} value={cube.id}>
                      {cube.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                onClose();
                setCubeId('');
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={!cubeId || addPkg.isLoading}
              onClick={() => addPkg.mutate({ packageId: pkg.id, cubeId })}
            >
              {addPkg.isLoading ? 'Adding…' : 'Add to Cube'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Package card ───────────────────────────────────────────────────────────────

function PackageCard({ pkg, onAddToCube }: { pkg: any; onAddToCube: (pkg: any) => void }) {
  const { data: session } = useSession();

  return (
    <Card className="flex flex-col transition-colors hover:border-primary/60">
      <CardHeader className="flex-1 pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base leading-snug">{pkg.name}</CardTitle>
          <Badge variant="secondary" className="shrink-0 text-xs">
            {pkg._count.items} cards
          </Badge>
        </div>
        {pkg.description && (
          <CardDescription className="mt-1 line-clamp-2">{pkg.description}</CardDescription>
        )}
        {/* Group + tag pills */}
        <div className="mt-2 flex flex-wrap gap-1">
          {pkg.group && (
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
              {pkg.group}
            </span>
          )}
          {(pkg.tags ?? []).map((t: string) => (
            <span
              key={t}
              className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground"
            >
              {t}
            </span>
          ))}
        </div>
      </CardHeader>
      <CardContent className="flex gap-2 pt-0">
        {session ? (
          <Button size="sm" className="flex-1" onClick={() => onAddToCube(pkg)}>
            <ArrowDownToLine className="mr-1.5 h-3.5 w-3.5" />
            Add to Cube
          </Button>
        ) : (
          <Link href="/auth/signin" className="flex-1">
            <Button size="sm" variant="outline" className="w-full">
              Sign in to add
            </Button>
          </Link>
        )}
        <Button asChild size="sm" variant="outline">
          <Link href={`/lists/${pkg.id}`}>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

// ── Skeleton grid ──────────────────────────────────────────────────────────────

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="h-36" />
      ))}
    </div>
  );
}

function EmptyState({ search }: { search: string }) {
  return (
    <Card>
      <CardContent className="py-20 text-center">
        <Package className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
        <h3 className="mb-2 text-lg font-semibold">
          {search ? 'No packages match your search.' : 'No packages in this group.'}
        </h3>
        {!search && (
          <p className="text-sm text-muted-foreground">
            Packages are seeded by admins. Check back soon!
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function PackagesPage() {
  const [search, setSearch] = useState('');
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [selectedPkg, setSelectedPkg] = useState<any | null>(null);

  // All group options (from server — already sorted in priority order)
  const { data: groupItems = [] } = trpc.lists.listPackageGroups.useQuery();

  // All packages — fetched once, filtered client-side
  const { data, isLoading } = trpc.lists.browsePackages.useQuery({ limit: 200 });
  const allPackages: any[] = data?.items ?? [];

  // Client-side filter: active group + search text
  const filtered = useMemo(() => {
    let list = allPackages;
    if (activeGroup) {
      list = list.filter((p: any) => p.group === activeGroup);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p: any) =>
          p.name.toLowerCase().includes(q) ||
          (p.description ?? '').toLowerCase().includes(q) ||
          (p.group ?? '').toLowerCase().includes(q) ||
          (p.tags ?? []).some((t: string) => t.toLowerCase().includes(q))
      );
    }
    return list;
  }, [allPackages, activeGroup, search]);

  // Grouped view (default): one section per group
  const showGrouped = !search.trim() && activeGroup === null;

  const groupedSections = useMemo(() => {
    if (!showGrouped) return [];
    return groupItems
      .map(({ group }) => ({
        group,
        packages: allPackages.filter((p: any) => p.group === group),
      }))
      .filter((s) => s.packages.length > 0);
  }, [showGrouped, groupItems, allPackages]);

  function handleGroupClick(group: string) {
    setActiveGroup((prev) => (prev === group ? null : group));
    setSearch('');
  }

  return (
    <div className="container max-w-6xl py-8">
      {/* Header */}
      <div className="mb-6">
        <div className="mb-2 flex items-center gap-3">
          <Package className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-bold">Packages</h1>
        </div>
        <p className="max-w-2xl text-muted-foreground">
          Curated groups of cards you can add to your cube in one click. Browse by group, or search
          by name.
        </p>
      </div>

      <div className="flex gap-6">
        {/* ── Sidebar (desktop) ───────────────────────────────────────── */}
        <aside className="hidden w-48 shrink-0 flex-col gap-0.5 md:flex">
          <p className="mb-2 flex items-center gap-1.5 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Layers className="h-3.5 w-3.5" />
            Groups
          </p>

          {/* All */}
          <button
            onClick={() => {
              setActiveGroup(null);
              setSearch('');
            }}
            className={cn(
              'flex items-center justify-between rounded-md px-2 py-1.5 text-left text-sm transition-colors',
              activeGroup === null && !search
                ? 'bg-primary font-medium text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>All packages</span>
            <span className="text-xs opacity-70">{allPackages.length}</span>
          </button>

          {/* One row per group */}
          {groupItems.map(({ group, count }) => (
            <button
              key={group}
              onClick={() => handleGroupClick(group)}
              className={cn(
                'flex items-center justify-between rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                activeGroup === group
                  ? 'bg-primary font-medium text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span>{group}</span>
              <span className="text-xs opacity-70">{count}</span>
            </button>
          ))}
        </aside>

        {/* ── Main content ──────────────────────────────────────────────── */}
        <div className="min-w-0 flex-1">
          {/* Search */}
          <div className="relative mb-5 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search packages…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (e.target.value) setActiveGroup(null);
              }}
              className="pl-9"
            />
          </div>

          {/* Mobile chip strip */}
          <div className="mb-4 flex flex-wrap gap-2 md:hidden">
            <button
              onClick={() => {
                setActiveGroup(null);
                setSearch('');
              }}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                activeGroup === null && !search
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-muted-foreground hover:border-foreground hover:text-foreground'
              )}
            >
              All
            </button>
            {groupItems.map(({ group }) => (
              <button
                key={group}
                onClick={() => handleGroupClick(group)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  activeGroup === group
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border text-muted-foreground hover:border-foreground hover:text-foreground'
                )}
              >
                {group}
              </button>
            ))}
          </div>

          {isLoading ? (
            <SkeletonGrid />
          ) : showGrouped ? (
            // ── Grouped default view ─────────────────────────────────────
            groupedSections.length === 0 ? (
              <EmptyState search="" />
            ) : (
              <div className="space-y-10">
                {groupedSections.map(({ group, packages }) => (
                  <section key={group} id={`group-${group.toLowerCase()}`}>
                    <div className="mb-3 flex items-center gap-2">
                      <h2 className="text-lg font-semibold">{group}</h2>
                      <Badge variant="outline" className="text-xs">
                        {packages.length}
                      </Badge>
                      <button
                        onClick={() => setActiveGroup(group)}
                        className="ml-auto text-xs text-muted-foreground transition-colors hover:text-foreground"
                      >
                        View all →
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {packages.map((pkg: any) => (
                        <PackageCard key={pkg.id} pkg={pkg} onAddToCube={setSelectedPkg} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )
          ) : // ── Filtered view (group active or searching) ─────────────────
          filtered.length === 0 ? (
            <EmptyState search={search} />
          ) : (
            <div>
              <p className="mb-4 text-sm text-muted-foreground">
                {activeGroup ? (
                  <>
                    <strong>{activeGroup}</strong> — {filtered.length} package
                    {filtered.length !== 1 ? 's' : ''}
                  </>
                ) : (
                  <>
                    {filtered.length} package{filtered.length !== 1 ? 's' : ''} matching "
                    <strong>{search}</strong>"
                  </>
                )}
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((pkg: any) => (
                  <PackageCard key={pkg.id} pkg={pkg} onAddToCube={setSelectedPkg} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add to Cube dialog */}
      {selectedPkg && (
        <AddToCubeDialog
          pkg={selectedPkg}
          open={!!selectedPkg}
          onClose={() => setSelectedPkg(null)}
        />
      )}
    </div>
  );
}
