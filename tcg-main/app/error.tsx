"use client";

import { SiteError } from "@/components/site-error";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <SiteError error={error} reset={reset} />;
}
