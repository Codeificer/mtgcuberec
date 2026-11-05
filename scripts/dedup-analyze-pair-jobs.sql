-- dedup-analyze-pair-jobs.sql
-- Run this ONCE against the MTG analysis DB to:
--   1. Delete duplicate PENDING analyze_pair jobs (keep one per canonical pair)
--   2. Delete PENDING analyze_pair jobs where a PairAnalysis already exists
--   3. Add a unique expression index so duplicates can never re-accumulate
--
-- Safe to run while the worker is running: DELETE + CREATE INDEX CONCURRENTLY
-- do not lock out reads or writes for long.
--
-- Run with:
--   psql "$DATABASE_URL" -f scripts/dedup-analyze-pair-jobs.sql

BEGIN;

-- ── Step 1: Delete PENDING analyze_pair jobs that are already fully analyzed ──
DELETE FROM jobs
WHERE type = 'analyze_pair'
  AND status = 'PENDING'
  AND EXISTS (
    SELECT 1 FROM pair_analyses pa
    WHERE pa."cardAOracleId" = LEAST(
      payload->>'card_a_oracle_id',
      payload->>'card_b_oracle_id'
    )
    AND pa."cardBOracleId" = GREATEST(
      payload->>'card_a_oracle_id',
      payload->>'card_b_oracle_id'
    )
  );

-- Report count removed in step 1 (informational — check psql output)
-- DELETE N  <- psql prints this automatically

-- ── Step 2: De-duplicate remaining PENDING jobs (keep the oldest per pair) ───
-- Within PENDING jobs, keep only the minimum id (oldest cuid ≈ oldest inserted)
DELETE FROM jobs
WHERE type = 'analyze_pair'
  AND status = 'PENDING'
  AND id NOT IN (
    SELECT MIN(id)
    FROM jobs
    WHERE type = 'analyze_pair'
      AND status = 'PENDING'
    GROUP BY
      LEAST(payload->>'card_a_oracle_id',    payload->>'card_b_oracle_id'),
      GREATEST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id')
  );

COMMIT;

-- ── Step 3: Add a partial unique index to prevent future duplicates ───────────
-- This is outside the transaction because CREATE INDEX CONCURRENTLY cannot run
-- inside one. Re-run the block above first, then run this separately if needed.
--
-- The index enforces: for any two oracle IDs (in canonical order) there can be
-- at most one PENDING or RUNNING analyze_pair job at a time.
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS
  jobs_analyze_pair_canonical_unique
ON jobs (
  LEAST(payload->>'card_a_oracle_id',    payload->>'card_b_oracle_id'),
  GREATEST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id')
)
WHERE type = 'analyze_pair'
  AND status IN ('PENDING', 'RUNNING');
