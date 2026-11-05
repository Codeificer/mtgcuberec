"use client";

/**
 * PostButton / PostForm
 *
 * Submit a POST to a Next.js Route Handler and follow the returned redirect.
 * Using fetch + router.push avoids the Next.js 14 App Router behaviour where
 * a <form action> matching an app route is intercepted as a Server Action.
 *
 * Both components accept the same `action` prop (a Route Handler path) and
 * follow any redirect returned in the response.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";

// ─────────────────────────────────────────────────────────────────────────────
// PostButton
// ─────────────────────────────────────────────────────────────────────────────

export interface PostButtonProps {
  /** Route Handler path, e.g. "/api/sets/sync" */
  action: string;
  /** FormData fields to include in the POST body */
  fields?: Record<string, string>;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
  /** Called before the fetch — return false to cancel */
  onBefore?: () => boolean | Promise<boolean>;
}

export function PostButton({
  action,
  fields,
  children,
  style,
  className,
  onBefore,
}: PostButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    if (onBefore) {
      const ok = await onBefore();
      if (!ok) return;
    }
    setLoading(true);
    try {
      const body = new FormData();
      if (fields) {
        Object.entries(fields).forEach(([k, v]) => body.append(k, v));
      }
      const res = await fetch(action, { method: "POST", body });
      if (res.redirected) {
        router.push(new URL(res.url).pathname + new URL(res.url).search);
      } else if (res.ok) {
        router.refresh();
      } else {
        router.push(`${window.location.pathname}?error=request_failed`);
      }
    } catch (_) {
      router.push(`${window.location.pathname}?error=network_error`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button onClick={handleClick} disabled={loading} style={style} className={className}>
      {loading ? "Working…" : children}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// PostForm
// ─────────────────────────────────────────────────────────────────────────────

export interface PostFormProps {
  /** Route Handler path, e.g. "/api/cards/123/override" */
  action: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}

/**
 * Wraps a `<form>` and intercepts submission to POST via fetch, then follows
 * the redirect. Prevents Next.js Server Action interception.
 */
export function PostForm({ action, children, style, className }: PostFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    try {
      const body = new FormData(e.currentTarget);
      const res = await fetch(action, { method: "POST", body });
      if (res.redirected) {
        router.push(new URL(res.url).pathname + new URL(res.url).search);
      } else if (res.ok) {
        router.refresh();
      } else {
        router.push(`${window.location.pathname}?error=request_failed`);
      }
    } catch (_) {
      router.push(`${window.location.pathname}?error=network_error`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={style} className={className}>
      <fieldset disabled={loading} style={{ border: "none", padding: 0, margin: 0 }}>
        {children}
      </fieldset>
    </form>
  );
}
