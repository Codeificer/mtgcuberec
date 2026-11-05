"use client";

/**
 * CardHoverPreview
 *
 * Wraps any card name in a trigger element. On hover it renders a portal
 * showing the card image (fetched from Scryfall by name) positioned next to
 * the anchor element — the same behaviour used across all MTG apps.
 *
 * Requires zero CSS dependencies; all styles are applied inline so this
 * component works in any React 18+ app regardless of styling strategy.
 */

import { useRef, useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

export interface CardHoverPreviewProps {
  /** Card name passed to Scryfall fuzzy lookup. */
  name: string;
  /** Optional resolved image URL. Falls back to fuzzy Scryfall lookup. */
  imageUrl?: string;
  /** Smaller image used if the primary hover image has not become available yet. */
  fallbackImageUrl?: string;
  /** Stacking order for the image portal. Raise this when the trigger sits inside another portal. */
  previewZIndex?: number;
  /** When provided the trigger renders as an <a> with this href. */
  href?: string;
  /** Inline style forwarded to the anchor / span wrapper. */
  style?: React.CSSProperties;
  /** CSS class names forwarded to the anchor / span wrapper. */
  className?: string;
  /** HTML title attribute forwarded to the wrapper. */
  title?: string;
  /** Custom trigger content. Defaults to rendering `name` as plain text. */
  children?: React.ReactNode;
  /** Trigger element. Use div when the entire block/card should activate the preview. */
  as?: "span" | "div";
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const CARD_W = 240;
const CARD_H = 335; // standard MTG card aspect ratio ≈ 0.714
const GUTTER = 12;

/** Scryfall named card image redirect — no API key required. */
function scryfallImageUrl(name: string, version: "small" | "normal" = "normal"): string {
  return `https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(name)}&format=image&version=${version}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Portal overlay
// ─────────────────────────────────────────────────────────────────────────────

interface PreviewPortalProps {
  name: string;
  imageUrl: string;
  fallbackImageUrl: string;
  anchorRect: DOMRect;
  zIndex: number;
}

function PreviewPortal({ name, imageUrl, fallbackImageUrl, anchorRect, zIndex }: PreviewPortalProps) {
  const [mounted, setMounted] = useState(false);
  const [activeImageUrl, setActiveImageUrl] = useState(imageUrl);
  const [imageUnavailable, setImageUnavailable] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setActiveImageUrl(imageUrl);
    setImageUnavailable(false);
  }, [imageUrl]);

  if (!mounted) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = anchorRect.right + GUTTER;
  if (left + CARD_W > vw - 8) left = anchorRect.left - CARD_W - GUTTER;

  let top = anchorRect.top + anchorRect.height / 2 - CARD_H / 2;
  top = Math.max(8, Math.min(top, vh - CARD_H - 8));

  return createPortal(
    <div
      style={{
        position: "fixed",
        zIndex,
        top,
        left,
        width: CARD_W,
        height: CARD_H,
        pointerEvents: "none",
        borderRadius: "12px",
        overflow: "hidden",
        boxShadow: "0 8px 40px rgba(0,0,0,0.7)",
        border: "1px solid rgba(255,255,255,0.1)",
        background: "#0f172a",
      }}
    >
      {imageUnavailable ? (
        <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", padding: "20px", color: "#94a3b8", fontSize: "12px", textAlign: "center" }}>
          {name}<br />Image unavailable
        </div>
      ) : (
        /* Plain <img> — Scryfall CDN blocks Next.js image optimisation proxy */
        <img // eslint-disable-line @next/next/no-img-element
          src={activeImageUrl}
          alt={name}
          onError={() => {
            if (activeImageUrl !== fallbackImageUrl) {
              setActiveImageUrl(fallbackImageUrl);
            } else {
              setImageUnavailable(true);
            }
          }}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      )}
    </div>,
    document.body,
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main export
// ─────────────────────────────────────────────────────────────────────────────

export function CardHoverPreview({
  name,
  imageUrl: providedImageUrl,
  fallbackImageUrl: providedFallbackImageUrl,
  previewZIndex = 9999,
  href,
  style,
  className,
  title,
  children,
  as = "span",
}: CardHoverPreviewProps) {
  const triggerRef = useRef<HTMLElement | null>(null);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);

  const setTriggerRef = useCallback((node: HTMLElement | null) => {
    triggerRef.current = node;
  }, []);

  const handleMouseEnter = useCallback(() => {
    if (triggerRef.current) {
      setAnchorRect(triggerRef.current.getBoundingClientRect());
    }
  }, []);

  const handleMouseLeave = useCallback(() => {
    setAnchorRect(null);
  }, []);

  const imageUrl = providedImageUrl ?? scryfallImageUrl(name);
  const fallbackImageUrl = providedFallbackImageUrl ?? scryfallImageUrl(name, "small");

  const sharedProps = {
    ref: setTriggerRef,
    onMouseEnter: handleMouseEnter,
    onMouseLeave: handleMouseLeave,
    style,
    className,
    title,
  };

  return (
    <>
      {href ? (
        <a href={href} {...sharedProps}>
          {children ?? name}
        </a>
      ) : as === "div" ? (
        <div {...sharedProps} style={{ ...style, cursor: "default" }}>
          {children ?? name}
        </div>
      ) : (
        <span {...sharedProps} style={{ ...style, cursor: "default" }}>
          {children ?? name}
        </span>
      )}
      {anchorRect && (
        <PreviewPortal
          name={name}
          imageUrl={imageUrl}
          fallbackImageUrl={fallbackImageUrl}
          anchorRect={anchorRect}
          zIndex={previewZIndex}
        />
      )}
    </>
  );
}
