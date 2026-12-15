#!/usr/bin/env bash
set -euo pipefail
mkdir -p test-results/k6
run_profile() {
  docker run --rm -i --network host -e PROFILE="$1" docker.io/grafana/k6:1.4.2 \
    run --quiet - < qa/performance/api.js | tee "test-results/k6/$1.json"
}
case "${1:-smoke}" in
  smoke) run_profile smoke ;;
  compare)
    run_profile baseline
    run_profile load
    node <<'JS'
const baseline = require('./test-results/k6/baseline.json');
const load = require('./test-results/k6/load.json');
const ratio = load.p95Ms / baseline.p95Ms;
console.log('NFR-3: p95 change = ' + ((ratio - 1) * 100).toFixed(2) + '%');
if (!(ratio <= 1.2)) process.exitCode = 1;
JS
    ;;
  *) echo 'Expected smoke or compare' >&2; exit 2 ;;
esac
