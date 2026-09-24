'use client';

/**
 * TcgPlayerBuyButton
 *
 * A small anchor that appears inside the card hover overlay.  Clicking opens a
 * new TCGPlayer tab pre-loaded with a search for the card name, using the
 * configured affiliate link.
 *
 * Docs: https://docs.tcgplayer.com/docs/tcgplayer-affiliate-program
 */

import { ExternalLink } from 'lucide-react';
import { tcgPlayerCardUrl } from '@/lib/tcgplayer';
import { cn } from '@/lib/utils';

interface TcgPlayerBuyButtonProps {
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
