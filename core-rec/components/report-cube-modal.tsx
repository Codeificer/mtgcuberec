'use client';

import { useState } from 'react';
import { Flag, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { trpc } from '@/lib/trpc/client';
import { useToast } from '@/hooks/use-toast';

interface Props {
  cubeId: string;
  cubeName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Status = 'idle' | 'submitting' | 'success' | 'already_reported' | 'error';

export function ReportCubeModal({ cubeId, cubeName, open, onOpenChange }: Props) {
  const { toast } = useToast();
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [autoHidden, setAutoHidden] = useState(false);

  const submit = trpc.cubeReports.submit.useMutation({
    onSuccess: (data) => {
      setAutoHidden(data.autoHidden);
      setStatus('success');
    },
    onError: (err) => {
      if (err.message.includes('already reported')) {
        setStatus('already_reported');
      } else {
        toast({ title: 'Error submitting report', description: err.message, variant: 'destructive' });
        setStatus('error');
      }
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 10) return;
    setStatus('submitting');
    submit.mutate({ cubeId, reason: reason.trim() });
  }

  function handleClose() {
    onOpenChange(false);
    // Reset after animation
    setTimeout(() => {
      setReason('');
      setStatus('idle');
      setAutoHidden(false);
    }, 300);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        {status === 'success' ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                Report submitted
              </DialogTitle>
              <DialogDescription>
                {autoHidden
                  ? 'Our AI determined this content may violate site guidelines and has temporarily hidden the cube pending admin review.'
                  : 'Your report has been received. Our team will review it shortly.'}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={handleClose}>Close</Button>
            </DialogFooter>
          </>
        ) : status === 'already_reported' ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                Already reported
              </DialogTitle>
              <DialogDescription>
                You have already submitted a report for this cube. Our team will review it.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={handleClose}>Close</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Flag className="h-5 w-5 text-destructive" />
                Report cube
              </DialogTitle>
              <DialogDescription>
                Report <strong>"{cubeName}"</strong> for violating site guidelines. Our AI will
                review your report and admins will be notified.
              </DialogDescription>
            </DialogHeader>

            <div className="my-4 space-y-2">
              <Label htmlFor="report-reason">
                Why are you reporting this cube?{' '}
                <span className="text-muted-foreground">(required)</span>
              </Label>
              <Textarea
                id="report-reason"
                placeholder="Describe the issue — e.g. offensive name, inappropriate content, spam links…"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={4}
                maxLength={1000}
                required
              />
              <p className="text-right text-xs text-muted-foreground">{reason.length}/1000</p>
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={reason.trim().length < 10 || status === 'submitting'}
              >
                {status === 'submitting' ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting…
                  </>
                ) : (
                  <>
                    <Flag className="mr-2 h-4 w-4" />
                    Submit report
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
