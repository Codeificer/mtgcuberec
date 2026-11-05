'use client';

import { useState, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import {
  ArrowLeft,
  Plus,
  Sparkles,
  ShoppingCart,
  ExternalLink,
  Trash2,
  AlertCircle,
  Check,
  Wand2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export default function TokensPage() {
  const params = useParams();
  const cubeId = params.id as string;
  const { data: session } = useSession();
  const { toast } = useToast();

  const [selectedDerived, setSelectedDerived] = useState<Set<string>>(new Set());
  const [isSyncing, setIsSyncing] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [showUnresolved, setShowUnresolved] = useState(false);

  const utils = trpc.useUtils();

  const { data: cube, isLoading: cubeLoading } = trpc.cubes.getById.useQuery({ id: cubeId });
  const { data: tokens, isLoading: tokensLoading } = trpc.cubes.getTokens.useQuery({ cubeId });
  const { data: derived, isLoading: derivedLoading } = trpc.cubes.deriveTokens.useQuery(
    { cubeId },
    { enabled: Boolean(session?.user?.id) }
  );
  const { data: buyData, isLoading: buyLoading } = trpc.shopping.buyTokens.useQuery({ cubeId });

  const removeToken = trpc.cubes.removeToken.useMutation({
    onSuccess: () => {
      utils.cubes.getTokens.invalidate({ cubeId });
      utils.cubes.deriveTokens.invalidate({ cubeId });
      utils.shopping.buyTokens.invalidate({ cubeId });
      toast({ title: 'Token removed' });
    },
    onError: (err) => {
      toast({ title: 'Failed to remove token', description: err.message, variant: 'destructive' });
    },
  });

  const syncDerived = trpc.cubes.syncDerivedTokens.useMutation({
    onSuccess: (data) => {
      toast({ title: `${data.added} token${data.added !== 1 ? 's' : ''} added!` });
      setSelectedDerived(new Set());
      utils.cubes.getTokens.invalidate({ cubeId });
      utils.cubes.deriveTokens.invalidate({ cubeId });
      utils.shopping.buyTokens.invalidate({ cubeId });
    },
    onError: (err) => {
      toast({ title: 'Failed to add tokens', description: err.message, variant: 'destructive' });
    },
  });

  const isOwner = session?.user?.id && (cube as any)?.ownerId === session.user.id;

  // Separate resolved (have scryfallId) from unresolved stubs
  const resolvedNew = useMemo(
    () => (derived?.derived ?? []).filter((d) => !d.alreadyAdded && d.scryfallId),
    [derived]
  );
  const unresolvedNew = useMemo(
    () => (derived?.derived ?? []).filter((d) => !d.alreadyAdded && !d.scryfallId),
    [derived]
  );

  const toggleDerived = (scryfallId: string) => {
    setSelectedDerived((prev) => {
      const next = new Set(prev);
      if (next.has(scryfallId)) next.delete(scryfallId);
      else next.add(scryfallId);
      return next;
    });
  };

  const selectAllNew = () => {
    setSelectedDerived(new Set(resolvedNew.map((d) => d.scryfallId)));
  };

  const handleSyncSelected = () => {
    if (selectedDerived.size === 0) return;
    setIsSyncing(true);
    syncDerived.mutate(
      { cubeId, scryfallIds: [...selectedDerived] },
      { onSettled: () => setIsSyncing(false) }
    );
  };

  if (cubeLoading) {
    return (
      <div className="container max-w-6xl py-8 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-6 w-96" />
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 mt-8">
          {[...Array(12)].map((_, i) => <Skeleton key={i} className="aspect-[5/7]" />)}
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="container max-w-6xl py-8 space-y-6">
        {/* ── Header ── */}
        <div>
          <Button variant="ghost" asChild className="mb-4 -ml-2">
            <Link href={`/cubes/${cubeId}`}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to {(cube as any)?.name ?? 'Cube'}
            </Link>
          </Button>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2">
                Tokens
              </h1>
              <p className="text-muted-foreground text-sm mt-1">
                Automatically derived from oracle text, or added manually.
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {isOwner && (
                <Button variant="outline" asChild>
                  <Link href={`/cubes/${cubeId}/tokens/add`}>
                    <Plus className="h-4 w-4 mr-1.5" />
                    Add Manually
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </div>

        <Separator />

        {/* ── Auto-Derive Panel (owner only) ── */}
        {isOwner && (
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Wand2 className="h-5 w-5 text-primary" />
                  <div>
                    <CardTitle className="text-base">Auto-Derive from Oracle Text</CardTitle>
                    <CardDescription className="text-sm">
                      {derivedLoading
                        ? 'Scanning oracle text…'
                        : derived
                        ? `Found ${derived.totalNew} new token${derived.totalNew !== 1 ? 's' : ''} not yet in your list`
                        : 'Sign in to auto-scan your cube'}
                    </CardDescription>
                  </div>
                </div>
                {resolvedNew.length > 0 && (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={selectAllNew}>
                      Select All ({resolvedNew.length})
                    </Button>
                    <Button
                      size="sm"
                      disabled={selectedDerived.size === 0 || isSyncing}
                      onClick={handleSyncSelected}
                      className="gap-1.5"
                    >
                      <Sparkles className="h-4 w-4" />
                      {isSyncing ? 'Adding…' : `Add ${selectedDerived.size > 0 ? selectedDerived.size : ''} Selected`}
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>

            {derivedLoading ? (
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                  {[...Array(6)].map((_, i) => <Skeleton key={i} className="aspect-[5/7]" />)}
                </div>
              </CardContent>
            ) : resolvedNew.length === 0 && unresolvedNew.length === 0 ? (
              <CardContent className="text-sm text-muted-foreground pb-4">
                {derived?.totalNew === 0
                  ? '✓ All detected tokens are already in your list.'
                  : 'No token-creating cards detected in oracle text.'}
              </CardContent>
            ) : (
              <CardContent className="space-y-4">
                {/* Resolved suggestions */}
                {resolvedNew.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {resolvedNew.map((d) => {
                      const checked = selectedDerived.has(d.scryfallId);
                      return (
                        <div
                          key={d.scryfallId}
                          className={`relative rounded-md border cursor-pointer transition hover:border-primary/60 ${
                            checked ? 'border-primary ring-1 ring-primary/40' : 'border-border'
                          }`}
                          onClick={() => toggleDerived(d.scryfallId)}
                        >
                          {checked && (
                            <div className="absolute top-1 right-1 z-10 bg-primary rounded-full p-0.5">
                              <Check className="h-3 w-3 text-primary-foreground" />
                            </div>
                          )}
                          {d.imageUrl ? (
                            <img
                              src={d.imageUrl}
                              alt={d.name}
                              className="aspect-[5/7] w-full rounded-t object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="aspect-[5/7] w-full bg-muted rounded-t flex items-center justify-center p-2 text-center text-xs text-muted-foreground">
                              {d.name}
                            </div>
                          )}
                          <div className="p-1.5 text-xs font-medium truncate" title={d.name}>
                            {d.name}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Unresolved name-only stubs */}
                {unresolvedNew.length > 0 && (
                  <div>
                    <button
                      className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition"
                      onClick={() => setShowUnresolved((v) => !v)}
                    >
                      {showUnresolved ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      <AlertCircle className="h-4 w-4 text-yellow-500" />
                      {unresolvedNew.length} token{unresolvedNew.length !== 1 ? 's' : ''} not found in card database — add manually
                    </button>
                    {showUnresolved && (
                      <div className="flex flex-wrap gap-2 pt-2 pl-6">
                        {unresolvedNew.map((d) => (
                          <Badge key={d.name} variant="outline" className="gap-1.5">
                            {d.name}
                            <Link
                              href={`/cubes/${cubeId}/tokens/add`}
                              className="underline text-primary hover:no-underline"
                            >
                              search
                            </Link>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Per-card source disclosure */}
                {(derived?.perCard?.length ?? 0) > 0 && (
                  <div>
                    <button
                      className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition"
                      onClick={() => setShowSources((v) => !v)}
                    >
                      {showSources ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      View source cards ({derived?.perCard?.length})
                    </button>
                    {showSources && (
                      <div className="space-y-1 pt-2 pl-6 max-h-72 overflow-y-auto text-xs">
                        {derived?.perCard?.map((pc) => (
                          <div key={pc.sourceScryfallId} className="flex flex-wrap items-baseline gap-1">
                            <span className="font-medium">{pc.sourceCardName}</span>
                            <span className="text-muted-foreground">→</span>
                            {pc.tokenNames.map((n) => (
                              <Badge key={n} variant="secondary" className="text-[11px] h-4">
                                {n}
                              </Badge>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        )}

        {/* ── Current Token List ── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              Current Tokens ({tokens?.length ?? 0})
            </h2>
          </div>

          {tokensLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {[...Array(12)].map((_, i) => <Skeleton key={i} className="aspect-[5/7]" />)}
            </div>
          ) : !tokens || tokens.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No tokens in this cube yet.
                {isOwner && (
                  <div className="mt-3 flex gap-2 justify-center">
                    {resolvedNew.length > 0 && (
                      <Button size="sm" variant="outline" onClick={selectAllNew}>
                        <Sparkles className="h-4 w-4 mr-1.5" />
                        Auto-add {resolvedNew.length} derived
                      </Button>
                    )}
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/cubes/${cubeId}/tokens/add`}>
                        <Plus className="h-4 w-4 mr-1.5" />
                        Add Manually
                      </Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {tokens.map((token: any) => (
                <div key={token.scryfallId} className="group relative rounded-md border bg-card hover:border-primary/40 transition">
                  {isOwner && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          className="absolute top-1 right-1 z-10 opacity-0 group-hover:opacity-100 transition bg-destructive/90 text-destructive-foreground rounded-full p-1 hover:bg-destructive"
                          onClick={() => removeToken.mutate({ cubeId, scryfallId: token.scryfallId })}
                          aria-label={`Remove ${token.name}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>Remove {token.name}</TooltipContent>
                    </Tooltip>
                  )}
                  {token.imageUrl ? (
                    <img
                      src={token.imageUrl}
                      alt={token.name}
                      className="aspect-[5/7] w-full rounded-t object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="aspect-[5/7] w-full bg-muted rounded-t flex items-center justify-center p-2 text-center text-xs text-muted-foreground">
                      {token.name}
                    </div>
                  )}
                  <div className="p-2 text-xs">
                    <div className="font-medium truncate" title={token.name}>{token.name}</div>
                    <div className="text-muted-foreground truncate">{token.type}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Buy / Purchase Tokens ── */}
        {(tokens?.length ?? 0) > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ShoppingCart className="h-4 w-4" />
                    Purchase Tokens
                  </CardTitle>
                  <CardDescription>
                    {buyLoading
                      ? 'Loading…'
                      : `${buyData?.totalTokens ?? 0} total · ${buyData?.missingCount ?? 0} not in your collection`}
                  </CardDescription>
                </div>
                {buyData?.massEntryUrl && buyData.missingCount > 0 && (
                  <Button asChild>
                    <a href={buyData.massEntryUrl} target="_blank" rel="noopener noreferrer" className="gap-1.5">
                      <ShoppingCart className="h-4 w-4" />
                      Buy {buyData.missingCount} Missing on TCGPlayer
                      <ExternalLink className="h-3 w-3 ml-1 opacity-70" />
                    </a>
                  </Button>
                )}
              </div>
            </CardHeader>

            {buyLoading ? (
              <CardContent>
                <div className="space-y-2">
                  {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              </CardContent>
            ) : (
              <CardContent>
                <div className="divide-y text-sm">
                  {(buyData?.items ?? []).map((item: any) => (
                    <div key={item.scryfallId} className="flex items-center gap-3 py-2">
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-10 w-7 rounded object-cover flex-shrink-0"
                          loading="lazy"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <span className="font-medium truncate block">{item.name}</span>
                        <span className="text-muted-foreground text-xs">{item.set?.toUpperCase()}</span>
                      </div>
                      {item.price != null && (
                        <span className="text-xs text-muted-foreground">${item.price.toFixed(2)}</span>
                      )}
                      {item.owned ? (
                        <Badge variant="outline" className="text-xs text-green-600 border-green-600/40 gap-1">
                          <Check className="h-3 w-3" /> Owned
                        </Badge>
                      ) : (
                        <Button variant="outline" size="sm" asChild>
                          <a href={item.buyUrl} target="_blank" rel="noopener noreferrer" className="gap-1">
                            Buy
                            <ExternalLink className="h-3 w-3 opacity-70" />
                          </a>
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            )}
          </Card>
        )}
      </div>
    </TooltipProvider>
  );
}
