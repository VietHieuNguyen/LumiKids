"""Run SonarQube on a fresh CI runner when no Cloud project is configured."""
import base64
import json
import os
from pathlib import Path
import secrets
import subprocess
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BASE = "http://127.0.0.1:19000/api/"
password = secrets.token_urlsafe(30) + "1aA!"


def call(path, auth=password, **fields):
    token = base64.b64encode(f"admin:{auth}".encode()).decode()
    data = urlencode(fields).encode() if fields else None
    request = Request(BASE + path, data, {"Authorization": "Basic " + token})
    with urlopen(request, timeout=15) as response:
        return json.loads(response.read() or b"{}")


def main():
    if os.environ.get("GITHUB_ACTIONS") != "true":
        raise SystemExit("For local scans use bash qa/sonar.sh")
    for _ in range(90):
        try:
            with urlopen(BASE + "system/status", timeout=5) as response:
                if json.load(response)["status"] == "UP":
                    break
        except OSError:
            pass
        time.sleep(2)
    else:
        raise TimeoutError("SonarQube did not start")

    call("users/change_password", auth="admin", login="admin", previousPassword="admin", password=password)
    call("projects/create", project="lumikids", name="LumiKids")
    token = call("user_tokens/generate", name="ci", type="PROJECT_ANALYSIS_TOKEN", projectKey="lumikids")["token"]
    subprocess.run(["bash", "qa/sonar.sh"], env={**os.environ, "SONAR_TOKEN": token}, check=True)
    for _ in range(60):
        tasks = call("ce/activity?component=lumikids&ps=1")["tasks"]
        if tasks and tasks[0]["status"] == "SUCCESS":
            break
        if tasks and tasks[0]["status"] in ("FAILED", "CANCELED"):
            raise RuntimeError("SonarQube failed to process the report")
        time.sleep(2)
    else:
        raise TimeoutError("Analysis not processed")

    keys = "ncloc,coverage,duplicated_lines_density,blocker_violations,critical_violations,bugs,vulnerabilities,code_smells"
    report = call("measures/component?component=lumikids&metricKeys=" + keys)
    values = {item["metric"]: item["value"] for item in report["component"]["measures"]}
    Path("sonar-results.json").write_text(json.dumps(values, indent=2))
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as out:
        print("## SonarQube Community\n\nOnly API unit tests contribute LCOV. Coverage covers all scanned sources.\n", file=out)
        print("| Metric | Value |\n|---|---:|", file=out)
        for name, value in sorted(values.items()):
            print(f"| {name} | {value} |", file=out)
    if (int(values["blocker_violations"]) or int(values["critical_violations"])
            or float(values["duplicated_lines_density"]) > 3):
        raise SystemExit("Review Blocker/Critical issues and duplication in the report")


if __name__ == "__main__":
    main()
