'use client';

/**
 * ReportCubeModal — core-rec wrapper
 * Wires trpc.cubeReports.submit to the data-agnostic @repo/mtg-ui component.
 */

import { ReportCubeModal as BaseReportCubeModal } from '@repo/mtg-ui';
export type { ReportCubeModalProps } from '@repo/mtg-ui';

import { trpc } from '@/lib/trpc/client';
import { useToast } from '@/hooks/use-toast';

interface ReportCubeModalProps {
  cubeId: string;
  cubeName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReportCubeModal({ cubeId, cubeName, open, onOpenChange }: ReportCubeModalProps) {
  const { toast } = useToast();

  const submit = trpc.cubeReports.submit.useMutation({
    onError: (err) => {
      if (!err.message.includes('already reported')) {
        toast({ title: 'Error submitting report', description: err.message, variant: 'destructive' });
      }
    },
  });

  return (
    <BaseReportCubeModal
      cubeName={cubeName}
      open={open}
      onOpenChange={onOpenChange}
      onSubmit={async (reason) => {
        const result = await submit.mutateAsync({ cubeId, reason });
        return { autoHidden: result.autoHidden };
      }}
    />
  );
}
