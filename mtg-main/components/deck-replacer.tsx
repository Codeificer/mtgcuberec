'use client';

import { useState } from 'react';
import { ArrowRight, Check, RefreshCw, Sparkles } from 'lucide-react';
import { trpc } from '@/lib/trpc/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { STRATEGY_KEYS, STRATEGY_META } from '@/components/card-replacer';
import { cn } from '@/lib/utils';

type DeckReplacerProps = {
  cubeId?: string;
  deckId?: string;
  deckName: string;
  open: boolean;
  onClose: () => void;
  isOwner?: boolean;
  onReplacementApplied?: () => void;
};

function price(card: any): string | null {
  const value = Number.parseFloat(card?.prices?.usd ?? '');
  return Number.isFinite(value) ? `$${value.toFixed(2)}` : null;
}

function MiniCard({ card }: { card: any }) {
  const image = card.previewImageUrl ?? card.imageUrl;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      {image ? (
        <img
          src={image}
          alt=""
          className="h-[70px] w-[50px] shrink-0 rounded object-cover shadow-sm"
        />
      ) : (
        <div className="h-[70px] w-[50px] shrink-0 rounded bg-muted" />
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{card.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {[card.manaCost, card.type].filter(Boolean).join(' · ')}
        </p>
        {price(card) && <p className="mt-0.5 text-xs text-muted-foreground">{price(card)}</p>}
      </div>
    </div>
  );
}

export function DeckReplacer({
  cubeId,
  deckId,
  deckName,
  open,
  onClose,
  isOwner = false,
  onReplacementApplied,
}: DeckReplacerProps) {
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [strategy, setStrategy] = useState('upgrade-v1');
  const [changeCountText, setChangeCountText] = useState('5');
  const [applied, setApplied] = useState<Set<string>>(new Set());
  const changeCount = Math.min(12, Math.max(1, Number.parseInt(changeCountText, 10) || 1));

  const query = trpc.cubes.getDeckReplacements.useQuery(
    { ...(cubeId ? { cubeId } : { deckId: deckId! }), strategy, changeCount },
    { enabled: open && Boolean(cubeId || deckId), keepPreviousData: true }
  );

  const applyReplacement = trpc.cubes.applyReplacement.useMutation({
    onSuccess: async (_result, variables) => {
      setApplied((current) => new Set(current).add(variables.cubeCardId));
      if (cubeId) {
        await Promise.all([
          utils.cubes.getCards.invalidate({ id: cubeId }),
          utils.cubes.getById.invalidate({ id: cubeId }),
        ]);
      }
      onReplacementApplied?.();
      toast({ title: 'Replacement applied' });
    },
    onError: (error) =>
      toast({
        title: 'Could not apply replacement',
        description: error.message,
        variant: 'destructive',
      }),
  });

  const changes = query.data?.changes ?? [];

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setApplied(new Set());
          onClose();
        }
      }}
    >
      <DialogContent className="flex max-h-[90vh] max-w-4xl flex-col overflow-hidden p-0">
        <DialogHeader className="shrink-0 px-6 pb-3 pt-6">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            Find deck replacements
          </DialogTitle>
          <DialogDescription>
            {deckName} is selected. Choose the modification you want and the engine will decide
            which cards are most useful to replace.
          </DialogDescription>
        </DialogHeader>

        <div className="shrink-0 space-y-4 border-y px-6 py-4">
          <div>
            <Label className="mb-2 block text-xs uppercase tracking-wide text-muted-foreground">
              Modification wanted
            </Label>
            <div className="flex flex-wrap gap-2">
              {STRATEGY_KEYS.map((key) => {
                const meta = STRATEGY_META[key]!;
                const active = strategy === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setStrategy(key);
                      setApplied(new Set());
                    }}
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all',
                      active
                        ? meta.color + ' shadow-sm'
                        : 'border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                    )}
                  >
                    {meta.icon}
                    {meta.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {STRATEGY_META[strategy]?.description}
            </p>
          </div>

          <div className="flex items-end gap-3">
            <div className="w-44">
              <Label htmlFor="deck-replacement-count" className="text-xs">
                Number of changes
              </Label>
              <Input
                id="deck-replacement-count"
                type="number"
                min={1}
                max={12}
                value={changeCountText}
                onChange={(event) => setChangeCountText(event.target.value)}
                onBlur={() => setChangeCountText(String(changeCount))}
                className="mt-1 h-9"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => query.refetch()}
              disabled={query.isFetching}
            >
              <RefreshCw className={cn('mr-1.5 h-3.5 w-3.5', query.isFetching && 'animate-spin')} />
              Recalculate
            </Button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {query.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: changeCount }).map((_, index) => (
                <Skeleton key={index} className="h-28 w-full rounded-lg" />
              ))}
            </div>
          ) : query.error ? (
            <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
              {query.error.message}
            </div>
          ) : changes.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
              No meaningful automatic changes were found for this modification. Try another strategy
              or recalculate after the deck changes.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {changes.length} key change{changes.length === 1 ? '' : 's'} selected from{' '}
                  {query.data?.deckCardCount ?? 0} cards
                </span>
                <span>{query.data?.totalCandidates?.toLocaleString()} candidates considered</span>
              </div>
              {changes.map((change: any, index: number) => {
                const isApplied = applied.has(change.sourceCubeCardId);
                const isApplying =
                  applyReplacement.isLoading &&
                  applyReplacement.variables?.cubeCardId === change.sourceCubeCardId;
                return (
                  <div key={change.sourceCubeCardId} className="rounded-lg border bg-card p-3">
                    <div className="flex items-center gap-3">
                      <span className="w-5 shrink-0 text-center text-xs font-semibold text-muted-foreground">
                        {index + 1}
                      </span>
                      <MiniCard card={change.source} />
                      <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                      <MiniCard card={change.replacement} />
                      {isOwner && cubeId && (
                        <Button
                          size="sm"
                          className="ml-2 shrink-0"
                          variant={isApplied ? 'outline' : 'default'}
                          disabled={isApplied || applyReplacement.isLoading}
                          onClick={() =>
                            applyReplacement.mutate({
                              cubeId,
                              cubeCardId: change.sourceCubeCardId,
                              newScryfallId: change.replacement.scryfallId,
                            })
                          }
                        >
                          {isApplied ? (
                            <>
                              <Check className="mr-1.5 h-3.5 w-3.5" /> Applied
                            </>
                          ) : isApplying ? (
                            'Applying…'
                          ) : (
                            'Apply'
                          )}
                        </Button>
                      )}
                    </div>
                    <p className="ml-8 mt-2 text-xs text-muted-foreground">{change.reason}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between border-t px-6 py-3">
          <p className="text-[11px] text-muted-foreground">
            Individual-card replacement remains available from every card’s actions.
          </p>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
