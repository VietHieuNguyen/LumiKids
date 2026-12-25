"""End-to-end smoke test for a disposable/local monitoring stack on Linux."""
import json
from pathlib import Path
import socket
import re
import subprocess
import sys
import tempfile
import time
import urllib.request
import uuid

from forward import event

compose = ["docker", "compose", "exec", "-T", "grafana", "curl", "-fsS"]
marker = "private-fixture@example.test"


def test_nginx():
    template = Path("../deploy/nginx.conf.template").read_text()
    formats = template.split("server {", 1)[0]
    directives = [s.strip() for s in template.splitlines() if "access_log syslog:" in s]
    if len(directives) != 2:
        raise RuntimeError("Expected app and asset access log directives")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    with tempfile.TemporaryDirectory() as tmp:
        conf = Path(tmp) / "default.conf"
        conf.write_text(formats + f"""
server {{
    listen 127.0.0.1:{port};
    {directives[0]}
    add_header X-Request-ID $request_id always;
    location / {{ return 204; }}
    location /assets/ {{ {directives[1]} return 204; }}
}}
""")
        cid = subprocess.check_output([
            "docker", "run", "-d", "--rm", "--network", "host", "--memory=64m",
            "-v", f"{conf}:/etc/nginx/conf.d/default.conf:ro,Z", "docker.io/library/nginx:alpine",
        ], text=True).strip()
        try:
            for path in ["api/check", "api/v1/auth/turnstile", "login", "assets/test", "api/v1/family/children/" + marker]:
                for _ in range(20):
                    try:
                        with urllib.request.urlopen(f"http://127.0.0.1:{port}/{path}?signed={marker}", timeout=2) as response:
                            if response.status != 204:
                                raise RuntimeError("Unexpected Nginx reply")
                            request_id = response.headers["X-Request-ID"]
                            assert re.fullmatch("[a-f0-9]{32}", request_id)
                            break
                    except OSError:
                        time.sleep(0.25)
                else:
                    raise RuntimeError("Nginx smoke fixture unavailable")
        finally:
            subprocess.run(["docker", "stop", cid], check=True, stdout=subprocess.DEVNULL)
    return request_id


def test_reader():
    project = "lk-log-test-" + uuid.uuid4().hex
    cid = subprocess.check_output([
        "docker", "run", "-d", "--rm", "--network", "none", "--memory=32m",
        "--label", "com.docker.compose.project=" + project,
        "--label", "com.docker.compose.service=ai",
        "--entrypoint", "/bin/sh", "docker.io/library/nginx:alpine",
        "-c", 'trap "exit 0" QUIT TERM; while true; do echo "WARNING $1" >&2; sleep 1; done', "fixture", marker,
    ], text=True).strip()
    try:
        with subprocess.Popen([sys.executable, "-B", "-c",
                               "import forward, sys; forward.follow(sys.argv[1], 'ai')", project]) as worker:
            try:
                time.sleep(4)
            finally:
                worker.terminate()
    finally:
        subprocess.run(["docker", "stop", "-t", "3", cid], check=True, stdout=subprocess.DEVNULL)


def verify():
    subprocess.run(compose + ["--retry", "25", "--retry-delay", "2", "--retry-connrefused",
                              "http://loki:3100/ready"], check=True)
    start = time.time_ns()
    test_nginx()
    test_reader()
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as udp:
        for name in ["api", "ai", "web", "postgres", "minio"]:
            payload = event(name, f"ERROR Authorization: Bearer {marker}".encode())
            if payload != f"event {name} error".encode():
                raise RuntimeError("Unexpected event payload")
            udp.sendto(payload, ("127.0.0.1", 1514))
        udp.sendto(f"event api warn {marker}".encode(), ("127.0.0.1", 1514))
    expected = {("nginx", name) for name in ["api", "web", "assets"]}
    expected.update(("container", name) for name in ["api", "ai", "web", "postgres", "minio"])
    for _ in range(15):
        time.sleep(1)
        result = subprocess.check_output(compose + [
            "-G", "http://loki:3100/loki/api/v1/query_range", "--data-urlencode",
            'query={job="lumikids"}', "--data-urlencode", f"start={start}",
        ], text=True)
        if marker in result:
            raise RuntimeError("Synthetic identifier leaked into logs")
        found = set()
        reader_ok = False
        for stream in json.loads(result)["data"]["result"]:
            for _, line in stream["values"]:
                row = json.loads(line)
                if row == {"source": "container", "level": "warn", "service": "ai"}:
                    reader_ok = True
                if row.get("status") == "204":
                    assert row.get("body_bytes") == 0 and "upstream_seconds" not in row
                if row.get("status") == "204" or row.get("level") == "error":
                    found.add((row["source"], row["service"]))
        if expected <= found and reader_ok:
            print("Loki received three Nginx routes and five sanitized service events")
            return
    raise RuntimeError(f"Missing events: {expected - found}, reader_ok={reader_ok}")


if __name__ == "__main__":
    verify()
