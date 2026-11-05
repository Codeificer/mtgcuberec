/**
 * Set ingestion processor.
 * Enqueues parsing jobs for every card in the specified set.
 */

import { getMtgDb } from "@repo/mtg-db";

const db = getMtgDb();

interface SetIngestionPayload {
  setCode: string;
}

export async function setIngestionProcessor(
  jobId: string,
  payload: unknown
): Promise<void> {
  const { setCode } = payload as SetIngestionPayload;

  // Find all cards in the set
  const printings = await db.cardPrinting.findMany({
    where: { setCode: setCode.toUpperCase() },
    select: { oracleId: true },
    distinct: ["oracleId"],
  });

  if (printings.length === 0) {
    console.warn(`[SetIngestion] No printings found for set ${setCode}`);
    return;
  }

  // Enqueue a parse job for each unique oracle card in the set
  const jobs = printings.map((p: { oracleId: string }) => ({
    type: "parse_card" as const,
    status: "PENDING" as const,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    payload: { oracle_id: p.oracleId, reason: `set_ingestion:${setCode}` } as any,
    clientId: null as string | null,
  }));

  // Batch insert
  await db.job.createMany({ data: jobs, skipDuplicates: false });

  console.log(`[SetIngestion] Enqueued ${jobs.length} parse jobs for set ${setCode}`);
}
