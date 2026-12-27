#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
docker compose config -q
docker compose exec -T prometheus promtool check config /etc/prometheus/prometheus.yml
docker compose exec -T prometheus promtool test rules /etc/prometheus/rules.test.yml
docker compose exec -T alertmanager amtool check-config /etc/lumi/alertmanager.yml /etc/lumi/webhook.yml
# Docker can publish a port before the service accepts HTTP (curl 56 on CI).
ready=(-fsS --max-time 5 --retry 30 --retry-all-errors --retry-delay 2 --retry-max-time 75)
curl "${ready[@]}" http://127.0.0.1:13001/api/health >/dev/null
curl "${ready[@]}" http://127.0.0.1:19093/-/ready >/dev/null
curl "${ready[@]}" http://127.0.0.1:19090/-/ready >/dev/null
docker compose exec -T grafana curl "${ready[@]}" http://loki:3100/ready
docker compose exec -T vector vector validate --no-environment /etc/vector/lumi.yml
# Only use the bootstrap password inside the fresh Grafana container on CI.
if [[ ${1:-} == --fresh ]]; then
  docker compose exec -T grafana sh -ec '
    for path in dashboards/uid/lumikids dashboards/uid/lumi-api dashboards/uid/lumi-gameplay datasources/uid/lumi-prom/health datasources/uid/lumi-logs/health; do
      printf "user = \"admin:%s\"\n" "$GF_SECURITY_ADMIN_PASSWORD" |
        curl --config - -fsS "http://127.0.0.1:3000/api/$path" >/dev/null
    done'
fi
python3 - <<'PY'
import json
import time
import urllib.parse
import urllib.request

def query(expression):
    url = "http://127.0.0.1:19090/api/v1/query?" + urllib.parse.urlencode({"query": expression})
    with urllib.request.urlopen(url, timeout=5) as response:
        return json.load(response)["data"]["result"]

with open("grafana/dashboards/lumi.json", encoding="utf-8") as dashboard:
    for panel in json.load(dashboard)["panels"]:
        for target in panel["targets"]:
            if panel["datasource"]["type"] == "prometheus":
                query(target["expr"])

with open("grafana/dashboards/gameplay.json", encoding="utf-8") as dashboard:
    for panel in json.load(dashboard)["panels"]:
        for target in panel["targets"]:
            query(target["expr"])

expected = {"web", "api", "ai", "postgres", "minio"}
for _ in range(20):
    healthy = {r["metric"]["service"] for r in query('probe_success{job="lumi"} == 1')}
    if healthy == expected and query('node_memory_MemTotal_bytes > 0') and query('node_cpu_seconds_total{mode="idle"}') and query('up{job="alertmanager"} == 1'):
        print("All five probes, CPU, memory and Alertmanager OK")
        break
    time.sleep(3)
else:
    raise SystemExit(f"Missing probes {expected - healthy} or missing host/Alertmanager metrics")
PY
