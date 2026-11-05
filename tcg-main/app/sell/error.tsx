"use client";

import { SiteError } from "@/components/site-error";

export default function SellError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <SiteError
      error={error}
      reset={reset}
      eyebrow="Seller workspace paused"
      title="Your seller tools missed their draw."
      description="We couldn’t load the seller workspace right now. Retry once to reconnect, or review the seller guide while the service catches up."
      reassurance="Nothing was listed, repriced, or removed by this interruption."
      secondaryHref="/sell/guide"
      secondaryLabel="Open the seller guide"
    />
  );
}
