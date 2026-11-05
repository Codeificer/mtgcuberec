'use client';

/**
 * ReportCubeModal — content-reporting dialog.
 *
 * Data-agnostic: caller provides an `onSubmit` callback that performs the
 * actual mutation and returns `{ autoHidden: boolean }`.
 */

import { useState } from 'react';
import { Flag, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';

export interface ReportCubeModalProps {
  cubeName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Perform the report mutation. Return `{ autoHidden }` on success or throw on error. */
  onSubmit: (reason: string) => Promise<{ autoHidden: boolean }>;
}

type Status = 'idle' | 'submitting' | 'success' | 'already_reported' | 'error';

export function ReportCubeModal({ cubeName, open, onOpenChange, onSubmit }: ReportCubeModalProps) {
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [autoHidden, setAutoHidden] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 10) return;
    setStatus('submitting');
    try {
      const result = await onSubmit(reason.trim());
      setAutoHidden(result.autoHidden);
      setStatus('success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('already reported')) {
        setStatus('already_reported');
      } else {
        setErrorMsg(msg);
        setStatus('error');
      }
    }
  }

  function handleClose() {
    onOpenChange(false);
    setTimeout(() => { setReason(''); setStatus('idle'); setAutoHidden(false); setErrorMsg(''); }, 300);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        {status === 'success' ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-green-500" />Report submitted</DialogTitle>
              <DialogDescription>
                {autoHidden
                  ? 'Our AI determined this content may violate site guidelines and has temporarily hidden the cube pending admin review.'
                  : 'Your report has been received. Our team will review it shortly.'}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter><Button onClick={handleClose}>Close</Button></DialogFooter>
          </>
        ) : status === 'already_reported' ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-amber-500" />Already reported</DialogTitle>
              <DialogDescription>You have already submitted a report for this cube. Our team will review it.</DialogDescription>
            </DialogHeader>
            <DialogFooter><Button onClick={handleClose}>Close</Button></DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Flag className="h-5 w-5 text-destructive" />Report cube</DialogTitle>
              <DialogDescription>
                Report <strong>"{cubeName}"</strong> for violating site guidelines. Our AI will review your report and admins will be notified.
              </DialogDescription>
            </DialogHeader>
            <div className="my-4 space-y-2">
              <Label htmlFor="report-reason">Why are you reporting this cube?{' '}<span className="text-muted-foreground">(required)</span></Label>
              <Textarea id="report-reason" placeholder="Describe the issue — e.g. offensive name, inappropriate content, spam links…"
                value={reason} onChange={(e) => setReason(e.target.value)} rows={4} maxLength={1000} required />
              <p className="text-right text-xs text-muted-foreground">{reason.length}/1000</p>
            </div>
            {status === 'error' && <p className="mb-2 text-sm text-destructive">{errorMsg}</p>}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={handleClose}>Cancel</Button>
              <Button type="submit" variant="destructive" disabled={reason.trim().length < 10 || status === 'submitting'}>
                {status === 'submitting' ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Submitting…</>
                ) : (
                  <><Flag className="mr-2 h-4 w-4" />Submit report</>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
