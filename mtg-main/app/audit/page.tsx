'use client';

/**
 * app/audit/page.tsx
 *
 * Instant Cube Audit — Import screen (section 7.3).
 * Three tabs: Paste list, Upload file, Import URL.
 */

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';


// ---------------------------------------------------------------------------
// Preview panel
// ---------------------------------------------------------------------------

type PreviewData = {
  lineCount: number | null;
  totalQuantity: number | null;
  detectedSections: string[];
  duplicateNameCount: number;
  provider?: string | null;
};

function ImportPreview({ data }: { data: PreviewData }) {
  return (
    <div className="rounded-lg border bg-muted/30 px-4 py-3 text-sm space-y-1">
      <p className="font-medium text-foreground">Preview</p>
      {data.lineCount !== null && (
        <p className="text-muted-foreground">{data.lineCount} card line{data.lineCount !== 1 ? 's' : ''} parsed</p>
      )}
      {data.totalQuantity !== null && (
        <p className="text-muted-foreground">Total quantity: {data.totalQuantity}</p>
      )}
      {data.detectedSections.length > 1 && (
        <p className="text-muted-foreground">
          Sections detected: {data.detectedSections.join(', ')}
        </p>
      )}
      {data.duplicateNameCount > 0 && (
        <p className="text-amber-600 dark:text-amber-400">
          ⚠ {data.duplicateNameCount} duplicate name{data.duplicateNameCount > 1 ? 's' : ''} detected
        </p>
      )}
      {data.provider && (
        <p className="text-muted-foreground">Provider detected: <span className="font-medium">{data.provider}</span></p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Options form
// ---------------------------------------------------------------------------

type AuditOptionsValues = {
  format: string;
  powerIntent: string;
  includeBasics: boolean;
  targetSize: number | null;
};

function OptionsForm({ value, onChange }: { value: AuditOptionsValues; onChange: (v: AuditOptionsValues) => void }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="audit-format">Cube format</Label>
        <Select
          value={value.format}
          onValueChange={v => onChange({ ...value, format: v })}
        >
          <SelectTrigger id="audit-format">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {['CUSTOM', 'LEGACY', 'VINTAGE', 'MODERN', 'PIONEER', 'STANDARD', 'PEASANT', 'PAUPER'].map(f => (
              <SelectItem key={f} value={f}>{f.charAt(0) + f.slice(1).toLowerCase()}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="audit-power">Power intent</Label>
        <Select
          value={value.powerIntent}
          onValueChange={v => onChange({ ...value, powerIntent: v })}
        >
          <SelectTrigger id="audit-power">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="UNKNOWN">I don&apos;t know / Mixed</SelectItem>
            <SelectItem value="UNPOWERED">Unpowered</SelectItem>
            <SelectItem value="POWERED">Powered</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="audit-size">
          Target cube size <span className="text-muted-foreground font-normal">(inferred from list if blank)</span>
        </Label>
        <Input
          id="audit-size"
          type="number"
          min={1}
          max={2000}
          placeholder="e.g. 360"
          value={value.targetSize ?? ''}
          onChange={e => {
            const n = parseInt(e.target.value, 10);
            onChange({ ...value, targetSize: isNaN(n) ? null : n });
          }}
          className="max-w-[160px]"
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AuditPage() {
  const router = useRouter();
  const [tab, setTab] = useState<'paste' | 'file' | 'url'>('paste');
  const [pasteText, setPasteText] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [options, setOptions] = useState<AuditOptionsValues>({
    format: 'CUSTOM',
    powerIntent: 'UNKNOWN',
    includeBasics: false,
    targetSize: null,
  });

  // Preview query — debounced via enabling only when text is long enough
  const previewEnabled = tab === 'paste' && pasteText.length > 20;
  const previewQuery = trpc.audits.previewImport.useQuery(
    { source: { type: 'PASTE', text: pasteText } },
    { enabled: previewEnabled, staleTime: 5000 },
  );

  const urlPreviewEnabled = tab === 'url' && urlInput.length > 10;
  const urlPreviewQuery = trpc.audits.previewImport.useQuery(
    { source: { type: 'URL', url: urlInput } },
    { enabled: urlPreviewEnabled, staleTime: 5000 },
  );

  const createMutation = trpc.audits.create.useMutation({
    onSuccess: ({ publicId, possessionToken }) => {
      // Store possession token in sessionStorage (HttpOnly cookie set server-side is ideal; client store for now)
      sessionStorage.setItem(`audit_tok_${publicId}`, possessionToken);
      router.push(`/audit/${publicId}`);
    },
    onError: err => setError(err.message),
  });

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (file && file.size > 250_000) {
      setError('File must be under 250 KB.');
      return;
    }
    setUploadFile(file);
    setError(null);
  }, []);

  const handleSubmit = async () => {
    setError(null);

    if (tab === 'paste') {
      if (!pasteText.trim()) { setError('Paste a card list before submitting.'); return; }
      createMutation.mutate({
        source: { type: 'PASTE', text: pasteText },
        options: {
          targetSize: options.targetSize,
          format: options.format as any,
          powerIntent: options.powerIntent as any,
          includeBasics: options.includeBasics,
        },
      });
    } else if (tab === 'url') {
      if (!urlInput.trim()) { setError('Enter a URL before submitting.'); return; }
      createMutation.mutate({
        source: { type: 'URL', url: urlInput },
        options: {
          targetSize: options.targetSize,
          format: options.format as any,
          powerIntent: options.powerIntent as any,
          includeBasics: options.includeBasics,
        },
      });
    } else if (tab === 'file') {
      if (!uploadFile) { setError('Select a file before submitting.'); return; }
      // Read file text and treat as paste for MVP
      const text = await uploadFile.text();
      createMutation.mutate({
        source: { type: 'PASTE', text },
        options: {
          targetSize: options.targetSize,
          format: options.format as any,
          powerIntent: options.powerIntent as any,
          includeBasics: options.includeBasics,
        },
      });
    }
  };

  const preview = previewEnabled ? previewQuery.data : null;
  const urlPreview = urlPreviewEnabled ? urlPreviewQuery.data : null;

  return (
    <div className="container max-w-2xl py-10 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Audit your cube</h1>
        <p className="mt-2 text-muted-foreground">
          Paste or import your card list to get an instant health report — no account required.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Import your list</CardTitle>
          <CardDescription>
            Accepted: plain text, .txt, .csv, or a public Cube Cobra, Moxfield, or Archidekt URL.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Tabs value={tab} onValueChange={v => setTab(v as any)}>
            <TabsList aria-label="Import source">
              <TabsTrigger value="paste">Paste list</TabsTrigger>
              <TabsTrigger value="file">Upload file</TabsTrigger>
              <TabsTrigger value="url">Import URL</TabsTrigger>
            </TabsList>

            <TabsContent value="paste" className="space-y-3 pt-3">
              <Label htmlFor="paste-area">
                Card list <span className="text-muted-foreground font-normal">(one card per line, e.g. &quot;4 Lightning Bolt&quot;)</span>
              </Label>
              <Textarea
                id="paste-area"
                placeholder={'4 Lightning Bolt\n1 Counterspell (LEA)\n...'}
                className="min-h-[200px] font-mono text-sm"
                value={pasteText}
                onChange={e => setPasteText(e.target.value)}
                aria-describedby="paste-hint"
              />
              <p id="paste-hint" className="text-xs text-muted-foreground">
                Supports quantities, set codes, collector numbers, section headings, and double-faced card names.
              </p>
              {preview && <ImportPreview data={preview as PreviewData} />}
            </TabsContent>

            <TabsContent value="file" className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="file-input">
                  Select file <span className="text-muted-foreground font-normal">(.txt or .csv, max 250 KB)</span>
                </Label>
                <Input
                  id="file-input"
                  type="file"
                  accept=".txt,.csv"
                  onChange={handleFileChange}
                  aria-describedby="file-hint"
                />
                <p id="file-hint" className="text-xs text-muted-foreground">
                  Standard text export or CSV with columns: quantity, name, set, collector number.
                </p>
              </div>
              {uploadFile && (
                <p className="text-sm text-muted-foreground">
                  Selected: <span className="font-medium">{uploadFile.name}</span> ({Math.round(uploadFile.size / 1024)} KB)
                </p>
              )}
            </TabsContent>

            <TabsContent value="url" className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="url-input">Public cube or deck URL</Label>
                <Input
                  id="url-input"
                  type="url"
                  placeholder="https://cubecobra.com/cube/overview/..."
                  value={urlInput}
                  onChange={e => setUrlInput(e.target.value)}
                  aria-describedby="url-hint"
                />
                <p id="url-hint" className="text-xs text-muted-foreground">
                  Supported: Cube Cobra, Moxfield, Archidekt. The cube must be publicly visible.
                </p>
              </div>
              {urlPreview && urlPreview.provider && (
                <ImportPreview data={urlPreview as PreviewData} />
              )}
              {urlPreviewEnabled && !urlPreview?.provider && urlInput.length > 10 && (
                <Alert>
                  <AlertDescription>
                    This URL was not recognised as a supported provider. Try Cube Cobra, Moxfield, or Archidekt, or paste your list instead.
                  </AlertDescription>
                </Alert>
              )}
            </TabsContent>
          </Tabs>

          {/* Options */}
          <div className="border-t pt-4 space-y-3">
            <p className="text-sm font-medium">Analysis options</p>
            <OptionsForm value={options} onChange={setOptions} />
          </div>

          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Button
            size="lg"
            className="w-full"
            onClick={handleSubmit}
            disabled={createMutation.isLoading}
            aria-busy={createMutation.isLoading}
          >
            {createMutation.isLoading ? 'Starting audit…' : 'Audit my cube →'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
