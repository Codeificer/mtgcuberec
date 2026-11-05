'use client';

import { Heart, ExternalLink } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';

export interface DonateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Override default donation options if needed */
  options?: ReadonlyArray<{
    id: string;
    label: string;
    description: string;
    href: string;
    cta: string;
    accent: string;
  }>;
  /** App/project title shown in the dialog header */
  title?: string;
  /** Subtitle description */
  subtitle?: string;
}

const DEFAULT_OPTIONS = [
  { id: 'patreon', label: 'Patreon', description: 'Monthly support with exclusive updates', href: 'https://patreon.com/cuberec', cta: 'Become a Patron', accent: 'bg-[#FF424D] hover:bg-[#e53c46] text-white' },
  { id: 'paypal', label: 'PayPal', description: 'One-time or recurring donation', href: 'https://paypal.me/cuberec', cta: 'Donate via PayPal', accent: 'bg-[#003087] hover:bg-[#00256b] text-white' },
  { id: 'kofi', label: 'Ko-fi', description: 'Buy us a coffee ☕', href: 'https://ko-fi.com/cuberec', cta: 'Buy a Coffee', accent: 'bg-[#29ABE0] hover:bg-[#1e96c8] text-white' },
] as const;

export function DonateModal({ open, onOpenChange, options = DEFAULT_OPTIONS, title = 'Support CubeRec', subtitle = 'CubeRec is free and community-driven. Your support helps keep the servers running and new features coming.' }: DonateModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Heart className="h-5 w-5 text-rose-500" />{title}
          </DialogTitle>
          <DialogDescription>{subtitle}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-1">
          {options.map((opt) => (
            <a key={opt.id} href={opt.href} target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted/50 transition-colors group">
              <div>
                <p className="font-semibold text-sm">{opt.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{opt.description}</p>
              </div>
              <Button asChild size="sm" className={opt.accent} tabIndex={-1}>
                <span className="flex items-center gap-1.5 pointer-events-none">
                  {opt.cta}<ExternalLink className="h-3 w-3 opacity-70" />
                </span>
              </Button>
            </a>
          ))}
        </div>
        <p className="text-xs text-muted-foreground text-center pt-1">
          Every contribution, big or small, makes a difference. Thank you! 💜
        </p>
      </DialogContent>
    </Dialog>
  );
}
