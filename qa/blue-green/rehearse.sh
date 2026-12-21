#!/usr/bin/env bash
# Local Podman only. No host port, external traffic, existing database or deploy credential.
set -Eeuo pipefail
umask 077
cd "$(dirname "$0")"
root=$(cd ../.. && pwd)
tmp=$(mktemp -d)
id=lk-bg-$(openssl rand -hex 6)
unset CONTAINER_HOST CONTAINER_CONNECTION
engine() { podman --remote=false "$@"; }
cleanup() {
  engine ps -aq --filter "label=lk.lab=$id" | xargs -r podman --remote=false rm -fv >/dev/null
  engine network rm "$id" >/dev/null
  if [[ -n ${slice:-} ]]; then systemctl --user stop "$slice"; fi
  rm -rf "$tmp"
}
slice=
engine network create --internal "$id" >/dev/null
trap cleanup EXIT
# Transient, unique user slice for the whole lab including the load generator.
unit="lkbg${id##*-}.slice"
busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1 org.freedesktop.systemd1.Manager \
  StartTransientUnit 'ssa(sv)a(sa(sv))' "$unit" fail 3 \
  CPUQuotaPerSecUSec t 4000000 MemoryMax t 8589934592 MemorySwapMax t 0 0 >/dev/null
slice=$unit
group=/sys/fs/cgroup$(systemctl --user show "$slice" -p ControlGroup --value)
read -r quota period <"$group/cpu.max"
((quota == 4 * period))
[[ $(cat "$group/memory.max") == 8589934592 && $(cat "$group/memory.swap.max") == 0 ]]
echo 'Shared limit 4 CPUs / 8 GiB / swap disabled'
run() {
  local name=$1
  shift
  engine run --cgroup-parent="$slice" --pull=never --network "$id" --name "$id-$name" --network-alias "$name" --label "lk.lab=$id" "$@"
}
ex() { local name=$1; shift; engine exec -i "$id-$name" "$@"; }
wait_ready() {
  for _ in {1..60}; do
    if "$@" >/dev/null 2>&1; then return; fi
    sleep 0.5
  done
  echo "Readiness failed: $1 $2" >&2
  return 1
}
release=f603c5ad959a91f396aecbb4fcc955813e0b5e1f
registry=ghcr.io/viethieunguyen
api=$registry/lumikids-api:$release
ai=$registry/lumikids-ai:$release
migrate=$registry/lumikids-migrate:$release
blue=$registry/lumikids-web:$release
green=${GREEN_WEB:-localhost/lk-lab-web:b22c525}
minio=cgr.dev/chainguard/minio:latest
for image in "$api" "$ai" "$migrate" "$blue" "$green" "$minio"; do
  engine image inspect "$image" --format '{{.Id}}'
done
dbpass=$(openssl rand -hex 24)
apppass=$(openssl rand -hex 24)
s3pass=$(openssl rand -hex 24)
token=$(openssl rand -hex 32)
cp "$root/infra/deploy/db-init.sh" "$tmp/db.sh"
chmod 755 "$tmp/db.sh"
run db -d --memory 1536m --cpus 1.5 -e POSTGRES_USER=lumikids -e POSTGRES_DB=lumikids \
  -e POSTGRES_PASSWORD="$dbpass" -e APP_DB_PASSWORD="$apppass" \
  -v "$tmp/db.sh:/docker-entrypoint-initdb.d/01-app.sh:ro,Z" docker.io/library/postgres:16 >/dev/null
run store -d --memory 1024m --cpus 1 -e MINIO_ROOT_USER=stackadmin -e MINIO_ROOT_PASSWORD="$s3pass" \
  "$minio" server /data >/dev/null
wait_ready ex db pg_isready -U lumikids -h 127.0.0.1
sql() { ex db psql -X -qAt -v ON_ERROR_STOP=1 -U lumikids -d lumikids; }
deploy() {
  run migrate --rm --memory 768m --cpus 1 -e DATABASE_URL="postgresql://lumikids:$dbpass@db:5432/lumikids" \
    -v "$tmp/migrations:/srv/packages/migrate/prisma/migrations:ro,Z" "$migrate" | tail -2
}
cp -r "$root/apps/api/prisma/migrations" "$tmp/"
latest=20261214000000_replay_per_game
mv "$tmp/migrations/$latest" "$tmp/"
chmod -R a+rX "$tmp/migrations"
deploy
sql <fixture.sql
legacy='INSERT INTO "ReplayRequest" ("requestId","recipientId","versionId") SELECT gen_random_uuid(),"recipientId",gen_random_uuid() FROM "ActivityRecipient";'
mv "$tmp/$latest" "$tmp/migrations/"
chmod -R a+rX "$tmp/migrations/$latest"
deploy
deploy
sql <<'SQL'
DO $$
BEGIN
  IF (SELECT count(*) FROM "ReplayRequest" WHERE status='APPROVED' AND "decisionSource"='COMMON_DEADLINE' AND "requestKey" IS NULL) <> 1
     OR (SELECT count(*) FROM "ReplayRequest" WHERE status='PENDING') <> 0
  THEN RAISE EXCEPTION 'legacy data mismatch'; END IF;
END $$;
SQL
echo "$legacy" | sql
echo "$legacy" | sql
sql <<'SQL'
DO $$
BEGIN
  IF (SELECT count(*) FROM "ReplayRequest" WHERE status='PENDING') <> 2 THEN RAISE EXCEPTION 'per game replay failed'; END IF;
  BEGIN
    CREATE UNIQUE INDEX lab_old_pending ON "ReplayRequest" ("recipientId") WHERE status='PENDING';
    RAISE EXCEPTION 'unexpected schema downgrade success';
  EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'Old index correctly rejected after new writes'; END;
  BEGIN
    INSERT INTO "ReplayRequest" ("requestId","recipientId","versionId")
      SELECT gen_random_uuid(),"recipientId","versionId" FROM "ReplayRequest" WHERE status='PENDING' LIMIT 1;
    RAISE EXCEPTION 'duplicate pending allowed';
  EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;
SELECT count(*) || ' migrations applied, legacy writes OK; multiple pending per recipient possible' FROM "_prisma_migrations" WHERE finished_at IS NOT NULL;
SQL
cp "$root/infra/minio/game-assets-policy.json" "$tmp/policy.json"
chmod 644 "$tmp/policy.json"
run init --rm -v "$tmp/policy.json:/policy.json:ro,Z" -e LAB_PASS="$s3pass" --entrypoint /bin/sh "$minio" -ec '
 export MC_CONFIG_DIR=/tmp/mc
 mc alias set store http://store:9000 stackadmin "$LAB_PASS"
 mc mb store/lumikids-game-assets
 mc admin policy create store game-assets /policy.json
 mc admin user add store lumiapi "$LAB_PASS"
 mc admin policy attach store game-assets --user lumiapi' >/dev/null
cat >"$tmp/api.env" <<ENV
DATABASE_URL=postgresql://lumiapp:$apppass@db:5432/lumikids
NODE_ENV=production
APP_MODE=standard
AUTH_ALLOWED_ORIGINS=https://edge.local
AUTH_COOKIE_SECURE=true
JWT_ACCESS_SECRET=$(openssl rand -hex 32)
CHILD_LOGIN_CODE_SECRET=$(openssl rand -hex 32)
CHILD_DATA_KEY=$(openssl rand -base64 32)
AI_SERVICE_TOKEN=$token
S3_ENDPOINT=http://store:9000
S3_PUBLIC_ENDPOINT=https://assets.edge.local
S3_REGION=us-east-1
S3_BUCKET=lumikids-game-assets
S3_ACCESS_KEY=lumiapi
S3_SECRET_KEY=$s3pass
ENV
slot() {
  local s=$1 web=$2
  run "$s-ai" -d --cpus 1 --memory 640m -e AI_SERVICE_TOKEN="$token" "$ai" >/dev/null
  run "$s-api" -d --cpus 1.5 --memory 1024m --env-file "$tmp/api.env" \
    -e AI_SERVICE_URL="http://$s-ai:8000" "$api" >/dev/null
  run "$s-web" -d --cpus 1.5 --memory 896m "$web" >/dev/null
}
ready() {
  local s=$1
  ex edge curl -fsS --max-time 3 "http://$s-api:4000/api/v1/site-settings" | grep -q '"success":true' &&
  ex edge curl -fsS --max-time 3 "http://$s-ai:8000/health" | grep -Eq '"status": *"ok"' &&
  ex edge curl -fsS --max-time 3 "http://$s-web:3000/login" -o /dev/null
}
config() {
  cat >"$tmp/nginx/slot.conf" <<NGINX
server {
  listen 443 ssl;
  ssl_certificate /lab/cert.pem;
  ssl_certificate_key /lab/key.pem;
  add_header X-Slot $1 always;
  proxy_http_version 1.1;
  proxy_set_header Host \$host;
  proxy_set_header X-Forwarded-Proto https;
  location ^~ /_next/static/ { alias /lab/static/; }
  location /api/ { proxy_pass http://$1-api:4000; }
  location = /ai-health { proxy_pass http://$1-ai:8000/health; }
  location / { proxy_buffering off; proxy_pass http://$1-web:3000; }
}
NGINX
}
route() {
  ex edge curl -ksSf -o /dev/null -D - https://127.0.0.1/login | grep -qi "X-Slot: $1"
}
switch_to() {
  ready "$1" || return 1
  config "$1"
  ex edge nginx -c /lab/nginx.conf -t && ex edge nginx -c /lab/nginx.conf -s reload && wait_ready route "$1"
}
verify_assets() {
  ex edge sh -ec '
    while read -r expected asset; do
      curl -kfsS --max-time 3 "https://127.0.0.1/_next/static/$asset" -o /tmp/asset
      echo "$expected  /tmp/asset" | sha256sum -c - >/dev/null
    done' <"$tmp/$1.sha256"
  echo "$1 asset manifest verified"
}
mkdir "$tmp/nginx"
chmod 711 "$tmp/nginx"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=edge \
  -keyout "$tmp/nginx/key.pem" -out "$tmp/nginx/cert.pem" 2>/dev/null
echo 'worker_processes 2; events {worker_connections 2048;} http {include /lab/slot.conf;}' >"$tmp/nginx/nginx.conf"
slot blue "$blue"
config blue
run edge -d -v "$tmp/nginx:/lab:ro,Z" docker.io/library/nginx:alpine nginx -c /lab/nginx.conf -g 'daemon off;' >/dev/null
wait_ready ready blue
route blue
if switch_to green 2>/dev/null; then echo 'Routed to missing Green' >&2; exit 1; fi
route blue
echo 'Absent Green blocked; Blue still responding'
slot green "$green"
wait_ready ready green
for s in blue green; do
  engine cp "$id-$s-web:/srv/apps/web/.next/static" "$tmp/$s"
  sed -n "/^import { S3Client/,/^JS$/{ /^JS$/!p; }" "$root/infra/stack/smoke.sh" >"$tmp/smoke.mjs"
  test -s "$tmp/smoke.mjs"
  ex "$s-api" node --input-type=module <"$tmp/smoke.mjs"
  echo "$s API to AI and object store OK"
done
python3 static.py "$tmp"
chmod -R a+rX "$tmp/nginx/static"
if command -v selinuxenabled >/dev/null && selinuxenabled; then chcon -R --reference="$tmp/nginx" "$tmp/nginx/static"; fi
verify_assets blue
for rate in 16 48; do
  for name in blue-web blue-api blue-ai green-web green-api green-ai db store edge; do
    child=$(engine inspect -f '{{.State.Pid}}' "$id-$name")
    grep -Fq "/$slice/" "/proc/$child/cgroup"
  done
  echo "Start $rate requests/s"
  run "load$rate" --rm -i -e RATE="$rate" -e K6_NO_USAGE_REPORT=true docker.io/grafana/k6:1.4.2 \
    run --quiet - <load.js >"$tmp/summary" &
  pid=$!
  sleep 3
  if [[ $rate == 48 ]]; then
    # Exercise the exact candidate migrator on the shared schema and cold-start Green under load.
    deploy
    engine restart -t 2 "$id-green-ai" "$id-green-api" "$id-green-web" >/dev/null
    wait_ready ready green
  else
    sleep 9
  fi
  kill -0 "$pid"
  switch_to green
  echo 'Green serving'
  verify_assets blue
  sleep 12
  switch_to blue
  kill -0 "$pid"
  echo 'Blue serving after rollback'
  verify_assets green
  rc=0
  wait "$pid" || rc=$?
  cat "$tmp/summary"
  (( rc == 0 )) || exit "$rc"
  route blue
  echo "Peak bytes $(cat "$group/memory.peak")"
  grep -E 'oom|oom_kill' "$group/memory.events"
  grep -qx 'oom_kill 0' "$group/memory.events"
done
for slot in blue green; do
  for svc in web api ai; do
    echo "$slot-$svc peak bytes $(ex "$slot-$svc" cat /sys/fs/cgroup/memory.peak)"
  done
done
