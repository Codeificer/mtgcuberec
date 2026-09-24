'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

/**
 * Interactions have been merged into the unified Lists system.
 * Redirect /interactions/[id] → /lists/[id].
 */
export default function InteractionRedirectPage() {
  const { id } = useParams() as { id: string };
  const router = useRouter();

  useEffect(() => {
    router.replace(`/lists/${id}`);
  }, [id, router]);

  return null;
}
