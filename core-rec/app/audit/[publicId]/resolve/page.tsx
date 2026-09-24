'use client';

/**
 * app/audit/[publicId]/resolve/page.tsx
 *
 * Instant Cube Audit — Ambiguity resolution screen (section 7.5, AUD-FR-004).
 * Allows the user to confirm or correct unresolved/ambiguous cards before
 * the audit resumes.
 */

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { ResolutionIssue } from '@/lib/audit/contracts';

export default function ResolveAuditPage() {
  const params = useParams<{ publicId: string }>();
  const router = useRouter();
  const publicId = params.publicId;
  const [possessionToken, setPossessionToken] = useState<string | null>(null);
  const [selections, setSelections] = useState<Record<number, string>>({}); // lineNumber → scryfallId
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setPossessionToken(sessionStorage.getItem(`audit_tok_${publicId}`));
    }
  }, [publicId]);

  const { data, isLoading, error: loadError } = trpc.audits.getStatus.useQuery(
    { publicId, possessionToken: possessionToken ?? undefined },
    { enabled: true, staleTime: 0 },
  );

  const resolveMutation = trpc.audits.resolveIssues.useMutation({
    onSuccess: () => {
      router.push(`/audit/${publicId}`);
    },
    onError: err => setError(err.message),
  });

  const issues: ResolutionIssue[] = (data?.resolutionIssues as ResolutionIssue[]) ?? [];
  const ambiguous = issues.filter(i => i.status === 'AMBIGUOUS');
  const unresolved = issues.filter(i => i.status === 'UNRESOLVED');

  const handleSubmit = () => {
    setError(null);
    const resolutions = Object.entries(selections).map(([lineNumber, scryfallId]) => ({
      lineNumber: parseInt(lineNumber, 10),
      scryfallId,
    }));
    resolveMutation.mutate({ publicId, possessionToken: possessionToken ?? undefined, resolutions });
  };

  if (isLoading) {
    return (
      <div className="container max-w-2xl py-10">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="container max-w-2xl py-10">
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{loadError.message}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container max-w-2xl py-10 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Review ambiguous cards</h1>
        <p className="mt-1 text-muted-foreground">
          Confirm the intended printing for each ambiguous card. Skipped lines will be marked unresolved.
        </p>
      </div>

      {ambiguous.length === 0 && unresolved.length === 0 && (
        <Alert>
          <AlertTitle>Nothing to review</AlertTitle>
          <AlertDescription>All cards were resolved automatically.</AlertDescription>
        </Alert>
      )}

      {/* Ambiguous cards */}
      {ambiguous.length > 0 && (
        <section aria-labelledby="section-ambiguous">
          <h2 id="section-ambiguous" className="text-base font-semibold mb-3">
            Ambiguous cards <Badge variant="secondary">{ambiguous.length}</Badge>
          </h2>
          <div className="space-y-3">
            {ambiguous.map(issue => (
              <Card key={issue.lineNumber}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">
                    Line {issue.lineNumber}: <span className="font-mono text-xs">{issue.original.trim()}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Select
                    value={selections[issue.lineNumber] ?? ''}
                    onValueChange={v => setSelections(prev => ({ ...prev, [issue.lineNumber]: v }))}
                  >
                    <SelectTrigger aria-label={`Select printing for line ${issue.lineNumber}`}>
                      <SelectValue placeholder="Choose a printing…" />
                    </SelectTrigger>
                    <SelectContent>
                      {(issue.candidates ?? []).map(c => (
                        <SelectItem key={c.scryfallId} value={c.scryfallId}>
                          {c.name} ({c.set.toUpperCase()}) #{c.collectorNumber}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Unresolved cards */}
      {unresolved.length > 0 && (
        <section aria-labelledby="section-unresolved">
          <h2 id="section-unresolved" className="text-base font-semibold mb-3">
            Unresolved cards <Badge variant="destructive">{unresolved.length}</Badge>
          </h2>
          <p className="text-sm text-muted-foreground mb-3">
            These cards were not found in the database. They will be excluded from the analysis.
            Check for typos or try with a set code (e.g. <code className="bg-muted px-1 rounded">1 Lightning Bolt (LEA)</code>).
          </p>
          <div className="space-y-2">
            {unresolved.map(issue => (
              <div
                key={issue.lineNumber}
                className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <Badge variant="destructive" className="text-xs">Unresolved</Badge>
                <span className="font-mono text-xs text-muted-foreground">{issue.original.trim()}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex gap-3">
        <Button
          onClick={handleSubmit}
          disabled={resolveMutation.isLoading}
          aria-busy={resolveMutation.isLoading}
        >
          {resolveMutation.isLoading ? 'Resuming audit…' : 'Continue with selections →'}
        </Button>
        <Button asChild variant="outline">
          <Link href={`/audit/${publicId}`}>← Back to report</Link>
        </Button>
      </div>
    </div>
  );
}
