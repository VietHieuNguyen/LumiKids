#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
out=gameplay-metrics/gameplay.prom
tmp=$(mktemp "$out.XXXXXX")
trap 'rm -f "$tmp"' EXIT
cat > "$tmp" <<'METRICS'
# HELP lumikids_game_completed_7d Completed sessions over seven days.
# TYPE lumikids_game_completed_7d gauge
# HELP lumikids_game_abandoned_7d Abandoned sessions over seven days.
# TYPE lumikids_game_abandoned_7d gauge
# HELP lumikids_game_median_active_seconds_7d Median active seconds in complete sessions over seven days.
# TYPE lumikids_game_median_active_seconds_7d gauge
# HELP lumikids_game_snapshot_timestamp_seconds Last successful gameplay export.
# TYPE lumikids_game_snapshot_timestamp_seconds gauge
METRICS
docker exec -i "${GAMEPLAY_POSTGRES_CONTAINER:-lumikids-prod-postgres-1}" \
  sh -ec 'exec psql -XqAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < gameplay.sql >> "$tmp"
printf 'lumikids_game_snapshot_timestamp_seconds %s\n' "$(date +%s)" >> "$tmp"
chmod 644 "$tmp"
mv "$tmp" "$out"
