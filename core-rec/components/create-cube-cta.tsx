'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';

interface CreateCubeCTAProps {
  /** href to navigate to when the button is pressed */
  href: string;
  /**
   * Optional description under the heading.
   * Defaults to "Build and customize a new cube." if omitted.
   */
  description?: string;
}

/**
 * CreateCubeCTA — the elevated call-to-action card displayed in the
 * dashboard hero.  Reusable anywhere on the page.
 *
 * All colors come from --cr-cta-* CSS tokens; light/dark mode is handled
 * automatically by the token values defined in globals.css.
 */
export function CreateCubeCTA({
  href,
  description = 'Build and customize a new cube.',
}: CreateCubeCTAProps) {
  return (
    <div
      className="group relative flex w-full flex-col items-center gap-5 p-7 text-center md:w-auto"
      style={{
        background: 'var(--cr-cta-background)',
        border: '1.5px solid var(--cr-cta-border)',
        borderRadius: 'var(--cr-cta-radius)',
        boxShadow: 'var(--cr-cta-shadow)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        transition: 'transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease',
        minWidth: '260px',
        maxWidth: '320px',
        minHeight: '220px',
      }}
      /* Card-level hover lift — motion-safe only */
      onMouseEnter={(e) => {
        if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
          (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)';
        }
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)';
      }}
    >
      {/* Large circular icon */}
      <div
        className="flex h-16 w-16 items-center justify-center rounded-full"
        style={{
          backgroundColor: 'var(--cr-cta-icon-bg)',
          color: 'var(--cr-cta-icon-color)',
          boxShadow: '0 0 0 8px color-mix(in srgb, var(--cr-cta-icon-color) 10%, transparent)',
          transition: 'transform 180ms ease',
        }}
      >
        <Plus className="h-8 w-8" strokeWidth={2.5} aria-hidden="true" />
      </div>

      {/* Heading */}
      <div className="space-y-1.5">
        <p
          className="text-lg font-bold leading-snug"
          style={{ color: 'var(--cr-cta-foreground)' }}
        >
          Create a Cube
        </p>
        <p
          className="text-sm leading-relaxed"
          style={{ color: 'var(--cr-cta-muted)' }}
        >
          {description}
        </p>
      </div>

      {/* CTA button — full width, primary accent */}
      <Link
        href={href}
        className="focus-cr mt-auto block w-full rounded-cr-md px-4 py-2.5 text-center text-sm font-semibold transition-colors"
        style={{
          backgroundColor: 'var(--cr-cta-button-bg)',
          color: 'var(--cr-cta-button-fg)',
        }}
        /* Inline hover handled via CSS custom property fallback not possible cleanly;
           use onMouse events to avoid duplicating tokens */
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLAnchorElement).style.backgroundColor = 'var(--cr-primary-hover)';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLAnchorElement).style.backgroundColor = 'var(--cr-cta-button-bg)';
        }}
      >
        Create Cube →
      </Link>
    </div>
  );
}
