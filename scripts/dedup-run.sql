-- dedup-run.sql  (v3 — temp table anti-join, batched delete)
SET work_mem = '512MB';

-- Step 1: Materialize one keeper ID per canonical pair
CREATE TEMP TABLE pair_job_keepers AS
SELECT MIN(id) AS keep_id
FROM jobs
WHERE type = 'analyze_pair'
  AND status = 'PENDING'
GROUP BY
  LEAST(payload->>'card_a_oracle_id',    payload->>'card_b_oracle_id'),
  GREATEST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id');

\echo 'Keeper table created'

CREATE INDEX ON pair_job_keepers (keep_id);
ANALYZE pair_job_keepers;

\echo 'Index done — starting batched delete'

-- Step 2: Batched delete — 100k rows at a time to stay within memory
-- Each iteration deletes PENDING analyze_pair jobs whose id is NOT a keeper.
-- We loop until nothing is left to delete.
DO $$
DECLARE
  deleted integer;
  total   integer := 0;
  batch   integer := 100000;
BEGIN
  LOOP
    DELETE FROM jobs
    WHERE id IN (
      SELECT j.id
      FROM jobs j
      LEFT JOIN pair_job_keepers k ON k.keep_id = j.id
      WHERE j.type = 'analyze_pair'
        AND j.status = 'PENDING'
        AND k.keep_id IS NULL   -- not a keeper
      LIMIT batch
    );

    GET DIAGNOSTICS deleted = ROW_COUNT;
    total := total + deleted;
    RAISE NOTICE 'Deleted % rows this batch (total: %)', deleted, total;

    EXIT WHEN deleted = 0;
  END LOOP;

  RAISE NOTICE 'Done. Total duplicates removed: %', total;
END $$;

DROP TABLE pair_job_keepers;

-- Final tally
SELECT status, COUNT(*) FROM jobs WHERE type = 'analyze_pair' GROUP BY status ORDER BY status;
