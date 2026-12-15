#!/usr/bin/env bash
# Only use a freshly created container. Never seed a database from the caller's environment.
set -euo pipefail
cd "$(dirname "$0")/../.."
export NEXT_PUBLIC_API_URL=http://127.0.0.1:4415
if [[ "${1:-}" != --built ]]; then
  pnpm build
else
  shift
fi
dbpass=$(openssl rand -hex 20)
db=$(docker run --rm -d -p 127.0.0.1::5432 --tmpfs /var/lib/postgresql/data \
  -e POSTGRES_PASSWORD="$dbpass" -e POSTGRES_DB=lumikids_db docker.io/library/postgres:16)
cleanup() {
  if [[ -n "${api_pid:-}" ]]; then kill "$api_pid" 2>/dev/null || true; fi
  docker stop "$db" >/dev/null
}
trap cleanup EXIT
port=$(docker port "$db" 5432/tcp | awk -F: '/^127\.0\.0\.1:/{print $NF}')
[[ "$port" =~ ^[0-9]+$ ]]
export DATABASE_URL="postgresql://postgres:$dbpass@127.0.0.1:$port/lumikids_db"
export SEED_TEACHER_PASSWORD=$(openssl rand -hex 18)
export SEED_ADMIN_PASSWORD=$(openssl rand -hex 18)
export SEED_CHILD_PASSWORD=$(openssl rand -hex 18)
export SEED_GUARDIAN_PASSWORD=$(openssl rand -hex 18)
export JWT_ACCESS_SECRET=$(openssl rand -hex 32)
export CHILD_DATA_KEY=$(openssl rand -base64 32)
export CHILD_LOGIN_CODE_SECRET=$(openssl rand -hex 32)
export PORT=4415 AUTH_ALLOWED_ORIGINS=http://127.0.0.1:3415 AUTH_COOKIE_SECURE=false
export EMAIL_HOST=127.0.0.1 S3_ACCESS_KEY=test S3_SECRET_KEY=test AI_SERVICE_TOKEN=''
export S3_ENDPOINT=http://127.0.0.1:4499 S3_BUCKET=lumikids-test S3_REGION=us-east-1
for i in {1..30}; do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done
(
  cd apps/api
  export NODE_ENV=test
  pnpm exec prisma migrate deploy >/dev/null
  node dist/modules/auth/seed-development.js >/dev/null
  node ../../qa/journey/seed.mjs
)
(cd apps/api && NODE_ENV=test exec node ../../qa/journey/api.mjs) &
api_pid=$!
for i in {1..40}; do
  kill -0 "$api_pid"
  if curl -fsS "$NEXT_PUBLIC_API_URL/api/v1" >/dev/null 2>&1; then break; fi
  sleep 1
done
curl -fsS "$NEXT_PUBLIC_API_URL/api/v1" >/dev/null
LUMI_JOURNEY=1 pnpm exec playwright test "$@"
