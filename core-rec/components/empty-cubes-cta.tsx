'use client';

import Link from 'next/link';
import { Boxes, LogIn, Plus, Sparkles } from 'lucide-react';

interface EmptyCubesCTAProps {
  /** When true the user is authenticated but has no cubes yet */
  isLoggedIn: boolean;
}

/**
 * EmptyCubesCTA — shown on the homepage when the visitor either isn't
 * logged in or has no cubes yet.  Nudges them toward account creation
 * or building their first cube.
 *
 * Uses the same --cr-cta-* tokens as CreateCubeCTA so the look stays
 * consistent across light and dark mode without extra CSS.
 */
export function EmptyCubesCTA({ isLoggedIn }: EmptyCubesCTAProps) {
  const href = isLoggedIn ? '/cubes/create' : '/auth/signin';

  return (
    <section className="py-6">
      <div
        className="relative flex flex-col items-center gap-6 overflow-hidden px-8 py-10 text-center md:flex-row md:items-center md:gap-10 md:px-12 md:text-left"
        style={{
          background: 'var(--cr-cta-background)',
          border: '1.5px solid var(--cr-cta-border)',
          borderRadius: 'var(--cr-cta-radius)',
          boxShadow: 'var(--cr-cta-shadow)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
      >
        {/* Decorative icon cluster */}
        <div
          className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full"
          style={{
            backgroundColor: 'var(--cr-cta-icon-bg)',
            color: 'var(--cr-cta-icon-color)',
            boxShadow:
              '0 0 0 10px color-mix(in srgb, var(--cr-cta-icon-color) 8%, transparent)',
          }}
        >
          <Boxes className="h-10 w-10" strokeWidth={1.5} aria-hidden="true" />
        </div>

        {/* Copy */}
        <div className="flex flex-1 flex-col gap-1.5 md:items-start">
          <p
            className="text-xl font-bold leading-snug"
            style={{ color: 'var(--cr-cta-foreground)' }}
          >
            {isLoggedIn
              ? 'Build your first cube'
              : 'Create a free account to get started'}
          </p>
          <p
            className="text-sm leading-relaxed"
            style={{ color: 'var(--cr-cta-muted)', maxWidth: '520px' }}
          >
            {isLoggedIn
              ? 'Import a list, start from scratch, or clone a community cube — then draft, track, and share it with your playgroup.'
              : 'Build and manage your cubes, draft with your playgroup, track card performance, and discover the best of the Magic: The Gathering cube community.'}
          </p>

          {/* Feature pills — visible on sign-up prompt only */}
          {!isLoggedIn && (
            <div className="mt-2 flex flex-wrap gap-2">
              {['Build cubes', 'Track drafts', 'Get recommendations', 'Join the community'].map(
                (feat) => (
                  <span
                    key={feat}
                    className="flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                    style={{
                      backgroundColor:
                        'color-mix(in srgb, var(--cr-cta-icon-color) 12%, transparent)',
                      color: 'var(--cr-cta-icon-color)',
                    }}
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    {feat}
                  </span>
                ),
              )}
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row md:flex-col">
          <Link
            href={href}
            className="flex items-center justify-center gap-2 rounded-cr-md px-5 py-2.5 text-sm font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--cr-cta-button-bg)',
              color: 'var(--cr-cta-button-fg)',
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLAnchorElement).style.backgroundColor =
                'var(--cr-primary-hover)';
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLAnchorElement).style.backgroundColor =
                'var(--cr-cta-button-bg)';
            }}
          >
            {isLoggedIn ? (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create a Cube
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Sign up free
              </>
            )}
          </Link>

          {!isLoggedIn && (
            <Link
              href="/cubes"
              className="flex items-center justify-center gap-1.5 rounded-cr-md px-5 py-2.5 text-sm font-medium transition-colors"
              style={{
                border: '1.5px solid var(--cr-cta-border)',
                color: 'var(--cr-cta-foreground)',
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLAnchorElement).style.opacity = '0.8';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLAnchorElement).style.opacity = '1';
              }}
            >
              Explore cubes →
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
