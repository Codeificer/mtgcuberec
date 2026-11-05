'use client';

/**
 * app/audit/[publicId]/save/page.tsx
 *
 * Instant Cube Audit — Save-as-cube screen (section 7.2, AUD-FR-041).
 * Authenticated owners can configure and create a cube from the normalized list.
 */

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { AuditReport, ResolvedAuditCard } from '@/lib/audit/contracts';

export default function SaveAuditAsCubePage() {
  const params = useParams<{ publicId: string }>();
  const router = useRouter();
  const { status: sessionStatus } = useSession();
  const publicId = params.publicId;
  const [possessionToken, setPossessionToken] = useState<string | null>(null);
  const [cubeName, setCubeName] = useState('');
  const [cubeVisibility, setCubeVisibility] = useState<'PUBLIC' | 'PRIVATE' | 'UNLISTED'>('PUBLIC');
  const [includeMainboard, setIncludeMainboard] = useState(true);
  const [includeMaybeboard, setIncludeMaybeboard] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setPossessionToken(sessionStorage.getItem(`audit_tok_${publicId}`));
    }
  }, [publicId]);

  const { data: auditData, isLoading } = trpc.audits.getStatus.useQuery(
    { publicId, possessionToken: possessionToken ?? undefined },
    { enabled: sessionStatus === 'authenticated', staleTime: 0 },
  );

  const saveMutation = trpc.audits.saveAsCube.useMutation({
    onSuccess: ({ cubeId }) => {
      router.push(`/cubes/${cubeId}`);
    },
    onError: err => setError(err.message),
  });

  if (sessionStatus === 'loading' || isLoading) {
    return (
      <div className="container max-w-2xl py-10">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
      </div>
    );
  }

  if (sessionStatus === 'unauthenticated') {
    return (
      <div className="container max-w-2xl py-10 space-y-4">
        <Alert>
          <AlertTitle>Sign in required</AlertTitle>
          <AlertDescription>You need to sign in to save this audit as a cube.</AlertDescription>
        </Alert>
        <Button asChild>
          <Link href="/auth/signin">Sign in →</Link>
        </Button>
      </div>
    );
  }

  if (!auditData?.isOwner) {
    return (
      <div className="container max-w-2xl py-10">
        <Alert variant="destructive">
          <AlertTitle>Access denied</AlertTitle>
          <AlertDescription>You do not own this audit.</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (auditData.status !== 'COMPLETED') {
    return (
      <div className="container max-w-2xl py-10 space-y-4">
        <Alert>
          <AlertTitle>Audit not complete</AlertTitle>
          <AlertDescription>The audit must be completed before you can save it as a cube.</AlertDescription>
        </Alert>
        <Button asChild variant="outline">
          <Link href={`/audit/${publicId}`}>← Back to audit</Link>
        </Button>
      </div>
    );
  }

  const report = auditData.report as unknown as AuditReport;
  const cards = (auditData.normalizedCards as unknown as ResolvedAuditCard[]) ?? [];
  const mainCount = cards.filter(c => c.section === 'MAIN').length;
  const maybeCount = cards.filter(c => c.section === 'MAYBEBOARD').length;
  const saveCount = (includeMainboard ? mainCount : 0) + (includeMaybeboard ? maybeCount : 0);

  const handleSave = () => {
    setError(null);
    if (!cubeName.trim()) { setError('Cube name is required.'); return; }

    saveMutation.mutate({
      publicId,
      cubeName: cubeName.trim(),
      cubeVisibility,
      targetSize: report?.targetSize ?? undefined,
      includeMainboard,
      includeMaybeboard,
    });
  };

  return (
    <div className="container max-w-xl py-10 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Save as cube</h1>
        <p className="mt-1 text-muted-foreground">
          Create a new cube from the {report?.resolvedCount ?? 0} resolved cards in this audit.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cube settings</CardTitle>
          <CardDescription>
            This will create a new cube — your existing cubes are not affected.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="cube-name">Cube name</Label>
            <Input
              id="cube-name"
              value={cubeName}
              onChange={e => setCubeName(e.target.value)}
              placeholder="My Cube"
              maxLength={120}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cube-visibility">Visibility</Label>
            <Select value={cubeVisibility} onValueChange={v => setCubeVisibility(v as any)}>
              <SelectTrigger id="cube-visibility">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PUBLIC">Public</SelectItem>
                <SelectItem value="UNLISTED">Unlisted</SelectItem>
                <SelectItem value="PRIVATE">Private</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3 border-t pt-4">
            <p className="text-sm font-medium">Card sections to include</p>
            <div className="flex items-center gap-2">
              <Checkbox
                id="include-main"
                checked={includeMainboard}
                onCheckedChange={v => setIncludeMainboard(!!v)}
              />
              <Label htmlFor="include-main" className="font-normal">
                Mainboard ({mainCount} cards)
              </Label>
            </div>
            {maybeCount > 0 && (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="include-maybe"
                  checked={includeMaybeboard}
                  onCheckedChange={v => setIncludeMaybeboard(!!v)}
                />
                <Label htmlFor="include-maybe" className="font-normal">
                  Maybeboard ({maybeCount} cards)
                </Label>
              </div>
            )}
          </div>

          {/* Confirmation summary */}
          <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
            <p className="font-medium">Summary</p>
            <p className="text-muted-foreground">
              A new cube named <strong>&quot;{cubeName || '—'}&quot;</strong> will be created with <strong>{saveCount} cards</strong>.
            </p>
            <p className="text-muted-foreground text-xs">
              This action is irreversible. You can edit the cube after creation.
            </p>
          </div>

          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex gap-3">
            <Button
              onClick={handleSave}
              disabled={saveMutation.isLoading || saveCount === 0}
              aria-busy={saveMutation.isLoading}
            >
              {saveMutation.isLoading ? 'Creating cube…' : `Create cube with ${saveCount} cards →`}
            </Button>
            <Button asChild variant="outline">
              <Link href={`/audit/${publicId}`}>← Back to report</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
