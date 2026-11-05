'use client';

/**
 * AdUnit / AdSlot — ad rendering components.
 *
 * AdUnit renders a single ad. AdSlot renders a list of ads for a named slot.
 * Both are data-agnostic: the caller provides ad data (from tRPC, fetch, etc.).
 */

import { useEffect, useRef } from 'react';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface AdUnitData {
  id: string;
  name: string;
  adType: string;
  adClient?: string | null;
  adSlot?: string | null;
  adFormat?: string | null;
  imageUrl?: string | null;
  linkUrl?: string | null;
  altText?: string | null;
  customHtml?: string | null;
  isActive: boolean;
}

// ── AdUnit ────────────────────────────────────────────────────────────────────

export interface AdUnitProps {
  ad: AdUnitData;
  className?: string;
}

function AdSenseUnit({ ad, className }: AdUnitProps) {
  const pushed = useRef(false);
  useEffect(() => {
    if (pushed.current) return;
    pushed.current = true;
    try {
      // @ts-expect-error adsbygoogle is injected by the AdSense script
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // AdSense not loaded — silently ignore
    }
  }, []);
  if (!ad.adClient || !ad.adSlot) return null;
  return (
    <div className={className}>
      <ins className="adsbygoogle" style={{ display: 'block' }}
        data-ad-client={ad.adClient} data-ad-slot={ad.adSlot}
        data-ad-format={ad.adFormat ?? 'auto'} data-full-width-responsive="true" />
    </div>
  );
}

function CustomImageUnit({ ad, className }: AdUnitProps) {
  if (!ad.imageUrl) return null;
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={ad.imageUrl} alt={ad.altText ?? ad.name} className="h-auto w-full" loading="lazy" />
  );
  return (
    <div className={className}>
      {ad.linkUrl ? <a href={ad.linkUrl} target="_blank" rel="noopener noreferrer sponsored">{img}</a> : img}
    </div>
  );
}

function CustomHtmlUnit({ ad, className }: AdUnitProps) {
  if (!ad.customHtml) return null;
  return (
    <div className={className}
      // Admin-controlled content — intentionally rendered as HTML
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: ad.customHtml }} />
  );
}

export function AdUnit({ ad, className }: AdUnitProps) {
  if (!ad.isActive) return null;
  switch (ad.adType) {
    case 'adsense':      return <AdSenseUnit ad={ad} className={className} />;
    case 'custom_image': return <CustomImageUnit ad={ad} className={className} />;
    case 'custom_html':  return <CustomHtmlUnit ad={ad} className={className} />;
    default: return null;
  }
}

// ── AdSlot ────────────────────────────────────────────────────────────────────

export interface AdSlotProps {
  ads: AdUnitData[] | null | undefined;
  className?: string;
  adClassName?: string;
}

export function AdSlot({ ads, className, adClassName }: AdSlotProps) {
  if (!ads || ads.length === 0) return null;
  return (
    <div className={className}>
      {ads.map((ad) => <AdUnit key={ad.id} ad={ad} className={adClassName} />)}
    </div>
  );
}
