#!/usr/bin/env bash
export PATH="/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

LOG="$SCRIPT_DIR/mtg-job-stats.log"
STATE="$SCRIPT_DIR/mtg-job-stats.prev"

# Get current counts in machine-readable format.
# We pipe a heredoc into psql so all statements share one connection (required for the
# READ UNCOMMITTED transaction to cover the SELECT). The \pset commands suppress all
# output except data rows; \o /dev/null mutes the SET/BEGIN/COMMIT command tags.
CURRENT=$(docker exec -i mtgcuberec-mtg-postgres \
  psql -U mtg -d mtg_analysis -q \
  << 'EOF'
\pset format unaligned
\pset fieldsep |
\pset tuples_only on
\pset pager off
\o /dev/null
SET statement_timeout = '15s';
BEGIN TRANSACTION ISOLATION LEVEL READ UNCOMMITTED READ ONLY;
\o
SELECT type, status, COUNT(*) FROM jobs GROUP BY type, status ORDER BY type, status;
\o /dev/null
COMMIT;
EOF
)

# Stop if the database query failed
if [[ $? -ne 0 ]]; then
    echo "$(date '+%Y-%m-%d %H:%M:%S %Z') ERROR: Failed to query job stats" >> "$LOG"
    exit 1
fi

{
    echo
    echo "============================================================"
    echo "Timestamp: $(date '+%Y-%m-%d %H:%M:%S %Z')"
    echo "============================================================"

    printf "%-25s %-20s %10s %10s\n" \
        "TYPE" "STATUS" "COUNT" "CHANGE"

    printf "%-25s %-20s %10s %10s\n" \
        "----" "------" "-----" "------"

    while IFS='|' read -r type status count; do
        change="new"

        if [[ -f "$STATE" ]]; then
            old=$(awk -F'|' \
                -v t="$type" \
                -v s="$status" \
                '$1 == t && $2 == s { print $3 }' \
                "$STATE")

            if [[ -n "$old" ]]; then
                diff=$((count - old))
                change=$(printf "%+d" "$diff")
            else
                # Row is new this snapshot — treat prior count as 0
                change=$(printf "%+d" "$count")
            fi
        fi

        printf "%-25s %-20s %10d %10s\n" \
            "$type" "$status" "$count" "$change"

    done <<< "$CURRENT"

    # Emit rows that existed last snapshot but are absent now (count dropped to 0 / status gone)
    if [[ -f "$STATE" ]]; then
        while IFS='|' read -r type status old_count; do
            if ! grep -qE "^${type}\|${status}\|" <<< "$CURRENT"; then
                printf "%-25s %-20s %10d %10s\n" \
                    "$type" "$status" 0 "$(printf '%+d' "$((0 - old_count))")"
            fi
        done < "$STATE"
    fi

    echo
} >> "$LOG"

# Save this snapshot for comparison on the next run
printf '%s\n' "$CURRENT" > "$STATE"
