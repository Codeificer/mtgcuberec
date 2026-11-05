'use client';

/**
 * ImportProgressToast — core-rec shim
 * Pulls jobs/dismissJob from ImportJobContext (core-rec context) and
 * passes them as props to the data-agnostic @repo/mtg-ui component.
 */

import { ImportProgressToast as BaseImportProgressToast } from '@repo/mtg-ui';
export type { ImportProgressToastProps, ImportJob, ImportJobPhase } from '@repo/mtg-ui';

import { useImportJobs } from '@/lib/import-job-context';

export function ImportProgressToast() {
  const { jobs, dismissJob } = useImportJobs();

  return <BaseImportProgressToast jobs={jobs} dismissJob={dismissJob} />;
}
