"""Exercise dashboard queries with anonymous Nginx traffic in a disposable stack."""
import json
import subprocess
import time
from pathlib import Path

from importlib import import_module

logs = import_module("test-logs")
request_id = logs.test_nginx()


def query(expr):
    data = subprocess.check_output(logs.compose + [
        "-G", "http://loki:3100/loki/api/v1/query", "--data-urlencode", "query=" + expr,
    ])
    return json.loads(data)["data"]["result"]


for _ in range(20):
    if query('sum(count_over_time({job="lumikids"} |= "' + request_id + '" [5m]))'):
        break
    time.sleep(1)
else:
    raise RuntimeError("Request ID not found in Loki")

for panel in json.loads(Path("grafana/dashboards/api.json").read_text())["panels"]:
    for target in panel["targets"]:
        expr = target["expr"].replace("$__range", "5m").replace("$request_id", request_id)
        if panel["type"] == "logs":
            result = subprocess.check_output(logs.compose + [
                "-G", "http://loki:3100/loki/api/v1/query_range", "--data-urlencode", "query=" + expr,
            ]).decode()
            assert request_id in result and logs.marker not in result, result
            assert "GET /api/v1/family/children/:childId" in result
        else:
            result = query(expr)
            assert result, expr
            if panel["type"] == "bargauge":
                assert any(row["metric"]["route"] == "/api/v1/family/children/:childId" for row in result)
        print(panel["title"], target["refId"], "OK")
