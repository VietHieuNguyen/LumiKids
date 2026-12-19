#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
domain=${1:?Usage: init.sh domain}
[[ $domain =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || { echo "Invalid domain" >&2; exit 1; }
umask 077
tmp=$(mktemp .env.XXXXXXXX)
trap 'rm -f "$tmp"' EXIT
{
  for key in POSTGRES_PASSWORD APP_DB_PASSWORD MINIO_ROOT_PASSWORD S3_SECRET_KEY JWT_ACCESS_SECRET CHILD_LOGIN_CODE_SECRET AI_SERVICE_TOKEN; do
    value=$(openssl rand -hex 32)
    printf '%s=%s\n' "$key" "$value"
  done
  key=$(openssl rand -base64 32)
  echo "CHILD_DATA_KEY=$key"
  echo "DOMAIN=$domain"
  echo "REGISTRY_PREFIX=ghcr.io/viethieunguyen"
  echo "WEB_ORIGIN=https://$domain"
  echo "NEXT_PUBLIC_API_URL=https://$domain"
  echo "S3_PUBLIC_ENDPOINT=https://assets.$domain"
  echo "GEMINI_API_KEY="
  echo "EMAIL_USER="
  echo "EMAIL_PASSWORD="
} > "$tmp"
ln "$tmp" .env
