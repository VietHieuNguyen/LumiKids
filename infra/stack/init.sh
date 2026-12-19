#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
if [ -e .env ]; then
  echo "Keeping existing infra/stack/.env"
  exit 0
fi
tmp=$(mktemp .env.XXXXXX)
trap 'rm -f "$tmp"' EXIT
{
  for key in POSTGRES_PASSWORD MINIO_ROOT_PASSWORD S3_SECRET_KEY JWT_ACCESS_SECRET CHILD_LOGIN_CODE_SECRET AI_SERVICE_TOKEN; do
    value=$(openssl rand -hex 32)
    printf '%s=%s\n' "$key" "$value"
  done
  value=$(openssl rand -base64 32)
  printf 'CHILD_DATA_KEY=%s\n' "$value"
  cat <<'LOCAL'
API_MODE=local
WEB_ORIGIN=http://127.0.0.1:13000
NEXT_PUBLIC_API_URL=http://127.0.0.1:14000
S3_PUBLIC_ENDPOINT=http://127.0.0.1:19010
GEMINI_API_KEY=
EMAIL_USER=
EMAIL_PASSWORD=
LOCAL
} > "$tmp"
ln "$tmp" .env
