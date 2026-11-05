'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { MTG_CONSENT_EVENT, isMtgCategoryAllowed } from '@/lib/cookie-consent';

export interface SessionEvent {
  type: 'navigation' | 'error' | 'click' | 'custom';
  path: string;
  detail?: string;
  timestamp: string;
}

export interface SessionSnapshot {
  sessionId: string;
  startedAt: string;
  events: SessionEvent[];
  userAgent: string;
  viewport: string;
  locale: string;
  timezone: string;
  referrer: string;
}

const MAX_EVENTS = 50;
const SESSION_KEY = 'cuberec_session_debug';

function generateSessionId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function getOrCreateSession(): SessionSnapshot {
  if (typeof window === 'undefined') {
    return {
      sessionId: generateSessionId(),
      startedAt: new Date().toISOString(),
      events: [],
      userAgent: '',
      viewport: '',
      locale: '',
      timezone: '',
      referrer: '',
    };
  }

  const stored = sessionStorage.getItem(SESSION_KEY);
  if (stored) {
    try {
      return JSON.parse(stored) as SessionSnapshot;
    } catch {
      // corrupted — fall through to create fresh
    }
  }

  const fresh: SessionSnapshot = {
    sessionId: generateSessionId(),
    startedAt: new Date().toISOString(),
    events: [],
    userAgent: navigator.userAgent,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    locale: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    referrer: document.referrer,
  };

  sessionStorage.setItem(SESSION_KEY, JSON.stringify(fresh));
  return fresh;
}

function persistSession(snapshot: SessionSnapshot) {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(snapshot));
  }
}

/** Push an event into the rolling window, keeping the latest MAX_EVENTS entries. */
function appendEvent(snapshot: SessionSnapshot, event: SessionEvent): SessionSnapshot {
  const events = [...snapshot.events, event].slice(-MAX_EVENTS);
  return { ...snapshot, events };
}

// Module-level ref so every component shares the same snapshot.
let _snapshot: SessionSnapshot | null = null;

function getSnapshot(): SessionSnapshot {
  if (!_snapshot) {
    _snapshot = getOrCreateSession();
  }
  return _snapshot;
}

function trackEvent(event: Omit<SessionEvent, 'timestamp'>) {
  _snapshot = appendEvent(getSnapshot(), { ...event, timestamp: new Date().toISOString() });
  persistSession(_snapshot);
}

/** Returns the current session snapshot for embedding in bug reports. */
export function getSessionSnapshot(): SessionSnapshot {
  if (!isMtgCategoryAllowed('functional')) {
    return {
      sessionId: '',
      startedAt: new Date().toISOString(),
      events: [],
      userAgent: '',
      viewport: '',
      locale: '',
      timezone: '',
      referrer: '',
    };
  }
  return getSnapshot();
}

/** React hook that tracks page navigations automatically. */
export function useSessionTracker() {
  const pathname = usePathname();
  const prevPath = useRef<string | null>(null);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    setAllowed(isMtgCategoryAllowed('functional'));
    const handleConsent = (event: Event) => {
      const nextAllowed =
        (event as CustomEvent<{ functional?: boolean }>).detail?.functional === true;
      setAllowed(nextAllowed);
      if (!nextAllowed) {
        _snapshot = null;
        try {
          sessionStorage.removeItem(SESSION_KEY);
        } catch {}
      }
    };
    window.addEventListener(MTG_CONSENT_EVENT, handleConsent);
    return () => window.removeEventListener(MTG_CONSENT_EVENT, handleConsent);
  }, []);

  // Track navigation changes
  useEffect(() => {
    if (!allowed) return;
    if (prevPath.current !== pathname) {
      trackEvent({ type: 'navigation', path: pathname });
      prevPath.current = pathname;
    }
  }, [allowed, pathname]);

  // Track unhandled JS errors
  useEffect(() => {
    if (!allowed) return;
    const handler = (e: ErrorEvent) => {
      trackEvent({
        type: 'error',
        path: pathname,
        detail: `${e.message} (${e.filename}:${e.lineno})`,
      });
    };
    window.addEventListener('error', handler);
    return () => window.removeEventListener('error', handler);
  }, [allowed, pathname]);

  const track = useCallback(
    (detail: string) => {
      if (allowed) trackEvent({ type: 'custom', path: pathname, detail });
    },
    [allowed, pathname]
  );

  return { track };
}
