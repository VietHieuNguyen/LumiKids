#!/usr/bin/env bash
# Run on the host with the matching infra files provisioned under /opt/lumikids.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
exec 9>.release.lock
flock -n 9 || { echo "Another release is in progress" >&2; exit 1; }
domain=$(sed -n 's/^DOMAIN=//p' .env)
[[ $domain =~ ^[a-z0-9.-]+$ ]] || exit 2

# Installed hosts use the same restricted SSH command as the original CD.
if [[ -L /etc/nginx/lumikids/active.conf || -e .slots-enabled ]]; then
  if [[ ${1:-} != rollback ]]; then
    [[ ${1:-} =~ ^[a-f0-9]{40}$ && ${2:-} == "$domain" ]] || exit 2
  fi
  exec python3 -I -B slots.py "$domain" "$1"
fi

compose() {
  docker compose --env-file .env -p lumikids-prod -f ../stack/compose.yaml -f compose.prod.yaml "$@"
}
check_routes() {
  local path code
  for path in login api/v1/site-settings; do
    code=$(curl -sS --max-time 15 --resolve "$domain:443:127.0.0.1" -o /dev/null -w '%{http_code}' "https://$domain/$path") || return 1
    [[ $code == 200 ]] || { echo "$path HTTP $code" >&2; return 1; }
  done
}
restore_apps() {
  export RELEASE_SHA=$1
  # Never run an earlier migration container against a newer schema.
  compose up -d --no-build --no-deps --pull never --wait --wait-timeout 150 ai api web && check_routes
}
current=
previous=
if [[ -f .releases ]]; then
  read -r current previous < .releases
  [[ $current =~ ^[a-f0-9]{40}$ && ( -z $previous || $previous =~ ^[a-f0-9]{40}$ ) ]] || exit 2
fi
target=${1:-}
if [[ $target == rollback ]]; then
  [[ -n $previous ]] || { echo "No previous release" >&2; exit 1; }
  target=$previous
  apply() { restore_apps "$target"; }
else
  [[ $target =~ ^[a-f0-9]{40}$ && ${2:-} == "$domain" ]] || { echo "Expected full Git SHA and configured domain" >&2; exit 2; }
  export RELEASE_SHA=$target
  compose config -q
  compose pull ai migrate api web
  apply() { compose up --no-build --wait --wait-timeout 180 && check_routes; }
fi
if ! apply; then
  echo "Deployment failed. Inspect migration status before retrying." >&2
  if [[ -n $current && $target != "$current" ]]; then
    restore_apps "$current" || { echo "Rollback failed. Operator intervention needed." >&2; exit 1; }
    echo "Restored application images $current"
  fi
  exit 1
fi
if [[ $target != "$current" ]]; then
  printf '%s %s\n' "$target" "$current" > .releases.new
  mv .releases.new .releases
fi
echo "Healthy release $target at $(date -u +%FT%TZ)"
