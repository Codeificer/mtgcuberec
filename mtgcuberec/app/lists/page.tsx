'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function ListsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/admin?tab=lists');
  }, [router]);
  return null;
}
