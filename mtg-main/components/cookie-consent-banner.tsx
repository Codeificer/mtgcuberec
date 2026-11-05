'use client';

import Link from 'next/link';
import Script from 'next/script';
import { useEffect, useState } from 'react';
import type { ConsentPreferences } from '@repo/cookie-consent';
import {
  ConsentManager,
  ConsentSettingsButton,
  type ConsentSettingsButtonProps,
} from '@repo/cookie-consent/react';
import { MTG_CONSENT_EVENT, mtgConsentConfig, readMtgConsent } from '@/lib/cookie-consent';

function ConsentControlledUmami({ src, websiteId }: { src?: string; websiteId?: string }) {
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    setAllowed(readMtgConsent().preferences.analytics);
    const handleConsent = (event: Event) => {
      setAllowed((event as CustomEvent<ConsentPreferences>).detail?.analytics === true);
    };
    window.addEventListener(MTG_CONSENT_EVENT, handleConsent);
    return () => window.removeEventListener(MTG_CONSENT_EVENT, handleConsent);
  }, []);

  if (!src || !websiteId || !allowed) return null;
  return <Script defer src={src} data-website-id={websiteId} strategy="afterInteractive" />;
}

export function CookieConsentBanner({
  umamiUrl,
  umamiWebsiteId,
}: {
  umamiUrl?: string;
  umamiWebsiteId?: string;
}) {
  return (
    <>
      <ConsentControlledUmami src={umamiUrl} websiteId={umamiWebsiteId} />
      <ConsentManager
        config={mtgConsentConfig}
        onSaved={(saved, previous) => {
          if (previous.analytics !== saved.analytics) window.location.reload();
        }}
      >
        {({ preferences, setPreferences, visible, showDetails, setShowDetails, save }) =>
          visible ? (
            <section
              className="fixed inset-x-0 bottom-0 z-[1000] bg-black/35 p-2 backdrop-blur-sm sm:p-4"
              role="dialog"
              aria-modal="false"
              aria-labelledby="mtg-cookie-title"
              aria-describedby="mtg-cookie-description"
            >
              <div
                className="mx-auto max-h-[calc(100vh-1rem)] max-w-6xl overflow-y-auto rounded-2xl border p-5 shadow-2xl sm:p-7"
                style={{
                  color: 'var(--cr-foreground)',
                  backgroundColor: 'var(--cr-background)',
                  borderColor: 'var(--cr-border)',
                }}
              >
                <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-primary">
                  Privacy choices
                </p>
                <h2 id="mtg-cookie-title" className="text-xl font-bold sm:text-2xl">
                  You choose what this browser remembers
                </h2>
                <p
                  id="mtg-cookie-description"
                  className="mt-2 max-w-3xl text-sm leading-6"
                  style={{ color: 'var(--cr-foreground-muted)' }}
                >
                  MTGCubeRec uses necessary cookies and storage for requested services. Optional
                  settings, traffic analytics, and browser monitoring stay off unless you opt in.
                  Read the{' '}
                  <Link className="font-semibold underline" href="/privacy">
                    privacy and storage notice
                  </Link>
                  .
                </p>

                {showDetails && (
                  <div className="mt-5 grid gap-2 md:grid-cols-2" aria-label="Cookie categories">
                    {mtgConsentConfig.categories.map((category) => {
                      const count = mtgConsentConfig.technologies.filter(
                        (technology) => technology.category === category.key
                      ).length;
                      const gpcBlocked = category.key === 'marketing' && preferences.gpc;
                      return (
                        <label
                          className="flex items-center justify-between gap-4 rounded-xl border p-3"
                          style={{ borderColor: 'var(--cr-border)' }}
                          key={category.key}
                        >
                          <span>
                            <strong className="block text-sm">{category.title}</strong>
                            <small
                              className="mt-1 block text-xs leading-5"
                              style={{ color: 'var(--cr-foreground-muted)' }}
                            >
                              {category.description} {count > 0 && `(${count} declared)`}
                              {gpcBlocked &&
                                " Your browser's Global Privacy Control keeps this off."}
                            </small>
                          </span>
                          <input
                            className="h-5 w-5 shrink-0 accent-primary"
                            type="checkbox"
                            checked={preferences[category.key]}
                            disabled={category.required || gpcBlocked}
                            onChange={(event) =>
                              setPreferences((current) => ({
                                ...current,
                                [category.key]: event.target.checked,
                              }))
                            }
                          />
                        </label>
                      );
                    })}
                  </div>
                )}

                <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <button
                    className="min-h-11 min-w-40 rounded-md bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
                    type="button"
                    onClick={() =>
                      save({ functional: false, analytics: false, marketing: false }, 'reject-all')
                    }
                  >
                    Reject optional
                  </button>
                  <button
                    className="min-h-11 min-w-40 rounded-md bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
                    type="button"
                    onClick={() =>
                      save({ functional: true, analytics: true, marketing: true }, 'accept-all')
                    }
                  >
                    Accept all
                  </button>
                  {showDetails ? (
                    <button
                      className="min-h-11 min-w-40 rounded-md border px-5 py-2 text-sm font-bold"
                      style={{ borderColor: 'var(--cr-border)' }}
                      type="button"
                      onClick={() =>
                        save(
                          {
                            functional: preferences.functional,
                            analytics: preferences.analytics,
                            marketing: preferences.marketing,
                          },
                          'custom'
                        )
                      }
                    >
                      Save choices
                    </button>
                  ) : (
                    <button
                      className="min-h-11 min-w-40 rounded-md border px-5 py-2 text-sm font-bold"
                      style={{ borderColor: 'var(--cr-border)' }}
                      type="button"
                      onClick={() => setShowDetails(true)}
                    >
                      Manage choices
                    </button>
                  )}
                </div>
              </div>
            </section>
          ) : null
        }
      </ConsentManager>
    </>
  );
}

export function CookieSettingsButton({
  className = 'text-xs underline underline-offset-2 transition-colors',
  children = 'Cookie settings',
  style,
  ...props
}: Omit<ConsentSettingsButtonProps, 'config'>) {
  return (
    <ConsentSettingsButton
      {...props}
      config={mtgConsentConfig}
      className={className}
      style={{ color: 'var(--cr-foreground-muted)', ...style }}
    >
      {children}
    </ConsentSettingsButton>
  );
}
