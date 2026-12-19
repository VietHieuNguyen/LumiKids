#!/usr/bin/env bash
# Validate release files without a registry, domain or live credentials.
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/stack" "$tmp/deploy"
cp ../stack/compose.yaml "$tmp/stack"
cp init.sh release.sh compose.prod.yaml "$tmp/deploy"
cd "$tmp/deploy"
./init.sh staging.example.org
if ./init.sh staging.example.org 2>/dev/null; then exit 1; fi
export RELEASE_SHA=0123456789abcdef0123456789abcdef01234567
docker compose --env-file .env -p lk-config-test -f ../stack/compose.yaml -f compose.prod.yaml config --format json |
python3 -c '
import json, sys, os
services = json.load(sys.stdin)["services"]
for name, s in services.items():
    assert "build" not in s and s["mem_limit"] and s["cpus"]
    assert s["logging"]["options"]["max-file"] == "3"
    for port in s.get("ports", []):
        assert port["host_ip"] == "127.0.0.1"
    if name in ("web", "api", "migrate", "ai"):
        assert s["image"].endswith("/lumikids-" + name + ":" + os.environ["RELEASE_SHA"])
api = services["api"]["environment"]
assert api["NODE_ENV"] == "production" and api["AUTH_COOKIE_SECURE"] == "true"
assert api["DATABASE_URL"].startswith("postgresql://lumiapp:")
assert api["AUTH_ALLOWED_ORIGINS"] == "https://staging.example.org"
assert api["S3_PUBLIC_ENDPOINT"] == "https://assets.staging.example.org"
'
# Simulate a failed release, a healthy release and a manual rollback.
mkdir bin
export PATH="$PWD/bin:$PATH"
cat >bin/docker <<'MOCK'
#!/bin/sh
echo "$RELEASE_SHA $*" >> calls
MOCK
cat >bin/curl <<'MOCK'
#!/bin/sh
if [ "$RELEASE_SHA" = "$FAIL_SHA" ]; then echo 503; else echo 200; fi
MOCK
chmod +x bin/*
a=$RELEASE_SHA
b=$(printf 'b%.0s' {1..40})
./release.sh "$a" staging.example.org
if FAIL_SHA=$b ./release.sh "$b" staging.example.org; then exit 1; fi
grep -q "^$a .*--no-deps .*ai api web" calls
grep -q "^$a " .releases
./release.sh "$b" staging.example.org
./release.sh rollback
grep -qx "$a $b" .releases
if ./release.sh "$b" invalid.example.org; then exit 1; fi
echo "Deployment checks passed"
