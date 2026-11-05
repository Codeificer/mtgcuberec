'use client';

import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { AppearanceEditorInline } from '@/components/appearance-editor';

export default function AppearancePage() {
  return (
    <div className="container max-w-3xl py-8" style={{ color: 'var(--cr-foreground)' }}>
      {/* Header */}
      <div className="mb-8">
        <Link
          href="/settings"
          className="mb-4 inline-flex items-center gap-1.5 text-sm transition-colors"
          style={{ color: 'var(--cr-foreground-muted)' }}
          onFocus={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--cr-foreground)')}
          onBlur={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--cr-foreground-muted)')}
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Settings
        </Link>
        <h1 className="mb-1 text-2xl font-bold" style={{ color: 'var(--cr-foreground)' }}>
          Appearance
        </h1>
        <p className="text-sm" style={{ color: 'var(--cr-foreground-muted)' }}>
          Customize colors, shapes, and typography. Changes preview immediately.
        </p>
      </div>

      <AppearanceEditorInline />
    </div>
  );
}
