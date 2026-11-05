#!/bin/bash
# dedup-batched.sh — delete duplicate analyze_pair PENDING jobs in small batches
# Runs entirely inside the postgres container to avoid timeouts.
# Usage: bash scripts/dedup-batched.sh

DB_ARGS="-U mtg -d mtg_analysis"
PSQL="psql $DB_ARGS"
BATCH=50000   # rows deleted per iteration

echo "=== Dedup analyze_pair PENDING jobs ==="
echo "Start: $(docker exec mtg-postgres date)"

# Batched delete: each iteration removes up to BATCH duplicate rows.
# We identify duplicates by finding ids that are NOT the MIN id for their
# canonical pair, then delete BATCH of them at a time.
# Repeat until 0 rows deleted.

TOTAL_DELETED=0
ROUND=0

while true; do
  ROUND=$((ROUND + 1))

  DELETED=$(docker exec mtg-postgres psql $DB_ARGS -tAc "
    WITH dupes AS (
      SELECT id
      FROM (
        SELECT id,
               ROW_NUMBER() OVER (
                 PARTITION BY
                   LEAST(payload->>'card_a_oracle_id',    payload->>'card_b_oracle_id'),
                   GREATEST(payload->>'card_a_oracle_id', payload->>'card_b_oracle_id')
                 ORDER BY id
               ) AS rn
        FROM jobs
        WHERE type = 'analyze_pair'
          AND status = 'PENDING'
        LIMIT $((BATCH * 10))   -- scan a window, pick dupes within it
      ) sub
      WHERE rn > 1
      LIMIT $BATCH
    )
    DELETE FROM jobs WHERE id IN (SELECT id FROM dupes);
  " 2>&1)

  # psql returns "DELETE N" — extract the number
  N=$(echo "$DELETED" | grep -oE '[0-9]+' | tail -1)
  N=${N:-0}

  TOTAL_DELETED=$((TOTAL_DELETED + N))
  echo "Round $ROUND: deleted $N (total so far: $TOTAL_DELETED)"

  if [ "$N" -eq "0" ]; then
    echo "No more duplicates found. Done."
    break
  fi
done

echo "=== Finished. Total deleted: $TOTAL_DELETED ==="
echo "End: $(docker exec mtg-postgres date)"

# Final count
echo ""
docker exec mtg-postgres psql $DB_ARGS -c "
SELECT status, COUNT(*) FROM jobs WHERE type='analyze_pair' GROUP BY status ORDER BY status;
"
