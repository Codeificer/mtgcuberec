'use client';

/**
 * useReferralTracker
 *
 * Call this hook once on a cube page.  On mount it reads `document.referrer`
 * and, if it is an external URL, posts it to /api/referral so the server can
 * record the inbound link.
 *
 * The request is intentionally fire-and-forget: we never surface errors to
 * the user and we only send once per page load (using a ref guard).
 */

import { useEffect, useRef } from 'react';

export function useReferralTracker(cubeId: string) {
  const sentRef = useRef(false);

  useEffect(() => {
    // Only fire once per mount
    if (sentRef.current) return;

    const referrer = document.referrer;
    if (!referrer) return;

    // Skip empty or same-origin referrers (browser may supply them)
    try {
      const refOrigin = new URL(referrer).origin;
      if (refOrigin === window.location.origin) return;
    } catch {
      return;
    }

    sentRef.current = true;

    fetch('/api/referral', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cubeId,
        referrerUrl: referrer,
        siteOrigin:  window.location.origin,
      }),
    }).catch(() => {
      // Silently ignore — tracking failure must never break the page
    });
  }, [cubeId]);
}
