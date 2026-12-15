#!/usr/bin/env bash
# Run from a checkout with node_modules installed. No migrations on the checkout's database.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
root=$(git -C "$here" rev-parse --show-toplevel)
cd "$root"
if [ "${NODE_ENV:-}" = production ]; then exit 1; fi
unset DATABASE_URL TEST_DATABASE_URL JWT_ACCESS_SECRET CHILD_DATA_KEY AI_SERVICE_URL AI_SERVICE_TOKEN AUTH_ALLOWED_ORIGINS PORT EMAIL_USER EMAIL_PASSWORD
unset NODE_ENV
export UAT_PASSWORD="${UAT_PASSWORD:?Set the local teacher and guardian test password}"
export UAT_ADMIN_PASSWORD="${UAT_ADMIN_PASSWORD:?Set a local administrator test password}"
export PLAYWRIGHT_MODULE="${PLAYWRIGHT_MODULE:-$root/node_modules/playwright}"
test -d "$PLAYWRIGHT_MODULE"
mkdir -p "$root/tmp"
work=$(mktemp -d "$root/tmp/lumikids-review-XXXXXXXX")
echo "$work"
git archive 68e3f77 apps packages services/ai package.json pnpm-workspace.yaml pnpm-lock.yaml infra/asset-packs | tar -x -C "$work"
for folder in . apps/api apps/web packages/shared packages/ai-client; do
 cp -a --reflink=auto "$folder/node_modules" "$work/$folder/"
done
cp "$here"/*.cjs "$here"/*.sh "$work/"
cp "$here"/review.mjs "$work/apps/api/"
cd "$work"
touch .lumikids-isolated-review
# Bind only on loopback. Never reuse another PostgreSQL instance.
db=$(docker run --rm --detach --publish 127.0.0.1:55349:5432 --env POSTGRES_PASSWORD=local_6813 --env POSTGRES_DB=lumi_preview_test --tmpfs /var/lib/postgresql/data docker.io/library/postgres:16)
cleanup() {
 if [[ -n ${webpid:-} ]]; then kill "$webpid" 2>/dev/null || true; fi
 if [[ -n ${apipid:-} ]]; then kill "$apipid" 2>/dev/null || true; fi
 docker stop "$db" >/dev/null
}
trap cleanup EXIT
for n in {1..40}; do docker exec "$db" pg_isready -U postgres -d lumi_preview_test && break; sleep 1; done
bash setup.sh
bash accounts.sh
(cd apps/api; node review.mjs)
echo NEXT_PUBLIC_API_URL=http://127.0.0.1:4414 >apps/web/.env.local
(export NODE_ENV=production; cd apps/web; NEXT_TELEMETRY_DISABLED=1 node_modules/.bin/next build)
NODE_ENV=development bash start-api.sh >api.log 2>&1 & apipid=$!
(export NODE_ENV=production; cd apps/web; exec node node_modules/next/dist/bin/next start -p 3414 -H 127.0.0.1) >web.log 2>&1 & webpid=$!
sleep 5
kill -0 "$webpid" "$apipid"
bash walkthrough.sh
python3 "$here/gallery.py"
if [[ ${FULL_TESTS:-0} == 1 ]]; then unset NODE_ENV; bash tests.sh; fi
echo "$work/evidence"
if [[ ${KEEP_RUNNING:-0} == 1 ]]; then wait "$webpid"; fi
