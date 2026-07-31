'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bug, Heart, Lightbulb } from 'lucide-react';
import { BugReportModal } from '@/components/bug-report-modal';
import { DonateModal } from '@/components/donate-modal';
import { useSessionTracker } from '@/hooks/use-session-tracker';

export function Footer() {
  useSessionTracker();
  const [bugOpen, setBugOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);

  return (
    <>
      <footer className="border-t py-6 md:py-0">
        <div className="container flex flex-col items-center justify-between gap-4 md:h-16 md:flex-row">
          <p className="text-center text-sm leading-loose text-muted-foreground md:text-left">
            Built for the MTG Cube community. © 2026 CubeRec
          </p>
          <div className="flex items-center gap-4">
            <Link
              href="/feature-request"
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              Request a feature
            </Link>
            <button
              onClick={() => setDonateOpen(true)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-rose-500 transition-colors"
            >
              <Heart className="h-3.5 w-3.5" />
              Support us
            </button>
            <button
              onClick={() => setBugOpen(true)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <Bug className="h-3.5 w-3.5" />
              Report a bug
            </button>
          </div>
        </div>
      </footer>
      <BugReportModal open={bugOpen} onOpenChange={setBugOpen} />
      <DonateModal open={donateOpen} onOpenChange={setDonateOpen} />
    </>
  );
}
