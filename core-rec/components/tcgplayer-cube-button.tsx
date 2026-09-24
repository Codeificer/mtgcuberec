'use client';

/**
 * TcgPlayerCubeButton
 *
 * Opens a TCGPlayer Mass Entry page pre-populated with every card in the cube.
 * The user can review quantities and add them all to their cart at once.
 *
 * Because TCGPlayer's mass-entry endpoint accepts a GET request with `c=` query
 * param (pipe-separated "qty name" pairs), we can build a direct link without
 * any server round-trip.
 *
 * Docs: https://docs.tcgplayer.com/docs/tcgplayer-affiliate-program
 */

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ShoppingCart, ExternalLink } from 'lucide-react';
import { tcgPlayerMassEntryUrl } from '@/lib/tcgplayer';

interface TcgPlayerCubeButtonProps {
  /** Cards in the cube — must have at least `name`. */
  cards: Array<{ name: string; quantity?: number }>;
  cubeName: string;
}

export function TcgPlayerCubeButton({ cards, cubeName }: TcgPlayerCubeButtonProps) {
  const [open, setOpen] = useState(false);

  const validCards = cards.filter((c) => Boolean(c.name));
  const massEntryUrl = tcgPlayerMassEntryUrl(validCards);

  function handleOpen() {
    setOpen(true);
  }

  return (
    <>
      {/* Trigger button */}
      <Button variant="outline" onClick={handleOpen} className="gap-2">
        <ShoppingCart className="h-4 w-4" />
        Buy on TCGPlayer
      </Button>

      {/* Confirmation modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-[#E35A1B]" />
              Buy Cube on TCGPlayer
            </DialogTitle>
            <DialogDescription>
              Add all{' '}
              <strong>
                {validCards.length} card{validCards.length !== 1 ? 's' : ''}
              </strong>{' '}
              from <strong>{cubeName}</strong> to your TCGPlayer cart via Mass Entry.
            </DialogDescription>
          </DialogHeader>

          {/* Card count summary */}
          <div className="rounded-md border bg-muted/40 px-4 py-3 text-sm">
            <p className="mb-1 font-medium">What happens next</p>
            <ol className="list-inside list-decimal space-y-1 text-muted-foreground">
              <li>TCGPlayer Mass Entry opens in a new tab.</li>
              <li>All {validCards.length} cards are pre-filled (1× each).</li>
              <li>Adjust quantities, choose printings, and add to cart.</li>
            </ol>
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <a
              href={massEntryUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#E35A1B] px-4
                         py-2 text-sm font-semibold text-white transition-colors
                         hover:bg-[#c94e17]"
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
