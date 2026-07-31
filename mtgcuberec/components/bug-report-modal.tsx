'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { Bug, Loader2, CheckCircle, Mail, MessageSquare } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { getSessionSnapshot } from '@/hooks/use-session-tracker';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ContactMethod = 'email' | 'sms';

export function BugReportModal({ open, onOpenChange }: Props) {
  useSession(); // auth resolved server-side on submit
  const pathname = usePathname();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [wantsContact, setWantsContact] = useState(false);
  const [contactMethod, setContactMethod] = useState<ContactMethod>('email');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    if (wantsContact && contactMethod === 'email' && !contactEmail.trim()) return;
    if (wantsContact && contactMethod === 'sms' && !contactPhone.trim()) return;

    setSubmitStatus('submitting');
    setErrorMsg('');

    try {
      const res = await fetch('/api/bug-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          sessionSnapshot: getSessionSnapshot(),
          url: typeof window !== 'undefined' ? window.location.href : '',
          pathname,
          contactMethod: wantsContact ? contactMethod : null,
          contactEmail: wantsContact && contactMethod === 'email' ? contactEmail.trim() : null,
          contactPhone: wantsContact && contactMethod === 'sms' ? contactPhone.trim() : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Unknown error');

      setSubmitStatus('success');
    } catch (err: any) {
      setErrorMsg(err.message ?? 'Failed to submit. Please try again.');
      setSubmitStatus('error');
    }
  }

  function handleClose() {
    onOpenChange(false);
    setTimeout(() => {
      setTitle('');
      setDescription('');
      setWantsContact(false);
      setContactMethod('email');
      setContactEmail('');
      setContactPhone('');
      setSubmitStatus('idle');
      setErrorMsg('');
    }, 300);
  }

  const isSubmitting = submitStatus === 'submitting';

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bug className="h-5 w-5" />
            Report a Bug
          </DialogTitle>
          <DialogDescription>
            Describe what went wrong and we&apos;ll look into it.
          </DialogDescription>
        </DialogHeader>

        {submitStatus === 'success' ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <CheckCircle className="h-12 w-12 text-green-500" />
            <p className="font-medium text-lg">Report submitted</p>
            <p className="text-sm text-muted-foreground">
              Thanks for letting us know. We&apos;ll investigate and get it fixed.
              {wantsContact && (
                <> We&apos;ll reach out via {contactMethod === 'email' ? 'email' : 'text'}.</>
              )}
            </p>
            <Button variant="outline" onClick={handleClose} className="mt-2">
              Close
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Issue title */}
            <div className="space-y-1.5">
              <Label htmlFor="bug-title">What&apos;s the issue?</Label>
              <Input
                id="bug-title"
                placeholder="Short summary, e.g. 'Draft page crashes on mobile'"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label htmlFor="bug-desc">Steps to reproduce</Label>
              <Textarea
                id="bug-desc"
                placeholder="What were you doing? What did you expect vs. what happened?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                required
                disabled={isSubmitting}
              />
            </div>

            {/* Contact me opt-in */}
            <div className="rounded-md border bg-muted/30 p-3 space-y-3">
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <Checkbox
                  id="wants-contact"
                  checked={wantsContact}
                  onCheckedChange={(v) => setWantsContact(v === true)}
                  disabled={isSubmitting}
                />
                <span className="text-sm font-medium leading-none">
                  Contact me about this bug
                </span>
              </label>

              {wantsContact && (
                <div className="space-y-3 pl-7">
                  {/* Method toggle */}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setContactMethod('email')}
                      disabled={isSubmitting}
                      className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        contactMethod === 'email'
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'text-muted-foreground hover:bg-muted'
                      }`}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Email
                    </button>
                    <button
                      type="button"
                      onClick={() => setContactMethod('sms')}
                      disabled={isSubmitting}
                      className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        contactMethod === 'sms'
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'text-muted-foreground hover:bg-muted'
                      }`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Text
                    </button>
                  </div>

                  {/* Email field */}
                  {contactMethod === 'email' && (
                    <div className="space-y-1.5">
                      <Label htmlFor="contact-email" className="text-xs">
                        Email address
                      </Label>
                      <Input
                        id="contact-email"
                        type="email"
                        placeholder="you@example.com"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        required
                        disabled={isSubmitting}
                        className="h-8 text-sm"
                      />
                    </div>
                  )}

                  {/* Phone field */}
                  {contactMethod === 'sms' && (
                    <div className="space-y-1.5">
                      <Label htmlFor="contact-phone" className="text-xs">
                        Phone number
                      </Label>
                      <Input
                        id="contact-phone"
                        type="tel"
                        placeholder="+1 555 000 0000"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        required
                        disabled={isSubmitting}
                        className="h-8 text-sm"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {submitStatus === 'error' && (
              <p className="text-sm text-destructive">{errorMsg}</p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  !title.trim() ||
                  !description.trim() ||
                  (wantsContact && contactMethod === 'email' && !contactEmail.trim()) ||
                  (wantsContact && contactMethod === 'sms' && !contactPhone.trim()) ||
                  isSubmitting
                }
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting…
                  </>
                ) : (
                  'Submit Report'
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
