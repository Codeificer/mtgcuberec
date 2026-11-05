'use client';

/**
 * CubeReferralsPanel — core-rec wrapper
 * Wires trpc.referrals.getForCube to the data-agnostic @repo/mtg-ui component.
 */

import { CubeReferralsPanel as BaseCubeReferralsPanel } from '@repo/mtg-ui';
export type { CubeReferralsPanelProps, CubeReferral } from '@repo/mtg-ui';

import { trpc } from '@/lib/trpc/client';

interface CubeReferralsPanelProps {
  cubeId: string;
}

export function CubeReferralsPanel({ cubeId }: CubeReferralsPanelProps) {
  const { data: referrals, isLoading } = trpc.referrals.getForCube.useQuery(
    { cubeId, limit: 8 },
    {
      refetchInterval: 5 * 60 * 1000,
      staleTime: 2 * 60 * 1000,
    },
  );

  return <BaseCubeReferralsPanel referrals={referrals as any} isLoading={isLoading} />;
}
