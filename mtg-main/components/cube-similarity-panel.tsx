'use client';

/**
 * CubeSimilarityPanel — core-rec wrapper
 * Wires trpc.cubes.getSimilar to the data-agnostic @repo/mtg-ui component.
 */

import { CubeSimilarityPanel as BaseCubeSimilarityPanel } from '@repo/mtg-ui';
export type { CubeSimilarityPanelProps, CubeSimilarityData, SimilarCube } from '@repo/mtg-ui';

import { trpc } from '@/lib/trpc/client';

interface CubeSimilarityPanelProps {
  cubeId: string;
}

export function CubeSimilarityPanel({ cubeId }: CubeSimilarityPanelProps) {
  const { data, isLoading } = trpc.cubes.getSimilar.useQuery(
    { cubeId },
    {
      staleTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
    },
  );

  return <BaseCubeSimilarityPanel data={data as any} isLoading={isLoading} />;
}
