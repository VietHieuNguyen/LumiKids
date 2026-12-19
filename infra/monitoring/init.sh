#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
if [ ! -e .env ]; then
  password=$(openssl rand -hex 24)
  (set -C; printf 'GRAFANA_PASSWORD=%s\nAPP_NETWORK=lumikids-stack_default\n' "$password" > .env)
fi
docker compose config -q
