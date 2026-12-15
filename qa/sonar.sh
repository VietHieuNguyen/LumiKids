#!/usr/bin/env bash
# Scan the last committed snapshot with matching API coverage.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SONAR_TOKEN:?Export a local SonarQube analysis token}"
coverage=${1:-apps/api/coverage/lcov.info}
if [[ ! -s "$coverage" ]]; then
  echo "Missing LCOV. Run pnpm --filter api exec vitest run --coverage --coverage.reporter=lcov" >&2
  exit 1
fi
# A tracked snapshot keeps .env files, survey data and local caches out of the scanner.
snapshot=$(mktemp -d)
trap 'rm -rf -- "$snapshot"' EXIT
git archive HEAD apps packages services/ai qa/e2e qa/journey sonar-project.properties | tar xf - -C "$snapshot"
mkdir -p "$snapshot/apps/api/coverage"
sed -e '/^SF:test\//,/^end_of_record/d' -e '/^SF:src\/generated\//,/^end_of_record/d' -e 's|^SF:src/|SF:apps/api/src/|' "$coverage" >"$snapshot/apps/api/coverage/lcov.info"
chmod -R a+rX "$snapshot"
docker run --rm --network host -e SONAR_TOKEN -e SONAR_HOST_URL=http://127.0.0.1:19000 \
  -v "$snapshot:/usr/src:ro,Z" \
  docker.io/sonarsource/sonar-scanner-cli@sha256:8bb84373f00346f9a579adb7ccb2999f8cd050ab7167fa9ae08a16069de03c84 \
  -Dsonar.working.directory=/tmp/sonar-work -Dsonar.scm.disabled=true \
  -Dsonar.projectVersion="$(git rev-parse --short HEAD)"
