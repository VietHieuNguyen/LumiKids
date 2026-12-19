#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
openssl req -newkey rsa:2048 -x509 -nodes -days 1 -subj /CN=staging.example.org \
  -keyout "$tmp/privkey.pem" -out "$tmp/fullchain.pem" 2>/dev/null
sed 's/__DOMAIN__/staging.example.org/g' nginx.conf.template > "$tmp/default.conf"
docker run --rm -v "$tmp/default.conf:/etc/nginx/conf.d/default.conf:ro,z" \
  -v "$tmp:/etc/letsencrypt/live/staging.example.org:ro,z" docker.io/library/nginx:alpine nginx -t
