'use client';

/**
 * TCGPlayer Affiliate Program helpers
 *
 * The affiliate ID is read from NEXT_PUBLIC_TCGPLAYER_AFFILIATE_ID.
 * If absent, links are generated without an affiliate tag.
 */

const UTM_MEDIUM = 'affiliate';
const UTM_SOURCE = 'mtgcuberec';
const UTM_CAMPAIGN = 'mtgcuberec';

function partner() {
  return process.env.NEXT_PUBLIC_TCGPLAYER_AFFILIATE_ID ?? '';
}

export function tcgPlayerCardUrl(cardName: string): string {
  const params = new URLSearchParams({ q: cardName, utm_medium: UTM_MEDIUM, utm_source: UTM_SOURCE, utm_campaign: UTM_CAMPAIGN });
  if (partner()) params.set('partner', partner());
  return `https://www.tcgplayer.com/search/magic/product?${params.toString()}`;
}

export function tcgPlayerMassEntryUrl(cards: Array<{ name: string; quantity?: number }>): string {
  const entries = cards.filter((c) => c.name).map((c) => `${c.quantity ?? 1} ${c.name}`).join('||');
  const params = new URLSearchParams({ c: entries, utm_medium: UTM_MEDIUM, utm_source: UTM_SOURCE, utm_campaign: UTM_CAMPAIGN });
  if (partner()) params.set('partner', partner());
  return `https://www.tcgplayer.com/massentry?${params.toString()}`;
}

export function tcgPlayerMassEntryPayload(cards: Array<{ name: string; quantity?: number }>): string {
  return cards.filter((c) => c.name).map((c) => `${c.quantity ?? 1} ${c.name}`).join('||');
}

// ─── Components ───────────────────────────────────────────────────────────────

import { ExternalLink, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { cn } from './utils';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog';

export interface TcgPlayerBuyButtonProps {
  cardName: string;
  className?: string;
}

export function TcgPlayerBuyButton({ cardName, className }: TcgPlayerBuyButtonProps) {
  return (
    <a
      href={tcgPlayerCardUrl(cardName)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5',
        'bg-[#E35A1B] text-xs font-semibold text-white hover:bg-[#c94e17]',
        'whitespace-nowrap transition-colors',
        className
      )}
    >
      <ExternalLink className="h-3 w-3 shrink-0" />
      Buy on TCGPlayer
    </a>
  );
}

export interface TcgPlayerCubeButtonProps {
  cards: Array<{ name: string; quantity?: number }>;
  cubeName: string;
}

export function TcgPlayerCubeButton({ cards, cubeName }: TcgPlayerCubeButtonProps) {
  const [open, setOpen] = useState(false);
  const validCards = cards.filter((c) => Boolean(c.name));
  const massEntryUrl = tcgPlayerMassEntryUrl(validCards);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} className="gap-2">
        <ShoppingCart className="h-4 w-4" />
        Buy on TCGPlayer
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-[#E35A1B]" />
              Buy Cube on TCGPlayer
            </DialogTitle>
            <DialogDescription>
              Add all <strong>{validCards.length} card{validCards.length !== 1 ? 's' : ''}</strong>{' '}
              from <strong>{cubeName}</strong> to your TCGPlayer cart via Mass Entry.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-md border bg-muted/40 px-4 py-3 text-sm">
            <p className="mb-1 font-medium">What happens next</p>
            <ol className="list-inside list-decimal space-y-1 text-muted-foreground">
              <li>TCGPlayer Mass Entry opens in a new tab.</li>
              <li>All {validCards.length} cards are pre-filled (1× each).</li>
              <li>Adjust quantities, choose printings, and add to cart.</li>
            </ol>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <a
              href={massEntryUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#E35A1B] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#c94e17]"
            >
              <ExternalLink className="h-4 w-4" />
              Open TCGPlayer Mass Entry
            </a>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
