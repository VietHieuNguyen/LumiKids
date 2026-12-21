#!/bin/bash
# Only read the running source. Publish a pair atomically after both streams verify.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
project=${1:?Expected Compose project}
case "$project" in lumikids-prod|lumikids-stack|lk-fixture-*) ;; *) exit 2 ;; esac
: "${BACKUP_DIR:?}" "${BACKUP_KEY_FILE:?}"
[[ $BACKUP_DIR == /* && $BACKUP_KEY_FILE == /* ]]
mkdir -p "$BACKUP_DIR"
[[ $(stat -c %a "$BACKUP_DIR") == 700 ]]
exec 9>"$BACKUP_DIR/.backup.lock"
flock -n 9 || exit 1
container() {
  local cid
  cid=$(docker ps -q --filter "label=com.docker.compose.project=$project" --filter "label=com.docker.compose.service=$1")
  [[ $cid =~ ^[a-f0-9]{12,64}$ ]] || { echo "Expected one running $1" >&2; return 1; }
  printf '%s' "$cid"
}
db=$(container postgres)
if [[ $project == lumikids-prod && -L /etc/nginx/lumikids/active.conf ]]; then
  exec 8>../deploy/.release.lock
  flock -s -w 600 8 || exit 1
  case "$(readlink /etc/nginx/lumikids/active.conf)" in
    green.conf) api=$(container green-api) ;;
    blue.conf) api=$(container api) ;;
    *) exit 2 ;;
  esac
else
  api=$(container api)
fi
seal_archive() {
  if [[ ${BACKUP_RUNTIME:-host} == host ]]; then
    node seal.mjs "$@"
    return
  fi
  [[ $BACKUP_RUNTIME == docker ]] || return 2
  # Reuse the local Node runtime without sharing the API network or environment.
  docker run --rm -i --network none --read-only --cap-drop ALL \
    --security-opt no-new-privileges --memory 192m --user "$(id -u):$(id -g)" \
    -v "$PWD/seal.mjs:/seal.mjs:ro" -v "$BACKUP_KEY_FILE:/backup.key:ro" \
    -v "$tmp:/snapshot/$(basename "$tmp")" -e BACKUP_KEY_FILE=/backup.key \
    --entrypoint node "$image" /seal.mjs "$1" "/snapshot/$(basename "$tmp")/$(basename "$2")"
}
if [[ ${BACKUP_RUNTIME:-host} == docker ]]; then
  image=$(docker inspect -f '{{.Image}}' "$api")
fi
id=$(date -u +%Y%m%dT%H%M%SZ)-$(openssl rand -hex 4)
tmp="$BACKUP_DIR/.pending-$id"
mkdir "$tmp"
trap 'rm -rf -- "$tmp"' EXIT
docker exec "$db" pg_dump -U lumikids -d lumikids -Fc --lock-wait-timeout=30s |
  seal_archive seal "$tmp/database.gcm"
# Check the current active references before publishing, even if the bucket is empty.
docker exec "$db" psql -X -U lumikids -d lumikids -v ON_ERROR_STOP=1 -Atc \
  'SELECT coalesce(json_agg("objectKey"), $$[]$$::json) FROM "GameAsset" WHERE status = $$ACTIVE$$' |
  docker exec -i "$api" node --input-type=module -e "$(cat assets.mjs)" save |
  seal_archive seal "$tmp/assets.gcm"
for archive in database assets; do
  seal_archive verify "$tmp/$archive.gcm"
done
mv -T "$tmp" "$BACKUP_DIR/$id"
if [[ -n ${BACKUP_KEEP:-} ]]; then
  python3 retain.py "$BACKUP_DIR" "$BACKUP_KEEP"
fi
echo "$BACKUP_DIR/$id"
