'use client';

import { useState, useRef, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Lightbulb, Send, Loader2, CheckCircle2, ChevronDown, ChevronUp, Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type Role = 'user' | 'assistant';
interface Message {
  role: Role;
  content: string;
}

type Stage =
  | 'permission' // ask if they're ok with follow-up questions
  | 'initial' // collect first description
  | 'followup' // AI asks follow-up questions
  | 'contact' // optional contact details before submitting
  | 'submitting'
  | 'success';

export default function FeatureRequestPage() {
  const { data: session } = useSession();
  const user = session?.user as any;

  const [stage, setStage] = useState<Stage>('permission');
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [aiLoading, setAiLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [showTranscript, setShowTranscript] = useState(false);

  // Keep the latest AI summary message so we can submit it
  const summaryRef = useRef('');

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, stage, aiLoading]);

  // Sync session user into contact fields once available
  useEffect(() => {
    if (user?.name && !name) setName(user.name);
    if (user?.email && !email) setEmail(user.email);
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ─── Helpers ─────────────────────────────────────────────────────────── */

  async function askAI(updatedMessages: Message[]) {
    setAiLoading(true);
    try {
      const res = await fetch('/api/feature-request/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: updatedMessages }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Unknown error');

      const aiMsg: Message = { role: 'assistant', content: data.reply };
      setMessages((prev) => [...prev, aiMsg]);

      if (data.done) {
        summaryRef.current = data.reply;
        setStage('contact');
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, I hit a snag. Feel free to add more detail or submit as-is.',
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSubmit() {
    setStage('submitting');
    setSubmitError('');

    const summary = summaryRef.current || messages.map((m) => m.content).join(' ');

    try {
      const res = await fetch('/api/feature-request/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary,
          messages,
          name: name.trim() || undefined,
          email: email.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Unknown error');
      setStage('success');
    } catch (err: any) {
      setSubmitError(err.message ?? 'Failed to submit. Please try again.');
      setStage('contact');
    }
  }

  /* ─── Stage: permission ────────────────────────────────────────────────── */

  function handlePermission(allow: boolean) {
    if (allow) {
      setStage('initial');
    } else {
      // Skip follow-ups — go straight to initial then contact
      setStage('initial');
      // We'll disable AI follow-ups in handleInitialSubmit when skipped
    }
    // store whether they allowed follow-ups
    sessionStorage.setItem('fr_followups', allow ? 'yes' : 'no');
  }

  /* ─── Stage: initial ───────────────────────────────────────────────────── */

  async function handleInitialSubmit() {
    if (!draft.trim()) return;

    const userMsg: Message = { role: 'user', content: draft.trim() };
    const updated = [userMsg];
    setMessages(updated);
    setDraft('');

    const allowFollowups = sessionStorage.getItem('fr_followups') !== 'no';

    if (!allowFollowups) {
      // User declined follow-ups — skip straight to contact
      summaryRef.current = draft.trim();
      setStage('contact');
      return;
    }

    setStage('followup');
    await askAI(updated);
  }

  /* ─── Stage: followup ──────────────────────────────────────────────────── */

  async function handleFollowupReply() {
    if (!draft.trim()) return;

    const userMsg: Message = { role: 'user', content: draft.trim() };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setDraft('');
    await askAI(updated);
  }

  /* ─── Render helpers ────────────────────────────────────────────────────── */

  const canSend = draft.trim().length > 0 && !aiLoading;

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (stage === 'initial') handleInitialSubmit();
      else if (stage === 'followup') handleFollowupReply();
    }
  }

  /* ─── Success ────────────────────────────────────────────────────────────── */

  if (stage === 'success') {
    return (
      <div className="container max-w-lg space-y-4 py-16 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-green-500" />
        <h1 className="text-2xl font-bold">Request received!</h1>
        <p className="mx-auto max-w-xs text-sm text-muted-foreground">
          Thanks for sharing your idea. The team will review it and may follow up if they have
          questions.
        </p>
        <div className="pt-4">
          <Button
            variant="outline"
            onClick={() => {
              setStage('permission');
              setMessages([]);
            }}
          >
            Submit another idea
          </Button>
        </div>
      </div>
    );
  }

  /* ─── Main layout ──────────────────────────────────────────────────────── */

  return (
    <div className="container max-w-xl py-12">
      {/* Header */}
      <div className="mb-8">
        <div className="mb-2 flex items-center gap-2">
          <Lightbulb className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold">Request a Feature</h1>
        </div>
        <p className="text-muted-foreground">
          Got an idea that would make CubeRec better? Tell us about it — our AI assistant will ask a
          few follow-up questions to make sure we understand exactly what you need.
        </p>
      </div>

      {/* Stage: permission ------------------------------------------------- */}
      {stage === 'permission' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bot className="h-4 w-4" />
              Before you start…
            </CardTitle>
            <CardDescription>
              To help the team build exactly what you have in mind, our AI assistant can ask you a
              few targeted follow-up questions after your initial description. This is entirely
              optional.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-3">
            <Button className="flex-1" onClick={() => handlePermission(true)}>
              Yes, ask me follow-ups
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => handlePermission(false)}>
              No thanks, just submit
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stage: initial ---------------------------------------------------- */}
      {stage === 'initial' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Describe your idea</CardTitle>
            <CardDescription>
              What feature would you like to see? Don&apos;t worry about being perfect — just give
              us the gist.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              placeholder="e.g. I'd love a way to compare two cubes side-by-side to see which cards they share…"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={5}
              disabled={aiLoading}
            />
            <p className="text-xs text-muted-foreground">
              Press{' '}
              <kbd className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">⌘ Enter</kbd> or
              click the button to continue.
            </p>
            <Button className="w-full" onClick={handleInitialSubmit} disabled={!canSend}>
              <Send className="mr-2 h-4 w-4" />
              Continue
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stage: followup --------------------------------------------------- */}
      {stage === 'followup' && (
        <div className="space-y-4">
          {/* Conversation thread */}
          <div className="space-y-3">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}
              >
                <div
                  className={cn(
                    'max-w-[85%] rounded-lg px-4 py-3 text-sm leading-relaxed',
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'border bg-muted text-foreground'
                  )}
                >
                  {msg.role === 'assistant' && (
                    <p className="mb-1 flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      <Bot className="h-3 w-3" /> AI assistant
                    </p>
                  )}
                  {msg.content}
                </div>
              </div>
            ))}

            {aiLoading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-lg border bg-muted px-4 py-3 text-sm text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Thinking…
                </div>
              </div>
            )}
          </div>

          {/* Reply input */}
          {!aiLoading && (
            <div className="space-y-2">
              <Textarea
                placeholder="Your answer…"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={3}
              />
              <div className="flex gap-2">
                <Button className="flex-1" onClick={handleFollowupReply} disabled={!canSend}>
                  <Send className="mr-2 h-4 w-4" />
                  Reply
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    summaryRef.current = messages.map((m) => m.content).join(' ');
                    setStage('contact');
                  }}
                >
                  Skip to submit
                </Button>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      )}

      {/* Stage: contact ---------------------------------------------------- */}
      {(stage === 'contact' || stage === 'submitting') && (
        <div className="space-y-4">
          {/* Transcript summary */}
          {messages.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <button
                  type="button"
                  onClick={() => setShowTranscript((v) => !v)}
                  className="flex w-full items-center justify-between text-left text-sm font-medium"
                >
                  <span>View conversation ({messages.length} messages)</span>
                  {showTranscript ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              </CardHeader>
              {showTranscript && (
                <CardContent className="max-h-64 space-y-2 overflow-y-auto pt-0">
                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={cn('text-sm', m.role === 'assistant' && 'text-muted-foreground')}
                    >
                      <span className="mr-1 font-medium">{m.role === 'user' ? 'You:' : 'AI:'}</span>
                      {m.content}
                    </div>
                  ))}
                </CardContent>
              )}
            </Card>
          )}

          {/* Contact info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Almost done!</CardTitle>
              <CardDescription>
                Optional — add your name and email if you&apos;d like us to follow up with you.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="fr-name">Name</Label>
                <Input
                  id="fr-name"
                  placeholder="Your name (optional)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={stage === 'submitting'}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fr-email">Email</Label>
                <Input
                  id="fr-email"
                  type="email"
                  placeholder="you@example.com (optional)"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={stage === 'submitting'}
                />
              </div>

              {submitError && <p className="text-sm text-destructive">{submitError}</p>}

              <Button className="w-full" onClick={handleSubmit} disabled={stage === 'submitting'}>
                {stage === 'submitting' ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting…
                  </>
                ) : (
                  <>
                    <Lightbulb className="mr-2 h-4 w-4" />
                    Submit feature request
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          <div ref={bottomRef} />
        </div>
      )}
    </div>
  );
}
